import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir, unlink } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { stickers } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { listStickersForOwner } from '@/lib/ai/sticker-store';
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
//   - content-type: multipart/form-data（上传图片）或 application/json（emoji 直接添加）
//   - 字段：
//     * kind  : 'emoji' | 'image'（json 模式必填；multipart 默认 'image'）
//     * src   : emoji 字符或图片 URL（json 模式必填）
//     * label : 短标签（必填，1-12 字）
//     * description: 场景化描述（必填，3-100 字）
//     * tags  : string[]（json）或逗号分隔字符串（multipart）
//   - 图片上传：保存到 public/stickers/<uuid>.<ext>，src 字段返回 /stickers/<file>
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp']);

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
      const nameExt = file.name.split('.').pop()?.toLowerCase() ?? '';
      const ext = ALLOWED_IMAGE_EXT.has(nameExt)
        ? nameExt
        : (file.type.split('/')[1] ?? 'png').toLowerCase();
      if (!ALLOWED_IMAGE_EXT.has(ext)) {
        return NextResponse.json({ error: '仅支持 png/jpg/gif/webp' }, { status: 400 });
      }

      const fileName = `${crypto.randomUUID()}.${ext}`;
      const dir = path.join(process.cwd(), 'public', 'stickers');
      if (!existsSync(dir)) await mkdir(dir, { recursive: true });
      const filePath = path.join(dir, fileName);
      const bytes = await file.arrayBuffer();
      await writeFile(filePath, Buffer.from(bytes));
      src = `/stickers/${fileName}`;
    } else {
      const body = await request.json();
      kind = body.kind === 'image' ? 'image' : 'emoji';
      src = String(body.src ?? '').trim();
      label = String(body.label ?? '').trim();
      description = String(body.description ?? '').trim();
      tags = Array.isArray(body.tags) ? body.tags.filter((t: unknown) => typeof t === 'string') : [];
    }
  } catch (e) {
    return NextResponse.json({ error: `参数解析失败：${(e as Error).message}` }, { status: 400 });
  }

  // 字段校验
  if (!src) return NextResponse.json({ error: '缺少 src（emoji 字符或图片）' }, { status: 400 });
  if (kind === 'emoji' && src.length > 16) {
    return NextResponse.json({ error: 'emoji 字符过长（≤16 字符）' }, { status: 400 });
  }
  if (!label) return NextResponse.json({ error: '缺少标签' }, { status: 400 });
  if (label.length > 12) return NextResponse.json({ error: '标签过长（≤12 字）' }, { status: 400 });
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

  // 删除磁盘文件（仅本地 /stickers/ 路径，外链图片不删）
  if (row.kind === 'image' && row.src.startsWith('/stickers/')) {
    const filePath = path.join(process.cwd(), 'public', row.src);
    try { await unlink(filePath); } catch { /* 文件可能已被删，忽略 */ }
  }

  return NextResponse.json({ ok: true });
}
