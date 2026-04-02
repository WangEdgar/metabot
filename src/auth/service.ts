import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import * as fs from 'fs/promises';
import * as path from 'path';
import type { Logger } from '../utils/logger.js';
import { AuthDatabase } from './database.js';
import type {
  User,
  LoginRequest,
  LoginResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  UserProfile,
  AuthConfig,
  UpdateProfileDto,
  UploadAvatarDto,
  ChangePasswordDto,
  UserResponse
} from './types.js';

// Validation schemas
const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional().default(false),
});

const registerSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

const refreshTokenSchema = z.object({
  refresh_token: z.string().min(1, 'Refresh token is required'),
});

// New validation schemas for user profile operations
const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  email: z.string().email('Invalid email format').optional(),
}).refine(data => data.name !== undefined || data.email !== undefined, {
  message: 'At least one field (name or email) must be provided',
});

const uploadAvatarSchema = z.object({
  avatar: z.string().min(1, 'Avatar data is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export class AuthService {
  private db: AuthDatabase;
  private logger: Logger;
  private config: AuthConfig;

  constructor(logger: Logger, config: AuthConfig) {
    this.logger = logger.child({ module: 'auth' });
    this.config = config;
    this.db = new AuthDatabase();
  }

  // Validation methods
  validateLogin(data: unknown): { success: boolean; data?: LoginRequest; error?: string } {
    try {
      const validated = loginSchema.parse(data);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { success: false, error: error.issues[0].message };
      }
      return { success: false, error: 'Invalid login data' };
    }
  }

  validateRegister(data: unknown): { success: boolean; data?: { email: string; password: string; name: string }; error?: string } {
    try {
      const validated = registerSchema.parse(data);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { success: false, error: error.issues[0].message };
      }
      return { success: false, error: 'Invalid registration data' };
    }
  }

  validateRefreshToken(data: unknown): { success: boolean; data?: RefreshTokenRequest; error?: string } {
    try {
      const validated = refreshTokenSchema.parse(data);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { success: false, error: error.issues[0].message };
      }
      return { success: false, error: 'Invalid refresh token data' };
    }
  }

  validateUpdateProfile(data: unknown): { success: boolean; data?: UpdateProfileDto; error?: string } {
    try {
      const validated = updateProfileSchema.parse(data);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { success: false, error: error.issues[0].message };
      }
      return { success: false, error: 'Invalid update profile data' };
    }
  }

  validateUploadAvatar(data: unknown): { success: boolean; data?: UploadAvatarDto; error?: string } {
    try {
      const validated = uploadAvatarSchema.parse(data);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { success: false, error: error.issues[0].message };
      }
      return { success: false, error: 'Invalid avatar upload data' };
    }
  }

  validateChangePassword(data: unknown): { success: boolean; data?: ChangePasswordDto; error?: string } {
    try {
      const validated = changePasswordSchema.parse(data);
      return { success: true, data: validated };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { success: false, error: error.issues[0].message };
      }
      return { success: false, error: 'Invalid change password data' };
    }
  }

  // Core authentication methods
  async register(email: string, password: string, name: string): Promise<UserProfile> {
    // Check if user already exists
    const existingUser = this.db.getUserByEmail(email);
    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, this.config.bcryptRounds);

    // Create user
    const user = this.db.createUser(email, passwordHash, name);

    // Clean up expired tokens
    this.db.deleteExpiredRefreshTokens();

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatar_url || undefined,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
  }

  async login(email: string, password: string, rememberMe: boolean = false): Promise<LoginResponse> {
    // Find user
    const user = this.db.getUserByEmail(email);
    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      throw new Error('Invalid email or password');
    }

    // Generate tokens
    const accessToken = this.generateAccessToken(user.id);
    const refreshToken = this.generateRefreshToken();

    // Calculate expiration
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + this.getRefreshTokenExpirySeconds(rememberMe));

    // Store refresh token
    this.db.createRefreshToken(user.id, refreshToken, expiresAt);

    // Clean up expired tokens
    this.db.deleteExpiredRefreshTokens();

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }

  async refreshToken(refreshToken: string): Promise<RefreshTokenResponse> {
    // Find refresh token
    const tokenRecord = this.db.getRefreshToken(refreshToken);
    if (!tokenRecord) {
      throw new Error('Invalid refresh token');
    }

    // Check if token is expired
    const expiresAt = new Date(tokenRecord.expires_at);
    if (expiresAt < new Date()) {
      this.db.deleteRefreshToken(refreshToken);
      throw new Error('Refresh token expired');
    }

    // Get user
    const user = this.db.getUserById(tokenRecord.user_id);
    if (!user) {
      this.db.deleteRefreshToken(refreshToken);
      throw new Error('User not found');
    }

    // Generate new tokens
    const newAccessToken = this.generateAccessToken(user.id);
    const newRefreshToken = this.generateRefreshToken();

    // Calculate new expiration (extend from now)
    const newExpiresAt = new Date();
    newExpiresAt.setSeconds(newExpiresAt.getSeconds() + this.getRefreshTokenExpirySeconds(true));

    // Store new refresh token and delete old one
    this.db.createRefreshToken(user.id, newRefreshToken, newExpiresAt);
    this.db.deleteRefreshToken(refreshToken);

    return {
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
    };
  }

  async logout(refreshToken: string): Promise<boolean> {
    return this.db.deleteRefreshToken(refreshToken);
  }

  async logoutAll(userId: number): Promise<boolean> {
    return this.db.deleteAllRefreshTokensForUser(userId);
  }

  // Token verification
  verifyAccessToken(token: string): { userId: number; valid: boolean } {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as { userId: number };
      return { userId: decoded.userId, valid: true };
    } catch (error) {
      this.logger.debug({ error }, 'Access token verification failed');
      return { userId: 0, valid: false };
    }
  }

  // User management
  getUserProfile(userId: number): UserProfile | null {
    const user = this.db.getUserById(userId);
    if (!user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatar_url || undefined,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };
  }

  async updateProfile(userId: number, updates: UpdateProfileDto): Promise<UserResponse> {
    const user = this.db.getUserById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Check if email is being updated and if it's already taken
    if (updates.email && updates.email !== user.email) {
      const existingUser = this.db.getUserByEmail(updates.email);
      if (existingUser) {
        throw new Error('Email is already in use');
      }
    }

    // Prepare update data
    const updateData: Partial<Omit<User, 'id' | 'created_at' | 'updated_at'>> = {};
    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.email !== undefined) updateData.email = updates.email;

    // Update user
    const updatedUser = this.db.updateUser(userId, updateData);
    if (!updatedUser) {
      throw new Error('Failed to update user profile');
    }

    return this.mapUserToResponse(updatedUser);
  }

  async uploadAvatar(userId: number, avatarData: string): Promise<UserResponse> {
    const user = this.db.getUserById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Delete old avatar if exists
    if (user.avatar_url) {
      const oldAvatarPath = path.join(process.cwd(), user.avatar_url);
      try {
        await fs.unlink(oldAvatarPath);
      } catch (error) {
        // Ignore error if file doesn't exist
        this.logger.warn({ error, path: oldAvatarPath }, 'Failed to delete old avatar');
      }
    }

    // Validate and process avatar
    const avatarUrl = await this.processAvatarUpload(userId, avatarData);

    // Update user with new avatar URL
    const updatedUser = this.db.updateUser(userId, { avatar_url: avatarUrl });
    if (!updatedUser) {
      throw new Error('Failed to update user avatar');
    }

    return this.mapUserToResponse(updatedUser);
  }

  async updatePassword(userId: number, currentPassword: string, newPassword: string): Promise<boolean> {
    const user = this.db.getUserById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      throw new Error('Current password is incorrect');
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, this.config.bcryptRounds);

    // Update user
    const updated = this.db.updateUser(userId, { password_hash: newPasswordHash });
    return updated !== null;
  }

  // Helper methods
  private async processAvatarUpload(userId: number, avatarData: string): Promise<string> {
    // Extract MIME type from base64 data
    const mimeMatch = avatarData.match(/^data:(image\/\w+);base64,/);
    if (!mimeMatch) {
      throw new Error('Invalid base64 image data format');
    }

    const mimeType = mimeMatch[1];

    // Allowed image types
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(mimeType)) {
      throw new Error('Only JPEG, PNG, GIF, and WebP images are allowed');
    }

    // Decode base64 data
    const base64Data = avatarData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Validate file size (default 5MB)
    const maxSize = this.config.maxAvatarSize || 5 * 1024 * 1024; // 5MB
    if (buffer.length > maxSize) {
      throw new Error(`Avatar size exceeds limit of ${maxSize / (1024 * 1024)}MB`);
    }

    // Create uploads directory if it doesn't exist
    const uploadsDir = this.config.uploadsDir || path.join(process.cwd(), 'uploads', 'avatars');
    await fs.mkdir(uploadsDir, { recursive: true });

    // Generate unique filename
    const extension = mimeType.split('/')[1];
    const timestamp = Date.now();
    const filename = `user-${userId}-${timestamp}.${extension}`;
    const filePath = path.join(uploadsDir, filename);

    // Save file
    await fs.writeFile(filePath, buffer);

    // Return relative path for URL
    return `/uploads/avatars/${filename}`;
  }

  private mapUserToResponse(user: User): UserResponse {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatar_url || undefined,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    };
  }

  private generateAccessToken(userId: number): string {
    return jwt.sign(
      { userId },
      this.config.jwtSecret,
      { expiresIn: this.config.jwtExpiresIn as any }
    );
  }

  private generateRefreshToken(): string {
    return randomBytes(64).toString('hex');
  }

  private getRefreshTokenExpirySeconds(rememberMe: boolean): number {
    // Parse duration string like "7d", "30d", etc.
    const match = this.config.refreshTokenExpiresIn.match(/^(\d+)([dhms])$/);
    if (!match) {
      return 7 * 24 * 60 * 60; // Default: 7 days
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 'd': return value * 24 * 60 * 60;
      case 'h': return value * 60 * 60;
      case 'm': return value * 60;
      case 's': return value;
      default: return 7 * 24 * 60 * 60;
    }
  }

  // Cleanup
  close() {
    this.db.close();
  }
}