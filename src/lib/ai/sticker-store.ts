/**
 * 表情包存储查询 — 供 avatar 回复路由（注入系统提示词 + 解析 <sticker> 渲染）和
 * /api/sticker（主人管理 + 访客拉取）共用。
 *
 * 数据来源：
 * - stickers 表 owner_user_id IS NULL → 系统预设（全局共享）
 * - stickers 表 owner_user_id = X     → 该主人自上传的私域表情
 *
 * 访客页和 AI 回复时按 ownerId 拿"预设 + 该主人自己的"全集；主人管理页只看自己的。
 */
import { db } from '@/lib/db';
import { stickers } from '@/lib/db/schema';
import { eq, or, isNull, asc } from 'drizzle-orm';
import type { Sticker } from '@/types';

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
