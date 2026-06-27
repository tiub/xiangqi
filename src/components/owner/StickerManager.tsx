'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, X, Loader2, Image as ImageIcon, Smile } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { Sticker, StickerKind } from '@/types';

// StickerPicker 在 chat 里把列表缓存进 LocalStorage 以加速首屏。
// 这里增删后顺手清掉，避免回到 chat 时短暂显示旧数据（picker 自身会重拉刷新）。
const PICKER_CACHE_PREFIX = 'xiangqi_sticker_cache_';

function clearPickerCache(ownerId: string) {
  try { localStorage.removeItem(PICKER_CACHE_PREFIX + ownerId); } catch {}
}

interface StickerCardProps {
  sticker: Sticker;
  readonly?: boolean;
  onDelete?: (id: string) => void;
}

function StickerCard({ sticker, readonly, onDelete }: StickerCardProps) {
  const { theme } = useTheme();
  const isEmoji = sticker.kind === 'emoji';
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2, ease: theme.motion.easing.entrance }}
      className="group relative flex flex-col items-center"
      style={{
        padding: '12px 8px 10px',
        borderRadius: '12px',
        backgroundColor: theme.tokens.surfaceOverlay,
        border: `1px solid ${theme.tokens.borderSubtle}`,
      }}
    >
      <div
        className="flex items-center justify-center"
        style={{ width: '56px', height: '56px' }}
      >
        {isEmoji ? (
          <span
            style={{
              fontSize: '40px',
              lineHeight: 1,
              fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif',
            }}
          >
            {sticker.src}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={sticker.src}
            alt={sticker.label}
            style={{ maxWidth: '56px', maxHeight: '56px', borderRadius: '6px' }}
            draggable={false}
          />
        )}
      </div>
      <div
        className="mt-2 text-center text-[12px] font-medium"
        style={{ color: theme.tokens.text, letterSpacing: '0.02em' }}
      >
        {sticker.label}
      </div>
      <div
        className="mt-0.5 text-center text-[10px]"
        style={{ color: theme.tokens.textMuted, opacity: 0.7, lineHeight: 1.3 }}
      >
        {(sticker.tags || []).slice(0, 3).join(' · ')}
      </div>

      {!readonly && onDelete && (
        <button
          onClick={() => onDelete(sticker.id)}
          aria-label="删除"
          className="absolute flex items-center justify-center opacity-0 transition-opacity"
          style={{
            top: '4px',
            right: '4px',
            width: '22px',
            height: '22px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: theme.tokens.danger,
            color: '#fff',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
          onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}
        >
          <Trash2 size={11} />
        </button>
      )}
    </motion.div>
  );
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <div
      className="flex items-center justify-center py-12 text-[13px]"
      style={{ color: theme.tokens.textMuted, opacity: 0.7 }}
    >
      {children}
    </div>
  );
}

function SectionLabel({ title, count }: { title: string; count: number }) {
  const { theme } = useTheme();
  return (
    <div className="mb-3 flex items-center gap-2">
      <span
        className="text-[13px] font-medium"
        style={{ color: theme.tokens.text, letterSpacing: '0.04em', fontFamily: theme.fonts.heading }}
      >
        {title}
      </span>
      <span
        className="text-[11px]"
        style={{
          color: theme.tokens.textMuted,
          padding: '1px 6px',
          borderRadius: '999px',
          backgroundColor: theme.tokens.backgroundSecondary,
        }}
      >
        {count}
      </span>
    </div>
  );
}

// ===== 添加表情面板 =====

type AddMode = 'emoji' | 'image';

interface AddStickerPanelProps {
  ownerId: string;
  onClose: () => void;
  onAdded: (sticker: Sticker) => void;
}

