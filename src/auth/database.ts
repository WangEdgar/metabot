import Database from 'better-sqlite3';
import * as path from 'path';
import type { User, RefreshToken } from './types.js';

export class AuthDatabase {
  private db: Database.Database;

  constructor(dbPath: string = 'data/auth.db') {
    const fullPath = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);
    this.db = new Database(fullPath);
    this.initializeTables();
    this.migrateAddAvatarColumn();
  }

  private initializeTables() {
    // Create users table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        avatar_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create refresh_tokens table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token TEXT UNIQUE NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Create indexes
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token)');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id)');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at)');
  }

  // User methods
  createUser(email: string, passwordHash: string, name: string): User {
    const stmt = this.db.prepare(`
      INSERT INTO users (email, password_hash, name)
      VALUES (?, ?, ?)
      RETURNING id, email, password_hash, name, avatar_url, created_at, updated_at
    `);

    return stmt.get(email, passwordHash, name) as User;
  }

  getUserById(id: number): User | null {
    const stmt = this.db.prepare(`
      SELECT id, email, password_hash, name, avatar_url, created_at, updated_at
      FROM users
      WHERE id = ?
    `);

    return stmt.get(id) as User | null;
  }

  getUserByEmail(email: string): User | null {
    const stmt = this.db.prepare(`
      SELECT id, email, password_hash, name, avatar_url, created_at, updated_at
      FROM users
      WHERE email = ?
    `);

    return stmt.get(email) as User | null;
  }

  updateUser(id: number, updates: Partial<Omit<User, 'id' | 'created_at' | 'updated_at'>>): User | null {
    const fields = [];
    const values = [];

    if (updates.email !== undefined) {
      fields.push('email = ?');
      values.push(updates.email);
    }

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }

    if (updates.password_hash !== undefined) {
      fields.push('password_hash = ?');
      values.push(updates.password_hash);
    }

    if (updates.avatar_url !== undefined) {
      fields.push('avatar_url = ?');
      values.push(updates.avatar_url);
    }

    if (fields.length === 0) {
      return this.getUserById(id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE users
      SET ${fields.join(', ')}
      WHERE id = ?
      RETURNING id, email, password_hash, name, avatar_url, created_at, updated_at
    `);

    return stmt.get(...values) as User | null;
  }

  deleteUser(id: number): boolean {
    const stmt = this.db.prepare('DELETE FROM users WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // Refresh token methods
  createRefreshToken(userId: number, token: string, expiresAt: Date): RefreshToken {
    const stmt = this.db.prepare(`
      INSERT INTO refresh_tokens (user_id, token, expires_at)
      VALUES (?, ?, ?)
      RETURNING id, user_id, token, expires_at, created_at
    `);

    return stmt.get(userId, token, expiresAt.toISOString()) as RefreshToken;
  }

  getRefreshToken(token: string): RefreshToken | null {
    const stmt = this.db.prepare(`
      SELECT id, user_id, token, expires_at, created_at
      FROM refresh_tokens
      WHERE token = ?
    `);

    return stmt.get(token) as RefreshToken | null;
  }

  deleteRefreshToken(token: string): boolean {
    const stmt = this.db.prepare('DELETE FROM refresh_tokens WHERE token = ?');
    const result = stmt.run(token);
    return result.changes > 0;
  }

  deleteAllRefreshTokensForUser(userId: number): boolean {
    const stmt = this.db.prepare('DELETE FROM refresh_tokens WHERE user_id = ?');
    const result = stmt.run(userId);
    return result.changes > 0;
  }

  deleteExpiredRefreshTokens(): number {
    const stmt = this.db.prepare('DELETE FROM refresh_tokens WHERE expires_at < CURRENT_TIMESTAMP');
    const result = stmt.run();
    return result.changes;
  }

  // Migration method to add avatar_url column if it doesn't exist
  migrateAddAvatarColumn() {
    try {
      // Check if avatar_url column exists
      const checkStmt = this.db.prepare(`
        SELECT COUNT(*) as count FROM pragma_table_info('users') WHERE name = 'avatar_url'
      `);
      const result = checkStmt.get() as { count: number };

      if (result.count === 0) {
        // Add avatar_url column
        this.db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT');
        console.log('Added avatar_url column to users table');
      }
    } catch (error) {
      console.error('Failed to migrate database:', error);
    }
  }

  // Cleanup method
  close() {
    this.db.close();
  }
}