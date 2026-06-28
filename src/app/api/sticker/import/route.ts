import { NextRequest, NextResponse } from 'next/server';
import JSZip from 'jszip';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { stickers } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import {
  MAX_IMAGE_BYTES,
  saveImageBuffer,
  extFromFilename,
  normalizeExt,
} from '@/lib/sticker-io';
import type { Sticker, StickerPackManifest } from '@/types';

// ===== POST /api/sticker/import =====
//   - 主人登录
//   - multipart/form-data: file = 一个 zip（内含 manifest.json + images/*.png|gif|...）
//   - 解析 manifest，逐条入库（emoji 直接入库；image 读 zip 内文件存本地再入库）
//   - 单条失败不中断整批，最终返回 { imported, stickers, errors }
//
// manifest.json 结构见 types.ts StickerPackManifest：
//   { version, exportedAt?, stickers: [{ kind, file?, src?, label, description, tags }] }

const MAX_ZIP_BYTES = 50 * 1024 * 1024; // 50MB
const MAX_ENTRIES = 200;

export async function POST(request: NextRequest) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('multipart/form-data')) {
    return NextResponse.json({ error: '请用 multipart 上传压缩包' }, { status: 400 });
  }

  const fd = await request.formData();
  const file = fd.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: '缺少压缩包文件' }, { status: 400 });
  if (file.size > MAX_ZIP_BYTES) return NextResponse.json({ error: '压缩包超过 50MB 限制' }, { status: 400 });

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ error: '无法解析压缩包（不是有效 zip）' }, { status: 400 });
  }

  // manifest.json 可能在根目录或子目录下
  const manifestHits = zip.file(/^(?:[^/]+\/)*manifest\.json$/i);
  if (manifestHits.length === 0) {
    return NextResponse.json({ error: '压缩包内未找到 manifest.json' }, { status: 400 });
  }
  let manifest: StickerPackManifest;
  try {
    manifest = JSON.parse(await manifestHits[0].async('string'));
  } catch {
    return NextResponse.json({ error: 'manifest.json 解析失败' }, { status: 400 });
  }
  if (!manifest || !Array.isArray(manifest.stickers) || manifest.stickers.length === 0) {
    return NextResponse.json({ error: 'manifest.json 中没有表情条目' }, { status: 400 });
  }
  if (manifest.stickers.length > MAX_ENTRIES) {
    return NextResponse.json({ error: `条目过多（≤${MAX_ENTRIES}）` }, { status: 400 });
  }

  // 接下来要导入的主人当前最大 sortOrder，逐条 +1
  const existing = await db.select({ sortOrder: stickers.sortOrder })
    .from(stickers)
    .where(eq(stickers.ownerUserId, session.id))
    .orderBy(desc(stickers.sortOrder))
    .limit(1);
  let sort = existing.length > 0 ? existing[0].sortOrder + 1 : 1;

  const created: Sticker[] = [];
  const errors: string[] = [];

  for (let i = 0; i < manifest.stickers.length; i++) {
    const entry = manifest.stickers[i];
    const ctx = `第 ${i + 1} 条「${String(entry?.label ?? '未命名')}」`;
    try {
      const label = String(entry?.label ?? '').trim();
      const description = String(entry?.description ?? '').trim();
      const tags = Array.isArray(entry?.tags)
        ? entry.tags.filter((t: unknown) => typeof t === 'string').map((t: string) => t.trim()).filter(Boolean)
        : [];

      if (!label) { errors.push(`${ctx}：缺名称，已跳过`); continue; }
      if (label.length > 12) { errors.push(`${ctx}：名称过长，已跳过`); continue; }
      if (description.length < 3) { errors.push(`${ctx}：描述不足 3 字，已跳过`); continue; }
      if (description.length > 100) { errors.push(`${ctx}：描述过长，已跳过`); continue; }
      if (tags.length === 0) { errors.push(`${ctx}：缺标签，已跳过`); continue; }

      let kind: 'emoji' | 'image';
      let src: string;

      if (entry.kind === 'emoji') {
        kind = 'emoji';
        src = String(entry.src ?? '').trim();
        if (!src) { errors.push(`${ctx}：缺 emoji 字符，已跳过`); continue; }
        if (src.length > 16) { errors.push(`${ctx}：emoji 字符过长，已跳过`); continue; }
      } else if (entry.kind === 'image') {
        kind = 'image';
        const filePath = String(entry.file ?? '').trim();
        if (!filePath) { errors.push(`${ctx}：缺图片路径，已跳过`); continue; }
        // zip 内路径可能带前导 ./ 或 /
        const imgEntry = zip.file(filePath)
          ?? zip.file(filePath.replace(/^\.?\//, ''));
        if (!imgEntry) { errors.push(`${ctx}：找不到图片 ${filePath}，已跳过`); continue; }
        const buf = Buffer.from(await imgEntry.async('arraybuffer'));
        if (buf.length === 0) { errors.push(`${ctx}：图片为空，已跳过`); continue; }
        if (buf.length > MAX_IMAGE_BYTES) { errors.push(`${ctx}：图片超过 2MB，已跳过`); continue; }
        const ext = normalizeExt(extFromFilename(filePath));
        if (!ext) { errors.push(`${ctx}：图片格式不支持，已跳过`); continue; }
        src = await saveImageBuffer(buf, ext);
      } else {
        errors.push(`${ctx}：未知 kind，已跳过`);
        continue;
      }

      const id = crypto.randomUUID();
      const sortOrder = sort++;
      await db.insert(stickers).values({
        id,
        ownerUserId: session.id,
        label,
        description,
        tags,
        kind,
        src,
        sortOrder,
      });
      created.push({
        id,
        ownerUserId: session.id,
        label,
        description,
        tags,
        kind,
        src,
        sortOrder,
        createdAt: new Date(),
      });
    } catch (e) {
      errors.push(`${ctx}：导入失败 — ${(e as Error).message}`);
    }
  }

  if (created.length === 0) {
    return NextResponse.json({ error: '没有成功导入任何表情', errors }, { status: 400 });
  }
  return NextResponse.json({ imported: created.length, stickers: created, errors });
}
