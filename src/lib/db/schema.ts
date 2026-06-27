import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// 用户表
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  themeId: text('theme_id').notNull().default('morning-light'),
  customThemeConfig: text('custom_theme_config'),
  // 用 unixepoch()（Unix 秒）而不要 CURRENT_TIMESTAMP（TEXT 字符串）：
  // INTEGER + mode:'timestamp' 列存字符串会被 SQLite 类型亲和性吃掉，前端
  // new Date(value*1000) 解到 0（= 1970-01-01 08:00 UTC+8），所有时间显示炸。
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
});

// 画像表
export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  data: text('data', { mode: 'json' }).notNull().default({}),
  evolutionLog: text('evolution_log', { mode: 'json' }).notNull().default([]),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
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
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
});

// 消息表
// status: 'visible' 立即对访客可见 (默认)
//         'pending' 主人后台可预览、倒计时到期后转 visible
//         'cancelled' 主人取消 — 访客看不到，主人可重发
//         'cancelled_user' 用户消息被主人取消 (为未来预留，目前不会走这个状态)
// revealAt: pending → visible 的预期时间 (毫秒 unix timestamp，null = 不限)
// metadata.kind === 'sticker' 时表示这条消息是表情包气泡：
//   content 存可读文本（如 "[表情：得意]"）作回退，metadata.stickerId/src/alt 是真相源
export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  role: text('role').notNull(), // 'user' | 'assistant' | 'system' | 'avatar' | 'owner_override'
  content: text('content').notNull(),
  status: text('status').notNull().default('visible'),
  revealAt: integer('reveal_at', { mode: 'timestamp_ms' }),
  metadata: text('metadata', { mode: 'json' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
});

// 表情包表
// ownerUserId = NULL 表示系统预设（全局共享，所有主人可用）
// ownerUserId = <具体 ID> 表示该主人自上传的私域表情包
// kind: 'emoji' → src 存单个 emoji 字符（渲染为大字号字符，无需图片文件）
//       'image' → src 存相对路径（如 /stickers/<ownerId>/<id>.png）
// tags: TEXT(JSON) 数组，用于 AI tool 模糊匹配
export const stickers = sqliteTable('stickers', {
  id: text('id').primaryKey(),
  ownerUserId: text('owner_user_id').references(() => users.id, { onDelete: 'cascade' }), // null = 系统预设
  label: text('label').notNull(), // 短标签，如 "得意"
  description: text('description').notNull(), // 场景化描述，如 "嘴角上扬，眼神带点小骄傲"
  tags: text('tags', { mode: 'json' }).notNull().default([]), // string[]
  kind: text('kind').notNull(), // 'emoji' | 'image'
  src: text('src').notNull(), // emoji 字符 或 图片 URL
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`unixepoch()`),
});

// 导出类型
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Profile = typeof profiles.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Sticker = typeof stickers.$inferSelect;
export type NewSticker = typeof stickers.$inferInsert;
