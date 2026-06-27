/**
 * 表情包存储查询 — 供 AI tool 调用与渲染层共用
 *
 * 数据来源：
 * - stickers 表 owner_user_id IS NULL → 系统预设（全局共享）
 * - stickers 表 owner_user_id = X     → 该主人自上传的私域表情
 *
 * 访客页和 AI 调用时按 ownerId 拿"预设 + 该主人自己的"全集；主人管理页只看自己的。
 */
import { db } from '@/lib/db';
import { stickers } from '@/lib/db/schema';
import { eq, or, isNull, asc } from 'drizzle-orm';
import type { Sticker } from '@/types';

export interface StickerSearchHit {
  id: string;
  label: string;
  description: string;
  tags: string[];
  kind: 'emoji' | 'image';
  src: string;
  /** 0-1 的语义相关度，越高越相关 */
  score: number;
}

/**
 * 取一个主人能用的全部表情（预设 + 自己的）。按 sortOrder 升序。
 */
export async function listStickersForOwner(ownerUserId: string | null): Promise<Sticker[]> {
  // null ownerId（极少见，未登录场景）只看预设
  const where = ownerUserId
    ? or(isNull(stickers.ownerUserId), eq(stickers.ownerUserId, ownerUserId))
    : isNull(stickers.ownerUserId);

  const rows = await db.select()
    .from(stickers)
    .where(where)
    .orderBy(asc(stickers.sortOrder), asc(stickers.createdAt));

  return rows.map(r => ({
    id: r.id,
    ownerUserId: r.ownerUserId,
    label: r.label,
    description: r.description,
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    kind: r.kind as 'emoji' | 'image',
    src: r.src,
    sortOrder: r.sortOrder,
    createdAt: r.createdAt,
  }));
}

/**
 * 按 id 查单个表情（用于把 <sticker id="..."/> 解析为可渲染的资源）
 */
export async function getStickerById(id: string, ownerUserId?: string | null): Promise<Sticker | null> {
  const rows = await db.select()
    .from(stickers)
    .where(eq(stickers.id, id))
    .limit(1);
  if (rows.length === 0) return null;
  const r = rows[0];
  // 权限：预设（owner_user_id IS NULL）谁都能用；私域只能主人自己用
  if (r.ownerUserId !== null && ownerUserId !== undefined && r.ownerUserId !== ownerUserId) {
    return null;
  }
  return {
    id: r.id,
    ownerUserId: r.ownerUserId,
    label: r.label,
    description: r.description,
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    kind: r.kind as 'emoji' | 'image',
    src: r.src,
    sortOrder: r.sortOrder,
    createdAt: r.createdAt,
  };
}

/**
 * AI tool 入口 — 按 query 在 owner 全部可用表情包里做模糊匹配
 *
 * 匹配策略（无向量检索时的轻量方案）：
 * - 拆 query 为关键词（中文按字 / 英文按空格分词）
 * - 在 label / description / tags 三个字段做子串匹配
 * - 命中字段权重：label=3, tags=2, description=1
 * - 多关键词命中累加
 *
 * 返回 top 8 个候选 — 不返回太多避免 LLM 选择困难
 */
export async function searchStickers(query: string, ownerUserId: string | null): Promise<StickerSearchHit[]> {
  const all = await listStickersForOwner(ownerUserId);
  if (all.length === 0) return [];

  const q = query.trim().toLowerCase();
  if (!q) {
    // 空 query — 返回前 8 个让 LLM 看看有什么
    return all.slice(0, 8).map(s => ({ ...stripMeta(s), score: 0 }));
  }

  // 简单分词：英文按空格，中文按字符
  const tokens: string[] = [];
  const words = q.split(/\s+/);
  for (const w of words) {
    if (/^[a-z0-9]+$/i.test(w)) {
      if (w) tokens.push(w.toLowerCase());
    } else {
      // 中文/混合 — 按字符
      for (const ch of w) {
        if (ch.trim()) tokens.push(ch.toLowerCase());
      }
    }
  }
  // 同时把整段 query 作为一个 token（短查询更准）
  if (q && !tokens.includes(q)) tokens.push(q);

  const scored = all.map(s => {
    const label = s.label.toLowerCase();
    const desc = s.description.toLowerCase();
    const tags = s.tags.map(t => t.toLowerCase());
    let score = 0;
    for (const tok of tokens) {
      if (label.includes(tok)) score += 3;
      if (tags.some(t => t.includes(tok))) score += 2;
      if (desc.includes(tok)) score += 1;
    }
    return { ...stripMeta(s), score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

function stripMeta(s: Sticker): Omit<StickerSearchHit, 'score'> {
  return {
    id: s.id,
    label: s.label,
    description: s.description,
    tags: s.tags,
    kind: s.kind,
    src: s.src,
  };
}
