import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type * as lark from '@larksuiteoapi/node-sdk';
import type { Logger } from '../utils/logger.js';
import type { BotRegistry } from './bot-registry.js';
import type { TaskScheduler } from '../scheduler/task-scheduler.js';
import type { DocSync } from '../sync/doc-sync.js';
import type { PeerManager } from './peer-manager.js';

import { AsyncTaskStore } from './async-task-store.js';
import { setupWebSocketServer, serveStaticFiles, type WebSocketHandle } from '../web/ws-server.js';
import { IntentRouter } from './intent-router.js';
import { CircuitBreaker } from './circuit-breaker.js';
import { BudgetManager } from './budget-manager.js';
import { TeamManager } from './team-manager.js';
import { VoiceMeetingService } from './voice-meeting.js';
import { VoiceIdentityStore } from './voice-identity.js';
import { RtcVoiceChatService } from './rtc-voice-chat.js';
import { ActivityStore } from './activity-store.js';
import { SkillHubStore } from './skill-hub-store.js';
import { metrics as _metrics } from '../utils/metrics.js';
import type { SessionRegistry } from '../session/session-registry.js';
import {
  jsonResponse,
  handleVoiceRoutes,
  handleFileRoutes,
  handleTeamRoutes,
  handleTaskRoutes,
  handleBotRoutes,
  handleSyncRoutes,
  handleRtcRoutes,
  handleSessionRoutes,
  handleWechatRoutes,
  handleTokenStatsRoutes,
  handleAuthRoutes,
  handleSkillHubRoutes,
} from './routes/index.js';
import type { RouteContext } from './routes/index.js';

interface ApiServerOptions {
  port: number;
  secret?: string;
  registry: BotRegistry;
  scheduler: TaskScheduler;
  logger: Logger;
  botsConfigPath?: string;
  docSync?: DocSync;
  feishuServiceClient?: lark.Client;
  peerManager?: PeerManager;
  memoryServerUrl?: string;
  memoryAuthToken?: string;
  circuitBreaker?: CircuitBreaker;
  budgetManager?: BudgetManager;
  teamManager?: TeamManager;
  sessionRegistry?: SessionRegistry;
}

const startTime = Date.now();
// Expose start time for metrics route
(globalThis as any).__metabot_start_time = startTime;

