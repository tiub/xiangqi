import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as schema from './schema';

const client = createClient({
  url: process.env.DATABASE_URL || 'file:xiangqi.db',
});

// 自动建表（开发阶段）- 分条执行避免多语句执行问题
async function ensureTables() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      theme_id TEXT NOT NULL DEFAULT 'morning-light',
      custom_theme_config TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL DEFAULT '{}',
      evolution_log TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      visitor_id TEXT,
      visitor_session_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_owner_in_control INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'visible',
      reveal_at INTEGER,
      metadata TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
  ];
  // 兼容旧库：加 status / reveal_at 列（如不存在）
  const migrations = [
    `ALTER TABLE messages ADD COLUMN status TEXT NOT NULL DEFAULT 'visible'`,
    `ALTER TABLE messages ADD COLUMN reveal_at INTEGER`,
  ];
  for (const sql of statements) {
    try {
      await client.execute(sql);
    } catch (e) {
      console.error('ensureTables error:', e);
    }
  }
  for (const sql of migrations) {
    try {
      await client.execute(sql);
    } catch (e) {
      // 列已存在 — 静默忽略
    }
  }
}

ensureTables();

export const db = drizzle(client, { schema });
export { schema };

