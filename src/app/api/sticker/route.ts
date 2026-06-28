import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { stickers } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { listStickersForOwner } from '@/lib/ai/sticker-store';
import {
  MAX_IMAGE_BYTES,
  saveImageBuffer,
  deleteStickerFile,
  downloadImageFromUrl,
  extFromFilename,
  normalizeExt,
} from '@/lib/sticker-io';
import type { Sticker } from '@/types';

// ===== GET /api/sticker =====
//   ?mine=1          → 当前登录主人的全集（预设 + 自己的）— 主人管理页用
//   ?ownerId=xxx     → 该主人的全集（预设 + 该主人私域）— 访客/聊天侧 picker 用
//   ?preset=1 / 无参 → 只看系统预设 — 未登录兜底
//
// 安全说明：
// - ownerId 模式不要求登录 — 访客需要拿到主人预设+私域全集才能渲染 picker
// - 私域只能由 owner_user_id 匹配的主人自己删（DELETE 严格校验）
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mine = searchParams.get('mine') === '1';
  const ownerId = searchParams.get('ownerId');
  const presetOnly = searchParams.get('preset') === '1' || (!mine && !ownerId);

  let targetOwnerId: string | null = null;
  if (mine) {
    const session = await getOwnerSession();
    if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });
    targetOwnerId = session.id;
  } else if (ownerId) {
    targetOwnerId = ownerId;
  } else if (presetOnly) {
    targetOwnerId = null;
  }

  const list = await listStickersForOwner(targetOwnerId);
  return NextResponse.json({ stickers: list });
}

// ===== POST /api/sticker =====
//   - 主人登录
//   - content-type:
//     * multipart/form-data  → 上传图片文件（kind 固定 image）
//     * application/json     → emoji 字符（kind=emoji + src）或 网址下载（kind=image + url）
//   - 字段：
//     * kind  : 'emoji' | 'image'（json 模式必填；multipart 默认 'image'）
//     * src   : emoji 字符（kind=emoji 时必填）
//     * url   : 图片网址（kind=image 时必填，服务端下载到本地）
//     * label : 名称（必填，1-12 字）
//     * description: 场景化描述（必填，3-100 字）
//     * tags  : string[]（json）或逗号分隔字符串（multipart）
export async function POST(request: NextRequest) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const contentType = request.headers.get('content-type') || '';
  let kind: 'emoji' | 'image';
  let src: string;
  let label: string;
  let description: string;
  let tags: string[];

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      label = String(formData.get('label') ?? '').trim();
      description = String(formData.get('description') ?? '').trim();
      const tagsRaw = String(formData.get('tags') ?? '').trim();
      tags = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);

      if (!(file instanceof File)) return NextResponse.json({ error: '缺少图片文件' }, { status: 400 });
      if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: '图片超过 2MB 限制' }, { status: 400 });
      kind = 'image';

      // 扩展名优先取文件名后缀，回退到 MIME 推断
      const ext = normalizeExt(extFromFilename(file.name))
        ?? normalizeExt(file.type.split('/')[1] ?? '');
      if (!ext) return NextResponse.json({ error: '仅支持 png/jpg/gif/webp' }, { status: 400 });

      const buf = Buffer.from(await file.arrayBuffer());
      src = await saveImageBuffer(buf, ext);
    } else {
      const body = await request.json();
      label = String(body.label ?? '').trim();
      description = String(body.description ?? '').trim();
      tags = Array.isArray(body.tags) ? body.tags.filter((t: unknown) => typeof t === 'string') : [];

      if (body.kind === 'image') {
        // 网址下载模式：服务端 fetch → 校验 → 存本地
        kind = 'image';
        const url = String(body.url ?? '').trim();
        if (!url) return NextResponse.json({ error: '缺少 url' }, { status: 400 });
        src = await downloadImageFromUrl(url); // 失败抛错 → 进 catch
      } else {
        kind = 'emoji';
        src = String(body.src ?? '').trim();
      }
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || '参数解析失败' }, { status: 400 });
  }

  // 字段校验
  if (!src) return NextResponse.json({ error: '缺少 src（emoji 字符或图片）' }, { status: 400 });
  if (kind === 'emoji' && src.length > 16) {
    return NextResponse.json({ error: 'emoji 字符过长（≤16 字符）' }, { status: 400 });
  }
  if (!label) return NextResponse.json({ error: '缺少名称' }, { status: 400 });
  if (label.length > 12) return NextResponse.json({ error: '名称过长（≤12 字）' }, { status: 400 });
  if (!description) return NextResponse.json({ error: '缺少描述' }, { status: 400 });
  if (description.length > 100) return NextResponse.json({ error: '描述过长（≤100 字）' }, { status: 400 });
  if (tags.length === 0) return NextResponse.json({ error: '至少填一个标签（用于 AI 搜索）' }, { status: 400 });

  // sortOrder = 当前主人最大值 + 1（无则从 1 起）
  const existing = await db.select({ sortOrder: stickers.sortOrder })
    .from(stickers)
    .where(eq(stickers.ownerUserId, session.id))
    .orderBy(desc(stickers.sortOrder))
    .limit(1);
  const nextSort = existing.length > 0 ? existing[0].sortOrder + 1 : 1;

  const id = crypto.randomUUID();
  const createdAt = new Date();
  await db.insert(stickers).values({
    id,
    ownerUserId: session.id,
    label,
    description,
    tags,
    kind,
    src,
    sortOrder: nextSort,
  });

  const created: Sticker = {
    id,
    ownerUserId: session.id,
    label,
    description,
    tags,
    kind,
    src,
    sortOrder: nextSort,
    createdAt,
  };
  return NextResponse.json({ sticker: created });
}

