import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import type * as http from 'node:http';
import { jsonResponse, escapeHtml, wrapPreviewHtml, parseJsonBody } from './helpers.js';
import type { RouteContext } from './types.js';
import { StorageFactory } from '../storage/storage-factory.js';

export async function handleFileRoutes(
  ctx: RouteContext,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  method: string,
  url: string,
): Promise<boolean> {
  const { logger } = ctx;

  // POST /api/upload — save uploaded files
  if (method === 'POST' && (url === '/api/upload' || url.startsWith('/api/upload?'))) {
    const MAX_UPLOAD_SIZE = 50 * 1024 * 1024; // 50 MB
    const chunks: Buffer[] = [];
    let totalSize = 0;

    await new Promise<void>((resolve, reject) => {
      req.on('data', (chunk: Buffer) => {
        totalSize += chunk.length;
        if (totalSize > MAX_UPLOAD_SIZE) {
          req.destroy();
          reject(Object.assign(new Error('File too large (max 50 MB)'), { statusCode: 413 }));
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => resolve());
      req.on('error', reject);
    });

    const buffer = Buffer.concat(chunks);
    const urlObj = new URL(url, `http://${req.headers.host || 'localhost'}`);
    const originalName = urlObj.searchParams.get('filename') || 'upload';
    const chatId = urlObj.searchParams.get('chatId') || 'web';

    const uploadDir = path.join(os.tmpdir(), 'metabot-uploads', chatId);
    fs.mkdirSync(uploadDir, { recursive: true });

    const safeName = originalName.replace(/[^a-zA-Z0-9._\-\u4e00-\u9fff]/g, '_');
    const filePath = path.join(uploadDir, safeName);
    fs.writeFileSync(filePath, buffer);

    logger.info({ chatId, filename: safeName, size: buffer.length }, 'File uploaded');
    jsonResponse(res, 200, { path: filePath, filename: safeName, size: buffer.length });
    return true;
  }

  // --- Multipart Upload API ---

  // Helper to get storage adapter
  function getStorageAdapter() {
    // Create local storage adapter using the same directory as existing uploads
    const baseDir = path.join(os.tmpdir(), 'metabot-uploads');
    return StorageFactory.createAdapter({
      type: 'local',
      baseDir,
      maxFileSize: 10 * 1024 * 1024 * 1024, // 10 GB
    });
  }

  // POST /api/uploads — initiate multipart upload
  if (method === 'POST' && url === '/api/uploads') {
    try {
      const body = await parseJsonBody(req);
      const key = body.key as string;
      const contentType = body.contentType as string | undefined;
      const metadata = body.metadata as Record<string, string> | undefined;

      if (!key) {
        jsonResponse(res, 400, { error: 'Missing required field: key' });
        return true;
      }

      const storage = getStorageAdapter();
      const upload = await storage.createMultipartUpload(key, {
        contentType,
        metadata,
      });

      jsonResponse(res, 200, upload);
      return true;
    } catch (err: any) {
      logger.error({ err }, 'Multipart upload initiation failed');
      jsonResponse(res, 500, { error: err.message || 'Internal server error' });
      return true;
    }
  }

  // POST /api/uploads/:uploadId/parts — upload a part
  if (method === 'POST' && url.match(/^\/api\/uploads\/([^/]+)\/parts$/)) {
    const match = url.match(/^\/api\/uploads\/([^/]+)\/parts$/);
    const uploadId = match ? decodeURIComponent(match[1]) : '';

    const urlObj = new URL(url, `http://${req.headers.host || 'localhost'}`);
    const partNumber = parseInt(urlObj.searchParams.get('partNumber') || '0', 10);
    const key = urlObj.searchParams.get('key') || '';

    if (!uploadId || !partNumber || partNumber < 1 || !key) {
      jsonResponse(res, 400, { error: 'Missing or invalid parameters' });
      return true;
    }

    try {
      const chunks: Buffer[] = [];
      let totalSize = 0;
      const MAX_PART_SIZE = 100 * 1024 * 1024; // 100 MB per part

      await new Promise<void>((resolve, reject) => {
        req.on('data', (chunk: Buffer) => {
          totalSize += chunk.length;
          if (totalSize > MAX_PART_SIZE) {
            req.destroy();
            reject(Object.assign(new Error('Part too large (max 100 MB)'), { statusCode: 413 }));
            return;
          }
          chunks.push(chunk);
        });
        req.on('end', () => resolve());
        req.on('error', reject);
      });

      const buffer = Buffer.concat(chunks);
      const storage = getStorageAdapter();
      const part = await storage.uploadPart(uploadId, key, partNumber, buffer);

      jsonResponse(res, 200, {
        partNumber: part.partNumber,
        size: part.size,
        etag: part.etag,
      });
      return true;
    } catch (err: any) {
      logger.error({ err, uploadId, partNumber }, 'Part upload failed');
      jsonResponse(res, err.statusCode || 500, { error: err.message || 'Internal server error' });
      return true;
    }
  }

  // POST /api/uploads/:uploadId/complete — complete multipart upload
  if (method === 'POST' && url.match(/^\/api\/uploads\/([^/]+)\/complete$/)) {
    const match = url.match(/^\/api\/uploads\/([^/]+)\/complete$/);
    const uploadId = match ? decodeURIComponent(match[1]) : '';

    try {
      const body = await parseJsonBody(req);
      const key = body.key as string;
      const parts = body.parts as Array<{ partNumber: number; etag: string }>;

      if (!uploadId || !key || !Array.isArray(parts) || parts.length === 0) {
        jsonResponse(res, 400, { error: 'Missing or invalid parameters' });
        return true;
      }

      const storage = getStorageAdapter();
      const metadata = await storage.completeMultipartUpload(uploadId, key, parts);

      jsonResponse(res, 200, metadata);
      return true;
    } catch (err: any) {
      logger.error({ err, uploadId }, 'Multipart completion failed');
      jsonResponse(res, 500, { error: err.message || 'Internal server error' });
      return true;
    }
  }

  // DELETE /api/uploads/:uploadId — abort multipart upload
  if (method === 'DELETE' && url.match(/^\/api\/uploads\/[^/]+$/)) {
    const uploadId = decodeURIComponent(url.split('/')[3]);
    const urlObj = new URL(url, `http://${req.headers.host || 'localhost'}`);
    const key = urlObj.searchParams.get('key') || '';

    if (!uploadId || !key) {
      jsonResponse(res, 400, { error: 'Missing required parameter: key' });
      return true;
    }

    try {
      const storage = getStorageAdapter();
      await storage.abortMultipartUpload(uploadId, key);
      jsonResponse(res, 200, { success: true });
      return true;
    } catch (err: any) {
      logger.error({ err, uploadId }, 'Multipart abort failed');
      jsonResponse(res, 500, { error: err.message || 'Internal server error' });
      return true;
    }
  }

  // GET /api/uploads — list multipart uploads
  if (method === 'GET' && url === '/api/uploads') {
    const urlObj = new URL(url, `http://${req.headers.host || 'localhost'}`);
    const prefix = urlObj.searchParams.get('prefix') || undefined;

    try {
      const storage = getStorageAdapter();
      const uploads = await storage.listMultipartUploads(prefix);
      jsonResponse(res, 200, { uploads });
      return true;
    } catch (err: any) {
      logger.error({ err }, 'List multipart uploads failed');
      jsonResponse(res, 500, { error: err.message || 'Internal server error' });
      return true;
    }
  }

  // GET /api/uploads/:uploadId — get upload info
  if (method === 'GET' && url.match(/^\/api\/uploads\/[^/]+$/)) {
    const uploadId = decodeURIComponent(url.split('/')[3]);
    const urlObj = new URL(url, `http://${req.headers.host || 'localhost'}`);
    const key = urlObj.searchParams.get('key') || '';

    if (!uploadId || !key) {
      jsonResponse(res, 400, { error: 'Missing required parameter: key' });
      return true;
    }

    try {
      const storage = getStorageAdapter();
      const allUploads = await storage.listMultipartUploads();
      const upload = allUploads.find(u => u.uploadId === uploadId && u.key === key);

      if (!upload) {
        jsonResponse(res, 404, { error: 'Upload not found' });
        return true;
      }

      jsonResponse(res, 200, upload);
      return true;
    } catch (err: any) {
      logger.error({ err, uploadId }, 'Get upload info failed');
      jsonResponse(res, 500, { error: err.message || 'Internal server error' });
      return true;
    }
  }

  // GET /api/files/preview/<chatId>/<filename> — convert docx/xlsx to HTML
  if (method === 'GET' && url.startsWith('/api/files/preview/')) {
    const filePart = decodeURIComponent(url.slice('/api/files/preview/'.length).split('?')[0]);
    const fullPath = path.resolve(path.join(os.tmpdir(), 'metabot-uploads', filePart));
    const uploadsRoot = path.resolve(path.join(os.tmpdir(), 'metabot-uploads'));

    if (!fullPath.startsWith(uploadsRoot)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return true;
    }

    try {
      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('File not found');
        return true;
      }

      const ext = path.extname(fullPath).toLowerCase();
      let html = '';

      if (ext === '.docx') {
        const mammoth = await import('mammoth');
        const result = await mammoth.default.convertToHtml({ path: fullPath });
        html = wrapPreviewHtml(path.basename(fullPath), result.value);
      } else if (ext === '.xlsx' || ext === '.xls') {
        const XLSX = await import('xlsx');
        const workbook = XLSX.read(fs.readFileSync(fullPath));
        const tables: string[] = [];
        for (const name of workbook.SheetNames) {
          const sheet = workbook.Sheets[name];
          tables.push(`<h2>${escapeHtml(name)}</h2>` + XLSX.utils.sheet_to_html(sheet));
        }
        html = wrapPreviewHtml(path.basename(fullPath), tables.join('\n'));
      } else if (ext === '.pptx' || ext === '.ppt') {
        const { execFileSync } = await import('child_process');
        const tmpOut = path.join(os.tmpdir(), 'metabot-preview-' + Date.now());
        fs.mkdirSync(tmpOut, { recursive: true });
        try {
          execFileSync('soffice', ['--headless', '--convert-to', 'html', '--outdir', tmpOut, fullPath], { timeout: 30000 });
          const htmlFile = fs.readdirSync(tmpOut).find((f: string) => f.endsWith('.html'));
          if (htmlFile) {
            html = fs.readFileSync(path.join(tmpOut, htmlFile), 'utf-8');
          } else {
            throw new Error('LibreOffice conversion produced no output');
          }
        } finally {
          fs.rmSync(tmpOut, { recursive: true, force: true });
        }
      } else {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Unsupported format for preview');
        return true;
      }

      const buf = Buffer.from(html, 'utf-8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': buf.length.toString(),
        'Cache-Control': 'private, max-age=300',
      });
      res.end(buf);
    } catch (err: any) {
      logger.error({ err, path: fullPath }, 'File preview conversion error');
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Conversion failed: ' + (err.message || 'unknown error'));
    }
    return true;
  }

  // GET /api/files/<chatId>/<filename> — serve uploaded files
  if (method === 'GET' && url.startsWith('/api/files/')) {
    const filePart = decodeURIComponent(url.slice('/api/files/'.length).split('?')[0]);
    const fullPath = path.resolve(path.join(os.tmpdir(), 'metabot-uploads', filePart));
    const uploadsRoot = path.resolve(path.join(os.tmpdir(), 'metabot-uploads'));

    if (!fullPath.startsWith(uploadsRoot)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return true;
    }

    try {
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        const ext = path.extname(fullPath).toLowerCase();
        const mimeMap: Record<string, string> = {
          '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
          '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bmp': 'image/bmp',
          '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.avi': 'video/x-msvideo',
          '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.flac': 'audio/flac',
          '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          '.zip': 'application/zip', '.txt': 'text/plain; charset=utf-8',
          '.json': 'application/json; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
          '.md': 'text/markdown; charset=utf-8', '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
        };
        const contentType = mimeMap[ext] || 'application/octet-stream';
        const content = fs.readFileSync(fullPath);
        const fileName = path.basename(fullPath);
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': content.length.toString(),
          'Content-Disposition': `inline; filename="${encodeURIComponent(fileName)}"`,
          'Cache-Control': 'private, max-age=3600',
        });
        res.end(content);
        return true;
      }
    } catch { /* fall through */ }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('File not found');
    return true;
  }

  return false;
}
