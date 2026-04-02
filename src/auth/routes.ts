import type * as http from 'node:http';
import type { RouteHandler, RouteContext } from '../api/routes/types.js';
import type { AuthRequest } from './middleware.js';
import { AuthService } from './service.js';
import { AuthMiddleware } from './middleware.js';
import { jsonResponse, readBody } from '../api/routes/helpers.js';

// Singleton instances (lazy-initialized)
let authService: AuthService | null = null;
let authMiddleware: AuthMiddleware | null = null;

function getAuthService(logger: RouteContext['logger']): AuthService {
  if (!authService) {
    const authConfig = {
      jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
      jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
      refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
      bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '10', 10),
      uploadsDir: process.env.UPLOADS_DIR || undefined,
      maxAvatarSize: process.env.MAX_AVATAR_SIZE ? parseInt(process.env.MAX_AVATAR_SIZE, 10) : undefined,
    };
    authService = new AuthService(logger, authConfig);
  }
  return authService;
}

function getAuthMiddleware(logger: RouteContext['logger']): AuthMiddleware {
  if (!authMiddleware) {
    authMiddleware = new AuthMiddleware(getAuthService(logger), logger);
  }
  return authMiddleware;
}

export const handleAuthRoutes: RouteHandler = async (ctx, req, res, method, url) => {
  const { logger } = ctx;
  console.error('[handleAuthRoutes] Processing:', method, url, 'host:', req.headers.host);

  try {
    const parsedUrl = new URL(url, `http://${req.headers.host}`);
    const pathname = parsedUrl.pathname;
    console.error('[handleAuthRoutes] Pathname:', pathname, 'startsWith /auth/', pathname.startsWith('/auth/'), 'startsWith /users/', pathname.startsWith('/users/'));

    const authService = getAuthService(logger);
    const authMiddleware = getAuthMiddleware(logger);

    // Auth routes
    if (pathname.startsWith('/auth/')) {
      try {
        // POST /auth/login
        if (pathname === '/auth/login' && method === 'POST') {
          return await handleLogin(authService, authMiddleware, req, res);
        }

        // POST /auth/refresh
        if (pathname === '/auth/refresh' && method === 'POST') {
          return await handleRefreshToken(authService, authMiddleware, req, res);
        }

        // POST /auth/logout
        if (pathname === '/auth/logout' && method === 'POST') {
          return await handleLogout(authService, authMiddleware, req, res);
        }

        // POST /auth/register
        if (pathname === '/auth/register' && method === 'POST') {
          return await handleRegister(authService, authMiddleware, req, res);
        }

        // GET /auth/me (requires authentication)
        if (pathname === '/auth/me' && method === 'GET') {
          return await handleGetCurrentUser(authService, authMiddleware, req, res);
        }

        // POST /auth/change-password (requires authentication)
        if (pathname === '/auth/change-password' && method === 'POST') {
          return await handleChangePassword(authService, authMiddleware, req, res);
        }

        // POST /auth/logout-all (requires authentication)
        if (pathname === '/auth/logout-all' && method === 'POST') {
          return await handleLogoutAll(authService, authMiddleware, req, res);
        }
      } catch (error) {
        logger.error({ error, pathname, method }, 'Auth route handler error');
        authMiddleware.sendInternalError(res, 'Internal server error');
        return true;
      }
    }

    // User routes
    if (pathname.startsWith('/users/')) {
      try {
        // GET /users/me (requires authentication)
        if (pathname === '/users/me' && method === 'GET') {
          return await handleGetCurrentUser(authService, authMiddleware, req, res);
        }

        // PUT /users/:id - Update user profile
        const userUpdateMatch = pathname.match(/^\/users\/(\d+)$/);
        if (userUpdateMatch && method === 'PUT') {
          const userId = parseInt(userUpdateMatch[1], 10);
          return await handleUpdateProfile(authService, authMiddleware, req, res, userId);
        }

        // POST /users/:id/avatar - Upload avatar
        const avatarUploadMatch = pathname.match(/^\/users\/(\d+)\/avatar$/);
        if (avatarUploadMatch && method === 'POST') {
          const userId = parseInt(avatarUploadMatch[1], 10);
          return await handleUploadAvatar(authService, authMiddleware, req, res, userId);
        }

        // POST /users/:id/change-password - Change password
        const changePasswordMatch = pathname.match(/^\/users\/(\d+)\/change-password$/);
        if (changePasswordMatch && method === 'POST') {
          const userId = parseInt(changePasswordMatch[1], 10);
          return await handleUserChangePassword(authService, authMiddleware, req, res, userId);
        }
      } catch (error) {
        logger.error({ error, pathname, method }, 'User route handler error');
        authMiddleware.sendInternalError(res, 'Internal server error');
        return true;
      }
    }

    console.error('[handleAuthRoutes] No match, returning false for:', pathname);
    return false;
  } catch (error) {
    console.error('[handleAuthRoutes] Outer catch error:', error);
    // If URL parsing fails, still return false to let other handlers try
    return false;
  }
};

