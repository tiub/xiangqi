import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// 用户表
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  themeId: text('theme_id').notNull().default('morning-light'),
  customThemeConfig: text('custom_theme_config'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 画像表
export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  data: text('data', { mode: 'json' }).notNull().default({}),
  evolutionLog: text('evolution_log', { mode: 'json' }).notNull().default([]),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 对话表
export const conversations = sqliteTable('conversations', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'self_talk' | 'avatar_chat'
  visitorId: text('visitor_id'),
  visitorSessionId: text('visitor_session_id'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  isOwnerInControl: integer('is_owner_in_control', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 消息表
// status: 'visible' 立即对访客可见 (默认)
//         'pending' 主人后台可预览、倒计时到期后转 visible
//         'cancelled' 主人取消 — 访客看不到，主人可重发
//         'cancelled_user' 用户消息被主人取消 (为未来预留，目前不会走这个状态)
// revealAt: pending → visible 的预期时间 (毫秒 unix timestamp，null = 不限)
export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  role: text('role').notNull(), // 'user' | 'assistant' | 'system' | 'avatar' | 'owner_override'
  content: text('content').notNull(),
  status: text('status').notNull().default('visible'),
  revealAt: integer('reveal_at', { mode: 'timestamp_ms' }),
  metadata: text('metadata', { mode: 'json' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 导出类型
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Profile = typeof profiles.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
