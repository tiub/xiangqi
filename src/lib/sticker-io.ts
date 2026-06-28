/**
 * 表情包文件 I/O 共享助手 — 供 /api/sticker（单条增删改）和 /api/sticker/import（压缩包导入）复用。
 *
 * 职责：
 * - 把图片 Buffer 落到 public/stickers/<uuid>.<ext>，返回可访问的 /stickers/<file>
 * - 从 http(s) 网址下载图片到本地（含 SSRF 防护、大小/格式校验）
 * - 删除本地图片文件（外链图片不动）
 */
import { writeFile, mkdir, unlink } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { lookup as dnsLookup } from 'dns/promises';
import { isIP } from 'net';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB
export const ALLOWED_IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp']);

const STICKER_DIR = path.join(process.cwd(), 'public', 'stickers');

/** 从 MIME 推断扩展名（不命中返回 null） */
function extFromMime(mime: string): string | null {
  const m = mime.toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg';
  if (m.includes('gif')) return 'gif';
  if (m.includes('webp')) return 'webp';
  return null;
}

/** 取文件名后缀（小写，不含点） */
export function extFromFilename(name: string): string {
  return name.split('.').pop()?.toLowerCase() ?? '';
}

/** 归一化扩展名：jpeg→jpg，不在白名单返回 null */
export function normalizeExt(ext: string): string | null {
  if (!ext) return null;
  const e = ext.toLowerCase();
  if (e === 'jpeg') return 'jpg';
  return ALLOWED_IMAGE_EXT.has(e) ? e : null;
}

async function ensureStickerDir() {
  if (!existsSync(STICKER_DIR)) await mkdir(STICKER_DIR, { recursive: true });
}

/** 把图片 Buffer 存到本地，返回 /stickers/<file> */
export async function saveImageBuffer(buf: Buffer, ext: string): Promise<string> {
  const e = normalizeExt(ext);
  if (!e) throw new Error('仅支持 png/jpg/gif/webp');
  await ensureStickerDir();
  const fileName = `${crypto.randomUUID()}.${e}`;
  await writeFile(path.join(STICKER_DIR, fileName), buf);
  return `/stickers/${fileName}`;
}

/** 删除本地图片文件（仅 /stickers/ 路径，外链不动；失败忽略） */
export async function deleteStickerFile(src: string) {
  if (src.startsWith('/stickers/')) {
    try { await unlink(path.join(process.cwd(), 'public', src)); } catch { /* 忽略 */ }
  }
}

// ===== SSRF 防护 =====

function isPrivateIp(ip: string): boolean {
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::' || ip === '0.0.0.0') return true;
  if (/^0\./.test(ip)) return true;
  if (/^10\./.test(ip)) return true;
  if (/^192\.168\./.test(ip)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (/^169\.254\./.test(ip)) return true;
  if (/^fe80/i.test(ip)) return true;        // IPv6 link-local
  if (/^f[cd]/i.test(ip)) return true;       // IPv6 ULA (fc00::/7)
  return false;
}

async function assertSafeHost(hostname: string): Promise<void> {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) {
    throw new Error('不允许访问本地地址');
  }
  // IP 字面量直接判；域名走 DNS 解析后判所有返回地址
  const addrs = isIP(host)
    ? [host]
    : (await dnsLookup(host, { all: true })).map(r => r.address);
  if (addrs.length === 0) throw new Error('域名无法解析');
  for (const a of addrs) {
    if (isPrivateIp(a)) throw new Error('不允许访问内网地址');
  }
}

/**
 * 从 http(s) 网址下载图片到本地。
 * - 协议白名单 + SSRF 防护（拒绝 localhost/内网/链路本地）
 * - content-type / 路径后缀推断扩展名，必须命中白名单
 * - 大小 ≤ MAX_IMAGE_BYTES
 * 失败抛错，由调用方转成 4xx。
 */
export async function downloadImageFromUrl(url: string): Promise<string> {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error('网址格式不合法'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('仅支持 http/https 网址');
  }
  await assertSafeHost(parsed.hostname);

  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}`);

  const ct = res.headers.get('content-type') || '';
  const ext = extFromMime(ct) ?? normalizeExt(extFromFilename(parsed.pathname));
  if (!ext) throw new Error('无法识别图片格式（仅 png/jpg/gif/webp）');

  const len = Number(res.headers.get('content-length') || 0);
  if (len && len > MAX_IMAGE_BYTES) throw new Error('图片超过 2MB 限制');

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) throw new Error('下载内容为空');
  if (buf.length > MAX_IMAGE_BYTES) throw new Error('图片超过 2MB 限制');

  return saveImageBuffer(buf, ext);
}