// ===== PUT /api/sticker?id=xxx =====
//   - 主人登录
//   - 只能改 owner_user_id = session.id 的（预设不可改）
//   - content-type:
//     * multipart/form-data → 可换图片（file）+ 改 label/description/tags
//     * application/json    → 改 label/description/tags；emoji 还可改 src（字符）
export async function PUT(request: NextRequest) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: '缺少 id' }, { status: 400 });

  const rows = await db.select().from(stickers).where(eq(stickers.id, id)).limit(1);
  if (rows.length === 0) return NextResponse.json({ error: '表情不存在' }, { status: 404 });
  const row = rows[0];
  if (row.ownerUserId !== session.id) {
    return NextResponse.json({ error: '系统预设不可修改' }, { status: 403 });
  }

  const contentType = request.headers.get('content-type') || '';
  let label: string | undefined;
  let description: string | undefined;
  let tags: string[] | undefined;
  let newSrc: string | undefined;

  try {
    if (contentType.includes('multipart/form-data')) {
      const fd = await request.formData();
      label = String(fd.get('label') ?? '').trim() || undefined;
      description = String(fd.get('description') ?? '').trim() || undefined;
      const tagsRaw = String(fd.get('tags') ?? '').trim();
      tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : undefined;
      const file = fd.get('file');
      if (file instanceof File) {
        if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: '图片超过 2MB 限制' }, { status: 400 });
        const ext = normalizeExt(extFromFilename(file.name))
          ?? normalizeExt(file.type.split('/')[1] ?? '');
        if (!ext) return NextResponse.json({ error: '仅支持 png/jpg/gif/webp' }, { status: 400 });
        const buf = Buffer.from(await file.arrayBuffer());
        newSrc = await saveImageBuffer(buf, ext);
      }
    } else {
      const body = await request.json();
      label = typeof body.label === 'string' ? body.label.trim() : undefined;
      description = typeof body.description === 'string' ? body.description.trim() : undefined;
      tags = Array.isArray(body.tags) ? body.tags.filter((t: unknown) => typeof t === 'string') : undefined;
      // emoji 允许改字符
      if (typeof body.src === 'string' && row.kind === 'emoji') {
        newSrc = body.src.trim();
      }
    }
  } catch (e) {
    return NextResponse.json({ error: `参数解析失败：${(e as Error).message}` }, { status: 400 });
  }

  const update: Partial<typeof stickers.$inferInsert> = {};
  if (label) update.label = label.slice(0, 12);
  if (description) update.description = description.slice(0, 100);
  if (tags && tags.length > 0) update.tags = tags;
  if (newSrc !== undefined) {
    if (row.kind === 'emoji' && newSrc.length > 16) {
      return NextResponse.json({ error: 'emoji 字符过长（≤16 字符）' }, { status: 400 });
    }
    update.src = newSrc;
    // image 换图：删旧本地文件
    if (row.kind === 'image') {
      await deleteStickerFile(row.src);
    }
  }
  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: '没有要更新的字段' }, { status: 400 });
  }

  await db.update(stickers).set(update).where(eq(stickers.id, id));

  const updated: Sticker = {
    id: row.id,
    ownerUserId: row.ownerUserId,
    label: (update.label as string) ?? row.label,
    description: (update.description as string) ?? row.description,
    tags: (update.tags as string[]) ?? row.tags,
    kind: row.kind as 'emoji' | 'image',
    src: (update.src as string) ?? row.src,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
  };
  return NextResponse.json({ sticker: updated });
}

// ===== DELETE /api/sticker?id=xxx =====
//   - 主人登录
//   - 只能删 owner_user_id = session.id 的（预设不可删）
//   - 若是 image 且 src 指向 /stickers/，连带删磁盘文件
export async function DELETE(request: NextRequest) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: '缺少 id' }, { status: 400 });

  const rows = await db.select().from(stickers).where(eq(stickers.id, id)).limit(1);
  if (rows.length === 0) return NextResponse.json({ error: '表情不存在' }, { status: 404 });
  const row = rows[0];
  if (row.ownerUserId !== session.id) {
    return NextResponse.json({ error: '无权删除系统预设表情' }, { status: 403 });
  }

  await db.delete(stickers).where(eq(stickers.id, id));
  await deleteStickerFile(row.src);

  return NextResponse.json({ ok: true });
}
