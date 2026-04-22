/**
 * Server-side group manager: stores groups of bots for group chat.
 * Groups are stored in SQLite database for persistence.
 */

import Database from 'better-sqlite3';
import * as path from 'node:path';
import * as os from 'node:os';
import * as fs from 'node:fs';
import type { Logger } from '../utils/logger.js';

export interface ChatGroup {
  id: string;
  name: string;
  members: string[];   // bot names
  createdAt: number;
  // Collaboration protocol fields
  protocol?: 'mention' | 'broadcast' | 'smart';  // Routing protocol, default 'mention'
  contextSharing?: boolean;                      // Whether to share context between bots, default false
  conflictResolution?: 'first' | 'vote' | 'priority';  // Conflict resolution method, default 'first'
  status?: 'active' | 'idle' | 'collaborating';  // Group status, default 'active'
  description?: string;                          // Optional group description
  owner?: string;                                // Creator bot name
}

export class GroupManager {
  private db: Database.Database;
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger.child({ module: 'group-manager' });
    const dbDir = path.join(os.homedir(), '.metabot');
    if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
    const dbPath = path.join(dbDir, 'teams.db');  // Share same database as TeamManager
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chat_groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        members TEXT NOT NULL DEFAULT '[]',
        protocol TEXT DEFAULT 'mention',
        context_sharing BOOLEAN DEFAULT 0,
        conflict_resolution TEXT DEFAULT 'first',
        status TEXT DEFAULT 'active',
        description TEXT DEFAULT '',
        owner TEXT DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
    this.logger.info('Chat groups database initialized');
  }

  create(name: string, members: string[], options: {
    protocol?: 'mention' | 'broadcast' | 'smart';
    contextSharing?: boolean;
    conflictResolution?: 'first' | 'vote' | 'priority';
    status?: 'active' | 'idle' | 'collaborating';
    description?: string;
    owner?: string;
  } = {}): ChatGroup {
    const id = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const group: ChatGroup = {
      id,
      name,
      members,
      createdAt: now,
      protocol: options.protocol || 'mention',
      contextSharing: options.contextSharing || false,
      conflictResolution: options.conflictResolution || 'first',
      status: options.status || 'active',
      description: options.description || '',
      owner: options.owner || '',
    };

    this.db.prepare(
      'INSERT INTO chat_groups (id, name, members, protocol, context_sharing, conflict_resolution, status, description, owner, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      name,
      JSON.stringify(members),
      group.protocol,
      group.contextSharing ? 1 : 0,
      group.conflictResolution,
      group.status,
      group.description,
      group.owner,
      now,
      now
    );

    this.logger.info({ groupId: id, name, members }, 'Chat group created');
    return group;
  }

  get(id: string): ChatGroup | undefined {
    const row = this.db.prepare('SELECT * FROM chat_groups WHERE id = ?').get(id) as any;
    return row ? this.rowToChatGroup(row) : undefined;
  }

  update(id: string, updates: Partial<Omit<ChatGroup, 'id' | 'createdAt'>>): ChatGroup | undefined {
    const group = this.get(id);
    if (!group) return undefined;

    const newName = updates.name ?? group.name;
    const newMembers = updates.members ?? group.members;
    const newProtocol = updates.protocol ?? group.protocol;
    const newContextSharing = updates.contextSharing ?? group.contextSharing;
    const newConflictResolution = updates.conflictResolution ?? group.conflictResolution;
    const newStatus = updates.status ?? group.status;
    const newDescription = updates.description ?? group.description;
    const newOwner = updates.owner ?? group.owner;
    const now = Date.now();

    this.db.prepare(
      'UPDATE chat_groups SET name=?, members=?, protocol=?, context_sharing=?, conflict_resolution=?, status=?, description=?, owner=?, updated_at=? WHERE id=?'
    ).run(
      newName,
      JSON.stringify(newMembers),
      newProtocol,
      newContextSharing ? 1 : 0,
      newConflictResolution,
      newStatus,
      newDescription,
      newOwner,
      now,
      id
    );

    const updatedGroup = {
      ...group,
      name: newName,
      members: newMembers,
      protocol: newProtocol,
      contextSharing: newContextSharing,
      conflictResolution: newConflictResolution,
      status: newStatus,
      description: newDescription,
      owner: newOwner,
    };

    this.logger.info({ groupId: id }, 'Chat group updated');
    return updatedGroup;
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM chat_groups WHERE id = ?').run(id);
    const deleted = result.changes > 0;
    if (deleted) {
      this.logger.info({ groupId: id }, 'Chat group deleted');
    }
    return deleted;
  }

  list(): ChatGroup[] {
    const rows = this.db.prepare('SELECT * FROM chat_groups ORDER BY created_at DESC').all() as any[];
    return rows.map(r => this.rowToChatGroup(r));
  }

  private rowToChatGroup(row: any): ChatGroup {
    return {
      id: row.id,
      name: row.name,
      members: JSON.parse(row.members),
      createdAt: row.created_at,
      protocol: row.protocol || 'mention',
      contextSharing: Boolean(row.context_sharing),
      conflictResolution: row.conflict_resolution || 'first',
      status: row.status || 'active',
      description: row.description || '',
      owner: row.owner || '',
    };
  }

  destroy(): void {
    this.db.close();
  }
}