// Route handlers (keep existing)
async function handleLogin(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Validate login data
  const validation = authService.validateLogin(parsedBody);
  if (!validation.success) {
    authMiddleware.sendValidationError(res, [validation.error!]);
    return true;
  }

  try {
    // Perform login
    const result = await authService.login(
      validation.data!.email,
      validation.data!.password,
      validation.data!.rememberMe
    );

    // Send success response
    authMiddleware.sendSuccess(res, result);
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendUnauthorized(res, error.message);
    } else {
      authMiddleware.sendUnauthorized(res, 'Invalid credentials');
    }
    return true;
  }
}

async function handleRefreshToken(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Extract refresh token
  const refreshToken = authMiddleware.extractRefreshToken(req, parsedBody);
  if (!refreshToken) {
    authMiddleware.sendBadRequest(res, 'Refresh token is required');
    return true;
  }

  // Validate refresh token data
  const validation = authService.validateRefreshToken({ refresh_token: refreshToken });
  if (!validation.success) {
    authMiddleware.sendValidationError(res, [validation.error!]);
    return true;
  }

  try {
    // Refresh token
    const result = await authService.refreshToken(refreshToken);

    // Send success response
    authMiddleware.sendSuccess(res, result);
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendUnauthorized(res, error.message);
    } else {
      authMiddleware.sendUnauthorized(res, 'Invalid refresh token');
    }
    return true;
  }
}

async function handleLogout(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Extract refresh token
  const refreshToken = authMiddleware.extractRefreshToken(req, parsedBody);
  if (!refreshToken) {
    authMiddleware.sendBadRequest(res, 'Refresh token is required');
    return true;
  }

  try {
    // Perform logout
    const success = await authService.logout(refreshToken);

    if (success) {
      authMiddleware.sendSuccess(res, { message: 'Logged out successfully' });
    } else {
      authMiddleware.sendBadRequest(res, 'Invalid refresh token');
    }
    return true;
  } catch (error) {
    authMiddleware.sendInternalError(res, 'Failed to logout');
    return true;
  }
}

async function handleRegister(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Validate registration data
  const validation = authService.validateRegister(parsedBody);
  if (!validation.success) {
    authMiddleware.sendValidationError(res, [validation.error!]);
    return true;
  }

  try {
    // Perform registration
    const user = await authService.register(
      validation.data!.email,
      validation.data!.password,
      validation.data!.name
    );

    // Auto-login after registration
    const loginResult = await authService.login(
      validation.data!.email,
      validation.data!.password
    );

    // Convert user to UserResponse format
    const userResponse = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    };

    // Send success response with user and tokens
    authMiddleware.sendSuccess(res, {
      user: userResponse,
      tokens: {
        access_token: loginResult.access_token,
        refresh_token: loginResult.refresh_token,
      },
    }, 201);
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendBadRequest(res, error.message);
    } else {
      authMiddleware.sendBadRequest(res, 'Registration failed');
    }
    return true;
  }
}

async function handleGetCurrentUser(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Apply authentication middleware
  const authReq = req as AuthRequest;
  const next = () => {
    // After authentication check, get user profile
    const userProfile = authService.getUserProfile(authReq.auth!.userId);

    if (!userProfile) {
      authMiddleware.sendUnauthorized(res, 'User not found');
      return;
    }

    // Convert to UserResponse format
    const userResponse = {
      id: userProfile.id,
      email: userProfile.email,
      name: userProfile.name,
      avatarUrl: userProfile.avatarUrl,
      createdAt: userProfile.created_at,
      updatedAt: userProfile.updated_at,
    };

    authMiddleware.sendSuccess(res, userResponse);
  };

  // Check authentication
  const authContext = authMiddleware.extractAuthFromRequest(req);
  if (!authContext.authenticated) {
    authMiddleware.sendUnauthorized(res, 'Authentication required');
    return true;
  }

  authReq.auth = authContext;
  next();
  return true;
}

async function handleChangePassword(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Apply authentication middleware
  const authReq = req as AuthRequest;

  // Check authentication first
  const authContext = authMiddleware.extractAuthFromRequest(req);
  if (!authContext.authenticated) {
    authMiddleware.sendUnauthorized(res, 'Authentication required');
    return true;
  }

  authReq.auth = authContext;

  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Validate request body
  if (!parsedBody.currentPassword || !parsedBody.newPassword) {
    authMiddleware.sendBadRequest(res, 'currentPassword and newPassword are required');
    return true;
  }

  if (parsedBody.newPassword.length < 6) {
    authMiddleware.sendBadRequest(res, 'New password must be at least 6 characters');
    return true;
  }

  try {
    // Change password
    const success = await authService.updatePassword(
      authReq.auth.userId,
      parsedBody.currentPassword,
      parsedBody.newPassword
    );

    if (success) {
      authMiddleware.sendSuccess(res, { message: 'Password changed successfully' });
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to change password');
    }
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendBadRequest(res, error.message);
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to change password');
    }
    return true;
  }
}

