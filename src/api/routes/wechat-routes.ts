import type { RouteContext, RouteHandler } from './types.js';
import { jsonResponse } from './helpers.js';
import { wechatQrStore } from '../wechat-qr-store.js';

/**
 * GET /api/wechat/qr-status
 * Returns current pending WeChat QR login states for all bots.
 */
export const handleWechatRoutes: RouteHandler = async (ctx, req, res, method, url) => {
  if (method === 'GET' && (url === '/api/wechat/qr-status' || url.startsWith('/api/wechat/qr-status?'))) {
    jsonResponse(res, 200, { entries: wechatQrStore.getAll() });
    return true;
  }
  return false;
};
