import type * as http from 'node:http';
import type { AuthService } from './service.js';
import type { Logger } from '../utils/logger.js';

export interface AuthContext {
  userId: number;
  authenticated: boolean;
}

export interface AuthRequest extends http.IncomingMessage {
  auth?: AuthContext;
}

export class AuthMiddleware {
  private authService: AuthService;
  private logger: Logger;

  constructor(authService: AuthService, logger: Logger) {
    this.authService = authService;
    this.logger = logger.child({ module: 'auth-middleware' });
  }

  /**
   * Middleware to require authentication
   */
  requireAuth() {
    return (req: AuthRequest, res: http.ServerResponse, next: () => void) => {
      const authContext = this.extractAuthFromRequest(req);

      if (!authContext.authenticated) {
        this.sendUnauthorized(res, 'Authentication required');
        return;
      }

      req.auth = authContext;
      next();
    };
  }

  /**
   * Middleware for optional authentication
   */
  optionalAuth() {
    return (req: AuthRequest, res: http.ServerResponse, next: () => void) => {
      const authContext = this.extractAuthFromRequest(req);
      req.auth = authContext;
      next();
    };
  }

  /**
   * Extract authentication from request headers
   */
  extractAuthFromRequest(req: http.IncomingMessage): AuthContext {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { userId: 0, authenticated: false };
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const result = this.authService.verifyAccessToken(token);

    if (!result.valid) {
      this.logger.debug('Invalid access token');
      return { userId: 0, authenticated: false };
    }

    return {
      userId: result.userId,
      authenticated: true,
    };
  }

  /**
   * Send unauthorized response
   */
  sendUnauthorized(res: http.ServerResponse, message: string = 'Unauthorized') {
    res.writeHead(401, {
      'Content-Type': 'application/json',
      'WWW-Authenticate': 'Bearer realm="API"',
    });

    res.end(JSON.stringify({
      error: 'Unauthorized',
      message,
      timestamp: new Date().toISOString(),
    }));
  }

  /**
   * Send forbidden response
   */
  sendForbidden(res: http.ServerResponse, message: string = 'Forbidden') {
    res.writeHead(403, {
      'Content-Type': 'application/json',
    });

    res.end(JSON.stringify({
      error: 'Forbidden',
      message,
      timestamp: new Date().toISOString(),
    }));
  }

  /**
   * Extract refresh token from request body or header
   */
  extractRefreshToken(req: http.IncomingMessage, body?: any): string | null {
    // Try to get from Authorization header first
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Refresh ')) {
      return authHeader.substring(8); // Remove 'Refresh ' prefix
    }

    // Try to get from request body
    if (body && body.refresh_token) {
      return body.refresh_token;
    }

    // Try to get from query parameters
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const refreshToken = url.searchParams.get('refresh_token');
    if (refreshToken) {
      return refreshToken;
    }

    return null;
  }

  /**
   * Validate request content type
   */
  validateContentType(req: http.IncomingMessage, expectedType: string = 'application/json'): boolean {
    const contentType = req.headers['content-type'];
    return contentType?.startsWith(expectedType) || false;
  }

  /**
   * Send bad request response
   */
  sendBadRequest(res: http.ServerResponse, message: string = 'Bad Request') {
    res.writeHead(400, {
      'Content-Type': 'application/json',
    });

    res.end(JSON.stringify({
      error: 'Bad Request',
      message,
      timestamp: new Date().toISOString(),
    }));
  }

  /**
   * Send validation error response
   */
  sendValidationError(res: http.ServerResponse, errors: string[]) {
    res.writeHead(422, {
      'Content-Type': 'application/json',
    });

    res.end(JSON.stringify({
      error: 'Validation Error',
      messages: errors,
      timestamp: new Date().toISOString(),
    }));
  }

  /**
   * Send internal server error response
   */
  sendInternalError(res: http.ServerResponse, message: string = 'Internal Server Error') {
    res.writeHead(500, {
      'Content-Type': 'application/json',
    });

    res.end(JSON.stringify({
      error: 'Internal Server Error',
      message,
      timestamp: new Date().toISOString(),
    }));
  }

  /**
   * Send success response
   */
  sendSuccess(res: http.ServerResponse, data: any, statusCode: number = 200) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
    });

    res.end(JSON.stringify({
      success: true,
      data,
      timestamp: new Date().toISOString(),
    }));
  }
}