async function handleLogoutAll(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  // Apply authentication middleware
  const authReq = req as AuthRequest;

  // Check authentication first
  const authContext = authMiddleware.extractAuthFromRequest(req);
  if (!authContext.authenticated) {
    authMiddleware.sendUnauthorized(res, 'Authentication required');
    return true;
  }

  authReq.auth = authContext;

  try {
    // Logout from all devices
    const success = await authService.logoutAll(authReq.auth.userId);

    if (success) {
      authMiddleware.sendSuccess(res, { message: 'Logged out from all devices' });
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to logout from all devices');
    }
    return true;
  } catch (error) {
    authMiddleware.sendInternalError(res, 'Failed to logout from all devices');
    return true;
  }
}

async function handleUpdateProfile(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  userId: number
): Promise<boolean> {
  // Apply authentication middleware
  const authReq = req as AuthRequest;

  // Check authentication first
  const authContext = authMiddleware.extractAuthFromRequest(req);
  if (!authContext.authenticated) {
    authMiddleware.sendUnauthorized(res, 'Authentication required');
    return true;
  }

  // Check if user is updating their own profile
  if (authContext.userId !== userId) {
    authMiddleware.sendForbidden(res, 'You can only update your own profile');
    return true;
  }

  authReq.auth = authContext;

  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Validate update profile data
  const validation = authService.validateUpdateProfile(parsedBody);
  if (!validation.success) {
    authMiddleware.sendValidationError(res, [validation.error!]);
    return true;
  }

  try {
    // Update profile
    const updatedUser = await authService.updateProfile(userId, validation.data!);

    // Send success response
    authMiddleware.sendSuccess(res, updatedUser);
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendBadRequest(res, error.message);
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to update profile');
    }
    return true;
  }
}

async function handleUploadAvatar(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  userId: number
): Promise<boolean> {
  // Apply authentication middleware
  const authReq = req as AuthRequest;

  // Check authentication first
  const authContext = authMiddleware.extractAuthFromRequest(req);
  if (!authContext.authenticated) {
    authMiddleware.sendUnauthorized(res, 'Authentication required');
    return true;
  }

  // Check if user is uploading their own avatar
  if (authContext.userId !== userId) {
    authMiddleware.sendForbidden(res, 'You can only upload your own avatar');
    return true;
  }

  authReq.auth = authContext;

  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Validate avatar upload data
  const validation = authService.validateUploadAvatar(parsedBody);
  if (!validation.success) {
    authMiddleware.sendValidationError(res, [validation.error!]);
    return true;
  }

  try {
    // Upload avatar
    const updatedUser = await authService.uploadAvatar(userId, validation.data!.avatar);

    // Send success response
    authMiddleware.sendSuccess(res, updatedUser);
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendBadRequest(res, error.message);
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to upload avatar');
    }
    return true;
  }
}

async function handleUserChangePassword(
  authService: AuthService,
  authMiddleware: AuthMiddleware,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  userId: number
): Promise<boolean> {
  // Apply authentication middleware
  const authReq = req as AuthRequest;

  // Check authentication first
  const authContext = authMiddleware.extractAuthFromRequest(req);
  if (!authContext.authenticated) {
    authMiddleware.sendUnauthorized(res, 'Authentication required');
    return true;
  }

  // Check if user is changing their own password
  if (authContext.userId !== userId) {
    authMiddleware.sendForbidden(res, 'You can only change your own password');
    return true;
  }

  authReq.auth = authContext;

  // Validate content type
  if (!authMiddleware.validateContentType(req)) {
    authMiddleware.sendBadRequest(res, 'Content-Type must be application/json');
    return true;
  }

  // Read and parse request body
  const body = await readBody(req);
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    authMiddleware.sendBadRequest(res, 'Invalid JSON body');
    return true;
  }

  // Validate change password data
  const validation = authService.validateChangePassword(parsedBody);
  if (!validation.success) {
    authMiddleware.sendValidationError(res, [validation.error!]);
    return true;
  }

  try {
    // Change password
    const success = await authService.updatePassword(
      userId,
      validation.data!.currentPassword,
      validation.data!.newPassword
    );

    if (success) {
      authMiddleware.sendSuccess(res, { message: 'Password changed successfully' });
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to change password');
    }
    return true;
  } catch (error) {
    if (error instanceof Error) {
      authMiddleware.sendBadRequest(res, error.message);
    } else {
      authMiddleware.sendBadRequest(res, 'Failed to change password');
    }
    return true;
  }
}