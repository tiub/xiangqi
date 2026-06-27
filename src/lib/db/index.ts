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
      // 列已存在 — 静默忽略
    } catch (e) {
      // 列已存在 — 静默忽略
    }
  }

  // ===== 一次性数据回填 =====
  // 问题历史：
  // 1. 最初 schema 用 CURRENT_TIMESTAMP → 存了 TEXT 字符串 "YYYY-MM-DD HH:MM:SS"
  // 2. 后来改为 unixepoch() → 新数据存 INTEGER Unix 秒
  // 3. SQLite 是弱类型，同一列混存 TEXT 和 INTEGER
  // 4. ORDER BY created_at 时 INTEGER < TEXT → 新消息排到旧消息前面
  //    → 前端滚到底部只看到旧消息 → "新消息消失"
  //
  // 修复策略（幂等，跑过一次后 WHERE 条件不再匹配）：
  // - TEXT 格式：strftime('%s', ...) 转为 INTEGER Unix 秒
  // - 0 值（旧回填遗留）：unixepoch() 填当前时间
  const dataBackfills = [
    `UPDATE messages SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE conversations SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE conversations SET updated_at = strftime('%s', updated_at) WHERE typeof(updated_at) = 'text'`,
    `UPDATE users SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE users SET updated_at = strftime('%s', updated_at) WHERE typeof(updated_at) = 'text'`,
    `UPDATE profiles SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE profiles SET updated_at = strftime('%s', updated_at) WHERE typeof(updated_at) = 'text'`,
    `UPDATE messages SET created_at = unixepoch() WHERE created_at = 0`,
    `UPDATE conversations SET created_at = unixepoch(), updated_at = unixepoch() WHERE created_at = 0 OR updated_at = 0`,
    `UPDATE users SET created_at = unixepoch(), updated_at = unixepoch() WHERE created_at = 0 OR updated_at = 0`,
    `UPDATE profiles SET created_at = unixepoch(), updated_at = unixepoch() WHERE created_at = 0 OR updated_at = 0`,
  ];
  for (const sql of dataBackfills) {
    try {
      await client.execute(sql);
    } catch (e) {
      console.error('Data backfill error:', e);
    }
  }
}

ensureTables();

export const db = drizzle(client, { schema });
export { schema };

