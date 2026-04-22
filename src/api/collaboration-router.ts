import type { Logger } from '../utils/logger.js';

interface RouteResult {
  targetBots: Array<{ name: string; specialties?: string[]; description?: string }>;
  reason?: string;
}

export class CollaborationRouter {
  constructor(logger: Logger) {
    // Stub
  }

  route(group: string, text: string, bots: Map<string, { name: string; specialties?: string[]; description?: string }>): RouteResult {
    return { targetBots: [] };
  }
}
