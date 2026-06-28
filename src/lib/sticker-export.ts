/**
 * 表情包压缩包导出（客户端）— 多选后用 jszip 在浏览器里打包并触发下载。
 * zip 结构 = manifest.json + images/<file>，与 /api/sticker/import 的导入格式互逆。
 *
 * - emoji：直接写进 manifest（src=字符），不带图片文件
 * - image：fetch 本地 /stickers/x 为 blob 放进 images/，manifest 引用路径
 *   外链图片若跨域 fetch 失败则跳过并计入 skipped
 */
import JSZip from 'jszip';
import type { Sticker, StickerPackManifest } from '@/types';

/** 简单唯一文件名（不依赖 crypto.randomUUID，兼容非安全上下文） */
function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export interface ExportResult {
  ok: number;
  skipped: { label: string; reason: string }[];
}

export async function exportStickersZip(selected: Sticker[]): Promise<ExportResult> {
  const zip = new JSZip();
  const manifest: StickerPackManifest = {
    version: 1,
    exportedAt: new Date().toISOString(),
    stickers: [],
  };
  const imgFolder = zip.folder('images')!;
  const skipped: { label: string; reason: string }[] = [];

  for (const s of selected) {
    if (s.kind === 'emoji') {
      manifest.stickers.push({
        kind: 'emoji',
        src: s.src,
        label: s.label,
        description: s.description,
        tags: s.tags,
      });
      continue;
    }
    try {
      const resp = await fetch(s.src);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const ext = (s.src.split('.').pop() || 'png').toLowerCase();
      const fname = `${uid()}.${ext}`;
      imgFolder.file(fname, blob);
      manifest.stickers.push({
        kind: 'image',
        file: `images/${fname}`,
        label: s.label,
        description: s.description,
        tags: s.tags,
      });
    } catch (e) {
      skipped.push({ label: s.label, reason: (e as Error).message });
    }
  }

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stickers-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  return { ok: manifest.stickers.length, skipped };
}