function AddStickerPanel({ ownerId, onClose, onAdded }: AddStickerPanelProps) {
  const { theme } = useTheme();
  const [mode, setMode] = useState<AddMode>('emoji');
  const [emojiSrc, setEmojiSrc] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ESC 关闭
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 文件预览
  useEffect(() => {
    if (!imageFile) { setImagePreview(null); return; }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
  const canSubmit =
    !submitting &&
    label.trim().length > 0 &&
    description.trim().length >= 3 &&
    parsedTags.length > 0 &&
    (mode === 'emoji' ? emojiSrc.length > 0 : imageFile !== null);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      let res: Response;
      if (mode === 'emoji') {
        res = await fetch('/api/sticker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'emoji',
            src: emojiSrc,
            label: label.trim(),
            description: description.trim(),
            tags: parsedTags,
          }),
        });
      } else {
        const fd = new FormData();
        fd.append('file', imageFile!);
        fd.append('label', label.trim());
        fd.append('description', description.trim());
        fd.append('tags', tags);
        res = await fetch('/api/sticker', { method: 'POST', body: fd });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '添加失败');
      clearPickerCache(ownerId);
      onAdded(data.sticker);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    borderRadius: '8px',
    border: `1.5px solid ${theme.tokens.border}`,
    backgroundColor: theme.tokens.surface,
    color: theme.tokens.text,
    fontSize: '14px',
    outline: 'none',
    fontFamily: 'var(--font-body)',
    boxSizing: 'border-box',
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[1100] flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={{ duration: 0.2, ease: theme.motion.easing.entrance }}
        className="flex flex-col"
        style={{
          width: '420px',
          maxWidth: 'calc(100vw - 32px)',
          maxHeight: 'calc(100vh - 64px)',
          overflow: 'auto',
          backgroundColor: theme.tokens.surface,
          border: `1px solid ${theme.tokens.border}`,
          borderRadius: 'var(--radius-lg)',
          boxShadow: theme.shadows.lg,
        }}
      >
        {/* 头部 */}
        <div
          className="flex flex-shrink-0 items-center justify-between px-5 py-3.5"
          style={{ borderBottom: `1px solid ${theme.tokens.border}` }}
        >
          <span
            className="text-[14px] font-semibold"
            style={{ color: theme.tokens.text, letterSpacing: '0.04em', fontFamily: theme.fonts.heading }}
          >
            添加表情
          </span>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="flex items-center justify-center"
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: 'transparent',
              color: theme.tokens.textMuted,
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary; e.currentTarget.style.color = theme.tokens.text; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = theme.tokens.textMuted; }}
          >
            <X size={14} />
          </button>
        </div>

        {/* 内容 */}
        <div className="flex flex-col gap-4 px-5 py-4">
          {/* 类型切换 */}
          <div
            className="flex p-1"
            style={{ backgroundColor: theme.tokens.backgroundSecondary, borderRadius: '8px' }}
          >
            {(['emoji', 'image'] as AddMode[]).map(m => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className="flex flex-1 items-center justify-center gap-1.5 py-1.5 text-[12.5px] font-medium transition-colors"
                  style={{
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: active ? theme.tokens.surface : 'transparent',
                    color: active ? theme.tokens.text : theme.tokens.textMuted,
                    cursor: 'pointer',
                    boxShadow: active ? theme.shadows.sm : 'none',
                  }}
                >
                  {m === 'emoji' ? <Smile size={13} /> : <ImageIcon size={13} />}
                  {m === 'emoji' ? '表情字符' : '上传图片'}
                </button>
              );
            })}
          </div>

          {/* emoji / 图片输入 */}
          {mode === 'emoji' ? (
            <div>
              <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
                Emoji 字符
              </label>
              <input
                value={emojiSrc || ''}
                onChange={(e) => setEmojiSrc(e.target.value)}
                placeholder="如 😊 或 🫶"
                maxLength={16}
                autoFocus
                style={{
                  ...inputStyle,
                  fontSize: '20px',
                  textAlign: 'center',
                  fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif',
                }}
              />
              {emojiSrc && (
                <div
                  className="mt-2 flex items-center justify-center py-3"
                  style={{ backgroundColor: theme.tokens.backgroundSecondary, borderRadius: '8px' }}
                >
                  <span style={{ fontSize: '40px', fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif' }}>
                    {emojiSrc}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
                图片（≤2MB · png/jpg/gif/webp）
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                style={{ display: 'none' }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center py-6 text-[12px]"
                style={{
                  borderRadius: '8px',
                  border: `1.5px dashed ${theme.tokens.border}`,
                  backgroundColor: theme.tokens.surface,
                  color: theme.tokens.textMuted,
                  cursor: 'pointer',
                }}
              >
                {imagePreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imagePreview} alt="预览" style={{ maxWidth: '80px', maxHeight: '80px', borderRadius: '6px' }} />
                ) : (
                  <>
                    <ImageIcon size={20} style={{ marginBottom: '6px', opacity: 0.5 }} />
                    点击选择图片
                  </>
                )}
              </button>
              {imageFile && (
                <div className="mt-1.5 text-[10px] text-center" style={{ color: theme.tokens.textMuted }}>
                  {imageFile.name} · {Math.round(imageFile.size / 1024)}KB
                </div>
              )}
            </div>
          )}

          {/* 名称 — 显示在表情下方，气泡 title 也用它 */}
          <div>
            <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
              名称（≤12 字 · 显示在表情下方）
            </label>
            <input
              value={label || ''}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="如 得意 / 撒娇"
              maxLength={12}
              style={inputStyle}
            />
          </div>

          {/* 场景描述 — AI 搜索时的语义匹配靠这个 */}
          <div>
            <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
              场景描述（3-100 字 · AI 靠这个判断该用哪个表情）
            </label>
            <textarea
              value={description || ''}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="如 嘴角上扬，眼神带点小骄傲，得意但不张扬"
              rows={2}
              maxLength={100}
              style={{ ...inputStyle, resize: 'none', lineHeight: 1.5 }}
            />
          </div>

          {/* 搜索关键词 — AI 通过这些词匹配表情 */}
          <div>
            <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
              搜索关键词（逗号分隔 · 至少 1 个 · 用于 AI 搜索匹配）
            </label>
            <input
              value={tags || ''}
              onChange={(e) => setTags(e.target.value)}
              placeholder="得意, 骄傲, 自信, smirk"
              style={inputStyle}
            />
            {parsedTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {parsedTags.map((t, i) => (
                  <span
                    key={i}
                    className="text-[11px]"
                    style={{
                      padding: '2px 8px',
                      borderRadius: '999px',
                      backgroundColor: theme.tokens.primaryMuted,
                      color: theme.tokens.primary,
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div
              className="text-[12px]"
              style={{ color: theme.tokens.danger, padding: '6px 10px', backgroundColor: theme.tokens.surfaceOverlay, borderRadius: '6px' }}
            >
              {error}
            </div>
          )}
        </div>

        {/* 底部操作 */}
        <div
          className="flex flex-shrink-0 items-center justify-end gap-2 px-5 py-3"
          style={{ borderTop: `1px solid ${theme.tokens.border}` }}
        >
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-[13px]"
            style={{
              borderRadius: '6px',
              border: `1px solid ${theme.tokens.border}`,
              backgroundColor: 'transparent',
              color: theme.tokens.textMuted,
              cursor: 'pointer',
            }}
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-medium"
            style={{
              borderRadius: '6px',
              border: 'none',
              backgroundColor: canSubmit ? theme.components.button.primary.background : theme.tokens.border,
              color: canSubmit ? theme.components.button.primary.text : theme.tokens.textMuted,
              cursor: canSubmit ? 'pointer' : 'not-allowed',
              boxShadow: canSubmit ? (theme.components.button.primary.shadow ?? 'none') : 'none',
            }}
          >
            {submitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            {submitting ? '保存中…' : '保存'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ===== 主组件 =====

interface StickerManagerProps {
  ownerId: string;
}

export function StickerManager({ ownerId }: StickerManagerProps) {
  const { theme } = useTheme();
  const [mine, setMine] = useState<Sticker[]>([]);
  const [presets, setPresets] = useState<Sticker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [mineRes, presetRes] = await Promise.all([
        fetch('/api/sticker?mine=1'),
        fetch('/api/sticker?preset=1'),
      ]);
      if (!mineRes.ok) throw new Error('加载失败');
      const mineData = await mineRes.json();
      const presetData = await presetRes.json();
      const mineList: Sticker[] = mineData.stickers ?? [];
      const presetList: Sticker[] = presetData.stickers ?? [];
      // mine 接口返回的是预设+自己的合集，按 ownerUserId 区分开
      setMine(mineList.filter(s => s.ownerUserId !== null));
      setPresets(presetList);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = useCallback(async (id: string) => {
    if (!window.confirm('删除该表情？')) return;
    setError(null);
    try {
      const res = await fetch(`/api/sticker?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '删除失败');
      }
      setMine(prev => prev.filter(s => s.id !== id));
      clearPickerCache(ownerId);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [ownerId]);

  const handleAdded = useCallback((s: Sticker) => {
    setMine(prev => [...prev, s].sort((a, b) => a.sortOrder - b.sortOrder));
    setShowAdd(false);
  }, []);

  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
    gap: '8px',
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 sm:px-10">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1
            className="text-[26px] font-semibold"
            style={{ color: theme.tokens.text, letterSpacing: '0.02em', lineHeight: 1.3, fontFamily: theme.fonts.heading }}
          >
            表情包
          </h1>
          <p
            className="mt-1.5 text-[13px]"
            style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}
          >
            上传或添加表情，AI 也能搜索到、发送
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium transition-all duration-200"
          style={{
            borderRadius: theme.components.button.radius,
            backgroundColor: theme.components.button.primary.background,
            color: theme.components.button.primary.text,
            border: 'none',
            cursor: 'pointer',
            boxShadow: theme.components.button.primary.shadow,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = theme.components.button.primary.hoverBackground;
            e.currentTarget.style.transform = 'translateY(-1px)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = theme.components.button.primary.background;
            e.currentTarget.style.transform = 'none';
          }}
        >
          <Plus size={14} />
          添加
        </button>
      </div>

      {error && (
        <div
          className="mb-6 px-4 py-3 text-[13px]"
          style={{
            color: theme.tokens.danger,
            backgroundColor: theme.tokens.surfaceOverlay,
            borderRadius: '8px',
            border: `1px solid ${theme.tokens.border}`,
          }}
        >
          {error}
        </div>
      )}

      <section className="mb-10">
        <SectionLabel title="我添加的" count={mine.length} />
        {loading ? (
          <EmptyHint>加载中…</EmptyHint>
        ) : mine.length === 0 ? (
          <EmptyHint>还没有自己的表情，点击右上"添加"</EmptyHint>
        ) : (
          <div style={gridStyle}>
            <AnimatePresence>
              {mine.map(s => (
                <StickerCard
                  key={s.id}
                  sticker={s}
                  onDelete={handleDelete}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>

      <section>
        <SectionLabel title="系统预设" count={presets.length} />
        {loading ? (
          <EmptyHint>加载中…</EmptyHint>
        ) : (
          <div style={gridStyle}>
            {presets.map(s => (
              <StickerCard key={s.id} sticker={s} readonly />
            ))}
          </div>
        )}
      </section>

      <AnimatePresence>
        {showAdd && (
          <AddStickerPanel
            ownerId={ownerId}
            onClose={() => setShowAdd(false)}
            onAdded={handleAdded}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