export function startApiServer(options: ApiServerOptions): http.Server {
  const { port, secret, registry, scheduler, logger, botsConfigPath, docSync, feishuServiceClient, peerManager, memoryServerUrl, memoryAuthToken } = options;
  const host = secret ? '0.0.0.0' : '127.0.0.1';

  // Initialize shared services
  const asyncTaskStore = new AsyncTaskStore();
  const intentRouter = new IntentRouter(logger);
  const circuitBreaker = options.circuitBreaker ?? new CircuitBreaker(logger);
  const budgetManager = options.budgetManager ?? new BudgetManager(logger);
  const teamManager = options.teamManager ?? new TeamManager(logger);
  const meetingService = new VoiceMeetingService(registry, logger);
  const voiceIdentityStore = new VoiceIdentityStore(logger);
  const activityStore = new ActivityStore(logger);
  const skillHubStore = new SkillHubStore(path.join(process.cwd(), 'data'), logger);
  const rtcService = new RtcVoiceChatService(logger);
  if (rtcService.isConfigured()) {
    logger.info('RTC voice chat service enabled');
  }

  const ws: { handle?: WebSocketHandle } = {};

  // Build route context (shared across all route handlers)
  const ctx: RouteContext = {
    registry, scheduler, logger, botsConfigPath, docSync, feishuServiceClient,
    peerManager, memoryServerUrl, memoryAuthToken,
    asyncTaskStore, intentRouter, circuitBreaker, budgetManager,
    teamManager, meetingService, voiceIdentityStore,
    rtcService: rtcService.isConfigured() ? rtcService : undefined,
    ws,
    sessionRegistry: options.sessionRegistry,
    activityStore,
    skillHubStore,
  };

  // Route handlers in priority order
  const routeHandlers = [
    handleAuthRoutes,      // Auth routes should come first
    handleWechatRoutes,
    handleVoiceRoutes,
    handleFileRoutes,
    handleTeamRoutes,
    handleTaskRoutes,
    handleBotRoutes,
    handleSyncRoutes,
    handleRtcRoutes,
    handleSessionRoutes,
    handleSkillHubRoutes,
    handleTokenStatsRoutes,
  ];

  const server = http.createServer(async (req, res) => {
    console.error('[http-server] Request received:', req.method, req.url);
    const method = req.method || 'GET';
    const url = req.url || '/';

    // Global CORS headers for all responses
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    // CORS preflight
    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // Auth check (exempt /web/, /memory/, /api/files/, /api/health, /api/boot-log, /api/wechat/qr-status)
    if (secret && 
        !url.startsWith('/web') && 
        !url.startsWith('/memory') && 
        !url.startsWith('/api/files/') &&
        !url.startsWith('/api/health') &&
        !url.startsWith('/api/boot-log') &&
        !url.startsWith('/api/wechat/qr-status')) {
      const auth = req.headers.authorization;
      const urlToken = url.includes('token=') ? new URL(url, `http://${req.headers.host || 'localhost'}`).searchParams.get('token') : null;
      if (auth !== `Bearer ${secret}` && urlToken !== secret) {
        jsonResponse(res, 401, { error: 'Unauthorized' });
        return;
      }
    }

    try {
      // GET /api/health — always handled here (lightweight)
      if (method === 'GET' && (url === '/api/health' || url.startsWith('/api/health?'))) {
        console.error('[http-server] Handling health check');
        const peerStatuses = peerManager?.getPeerStatuses() ?? [];
        // Calculate token usage summary
        let totalTokens = 0;
        let totalInputTokens = 0;
        let totalOutputTokens = 0;
        let totalRequests = 0;

        for (const botInfo of registry.list()) {
          const bot = registry.get(botInfo.name);
          if ((bot as any)?.bridge?.tokenStatsTracker) {
            const stats = (bot as any).bridge.tokenStatsTracker.getStats();
            totalTokens += stats.global.totalTokens || 0;
            totalInputTokens += stats.global.totalInputTokens || 0;
            totalOutputTokens += stats.global.totalOutputTokens || 0;
            totalRequests += stats.global.totalRequests || 0;
          }
        }

        jsonResponse(res, 200, {
          status: 'ok',
          uptime: Math.floor((Date.now() - startTime) / 1000),
          bots: registry.list().length,
          peerBots: peerManager?.getPeerBots().length ?? 0,
          peers: peerStatuses.length,
          peersHealthy: peerStatuses.filter((p) => p.healthy).length,
          scheduledTasks: scheduler.taskCount(),
          recurringTasks: scheduler.recurringTaskCount(),
          tokenStats: {
            totalTokens,
            totalInputTokens,
            totalOutputTokens,
            totalRequests,
            hasTokenStats: totalRequests > 0,
          },
        });
        return;
      }

      // GET /api/boot-log — return last 80 lines from the service boot log file
      if (method === 'GET' && (url === '/api/boot-log' || url.startsWith('/api/boot-log?'))) {
        // Try env var first, then fall back to fixed path relative to cwd
        const logPath = process.env.SERVICE_LOG_FILE || 
          path.join(process.cwd(), 'data', 'service.log');
        if (fs.existsSync(logPath)) {
          try {
            const content = fs.readFileSync(logPath, 'utf-8');
            const lines = content.split(/\r?\n/).filter(Boolean);
            jsonResponse(res, 200, { lines: lines.slice(-80) });
          } catch {
            jsonResponse(res, 200, { lines: [] });
          }
        } else {
          jsonResponse(res, 200, { lines: [], note: 'Log file not found: ' + logPath });
        }
        return;
      }

      console.error('[http-server] Before route handlers, url:', url);
      // Dispatch to route handlers
      for (const handler of routeHandlers) {
        console.error('[http-server] Trying handler', handler.name || handler, 'for:', url);
        const result = await handler(ctx, req, res, method, url);
        if (result) {
          console.error('[http-server] Handler', handler.name || handler, 'returned true for:', url);
          return;
        }
      }
      console.error('[http-server] After route handlers, url:', url);

      console.error('[http-server] Before static file serving, url:', url);
      // Static file serving for Web UI
      if (serveStaticFiles(req, res, url)) {
        console.error('[http-server] Static file service returned true for:', url);
        return;
      }

      // 404 fallback
      jsonResponse(res, 404, { error: 'Not found' });
    } catch (err: any) {
      const statusCode = err.statusCode || 500;
      if (statusCode >= 500) {
        logger.error({ err, method, url }, 'API request error');
      }
      jsonResponse(res, statusCode, { error: err.message || 'Internal server error' });
    }
  });

  // Set up WebSocket server for Web UI streaming
  ws.handle = setupWebSocketServer(server, registry, logger, secret, peerManager, options.sessionRegistry);

  // Wire WebSocket handle to scheduler so scheduled tasks stream updates to clients
  scheduler.setWebSocketHandle(ws.handle);

  // Wire activity events: each bridge records to ActivityStore and broadcasts to WS clients
  for (const bot of registry.listRegistered()) {
    bot.bridge.onActivityEvent = (event) => {
      const recorded = activityStore.record(event);
      ws.handle?.broadcastAll({ type: 'activity_event', event: recorded });
    };
    // Wire card update broadcast so non-WebSocket conversations (WeChat, Feishu) sync to Web UI
    bot.bridge.onCardUpdate = (chatId, state, messageId, final) => {
      if (final) {
        ws.handle?.broadcastAll({ type: 'complete', chatId, messageId, state, botName: bot.name });
      } else {
        ws.handle?.broadcastAll({ type: 'state', chatId, messageId, state, botName: bot.name });
      }
    };
  }

  server.listen(port, host, () => {
    logger.info({ host, port }, 'API server started');
  });

  return server;
}
