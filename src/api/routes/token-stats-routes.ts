import type { RouteContext } from './types.js';
import type http from 'node:http';

export function handleTokenStatsRoutes(ctx: RouteContext, req: http.IncomingMessage, res: http.ServerResponse, method: string, url: string): boolean {
  return false;
}
