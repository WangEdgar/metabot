import type * as http from 'node:http';
import { jsonResponse, parseJsonBody, readBody } from './helpers.js';
import type { RouteContext } from './types.js';

// Helper functions for individual routes
async function handleGetStats(ctx: RouteContext, res: http.ServerResponse): Promise<boolean> {
  const { registry } = ctx;
  const stats: Record<string, unknown> = {};
  for (const bot of registry.list()) {
    const registered = registry.get(bot.name);
    if (registered?.bridge?.costTracker) {
      stats[bot.name] = registered.bridge.costTracker.getStats();
    }
  }
  jsonResponse(res, 200, stats);
  return true;
}

async function handleGetMetrics(res: http.ServerResponse): Promise<boolean> {
  const { metrics } = await import('../../utils/metrics.js');
  const startTime = (globalThis as any).__metabot_start_time || Date.now();
  metrics.setGauge('metabot_uptime_seconds', Math.floor((Date.now() - startTime) / 1000));
  const body = metrics.serialize();
  res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4' });
  res.end(body);
  return true;
}

async function handlePostSync(ctx: RouteContext, res: http.ServerResponse, logger: RouteContext['logger']): Promise<boolean> {
  const { docSync } = ctx;
  if (!docSync) {
    jsonResponse(res, 400, { error: 'Wiki sync is not configured' });
    return true;
  }
  if (docSync.isSyncing()) {
    jsonResponse(res, 409, { error: 'Sync already in progress' });
    return true;
  }
  const syncPromise = docSync.syncAll();
  syncPromise.then((result) => {
    logger.info({ result }, 'API-triggered wiki sync complete');
  }).catch((err) => {
    logger.error({ err }, 'API-triggered wiki sync failed');
  });
  jsonResponse(res, 202, { status: 'sync_started' });
  return true;
}

async function handleGetSync(ctx: RouteContext, res: http.ServerResponse): Promise<boolean> {
  const { docSync } = ctx;
  if (!docSync) {
    jsonResponse(res, 400, { error: 'Wiki sync is not configured' });
    return true;
  }
  const stats = docSync.getStats();
  jsonResponse(res, 200, {
    syncing: docSync.isSyncing(),
    wikiSpaceId: stats.wikiSpaceId,
    documentCount: stats.documentCount,
    folderCount: stats.folderCount,
  });
  return true;
}

async function handlePostSyncDocument(ctx: RouteContext, req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const { docSync } = ctx;
  if (!docSync) {
    jsonResponse(res, 400, { error: 'Wiki sync is not configured' });
    return true;
  }
  const body = await parseJsonBody(req);
  const docId = body.docId as string;
  if (!docId) {
    jsonResponse(res, 400, { error: 'Missing required field: docId' });
    return true;
  }
  const result = await docSync.syncDocument(docId);
  jsonResponse(res, result.success ? 200 : 500, result);
  return true;
}

async function handleGetFeishuDocument(res: http.ServerResponse): Promise<boolean> {
  jsonResponse(res, 501, { error: 'Use lark-cli (fd read <url>) to read Feishu documents.' });
  return true;
}

async function handleMemoryProxy(
  ctx: RouteContext,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  method: string,
  url: string,
  logger: RouteContext['logger']
): Promise<boolean> {
  const { memoryServerUrl, memoryAuthToken } = ctx;
  const memoryUrl = memoryServerUrl || process.env.META_MEMORY_URL || 'http://localhost:8100';
  const targetPath = url.slice('/memory'.length) || '/';
  const targetUrl = `${memoryUrl}${targetPath}`;

  try {
    const headers: Record<string, string> = {};
    if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
    if (memoryAuthToken) headers['Authorization'] = `Bearer ${memoryAuthToken}`;

    let bodyContent: string | undefined;
    if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      bodyContent = await readBody(req);
    }

    const proxyRes = await fetch(targetUrl, {
      method,
      headers,
      body: bodyContent,
    });

    const contentType = proxyRes.headers.get('content-type') || 'application/json';
    const responseBody = await proxyRes.text();
    res.writeHead(proxyRes.status, { 'Content-Type': contentType });
    res.end(responseBody);
  } catch (err: any) {
    logger.warn({ err, targetUrl }, 'MetaMemory proxy error');
    jsonResponse(res, 502, { error: `MetaMemory proxy error: ${err.message}` });
  }
  return true;
}

export async function handleSyncRoutes(
  ctx: RouteContext,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  method: string,
  url: string,
): Promise<boolean> {
  const { logger } = ctx;

  // Route dispatch
  if (method === 'GET' && url === '/api/stats') {
    return handleGetStats(ctx, res);
  }
  if (method === 'GET' && url === '/api/metrics') {
    return handleGetMetrics(res);
  }
  if (method === 'POST' && url === '/api/sync') {
    return handlePostSync(ctx, res, logger);
  }
  if (method === 'GET' && url === '/api/sync') {
    return handleGetSync(ctx, res);
  }
  if (method === 'POST' && url === '/api/sync/document') {
    return handlePostSyncDocument(ctx, req, res);
  }
  // GET /api/feishu/document — deprecated, use lark-cli (lark-doc skill)
  if (method === 'GET' && url.startsWith('/api/feishu/document')) {
    jsonResponse(res, 501, { error: 'Use lark-cli (lark-doc skill) to read Feishu documents.' });
    return true;
  }
  if (url.startsWith('/memory/') || url === '/memory') {
    return handleMemoryProxy(ctx, req, res, method, url, logger);
  }

  return false;
}
