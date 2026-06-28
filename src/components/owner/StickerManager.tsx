'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Trash2, X, Loader2, Image as ImageIcon, Smile,
  Link2, FileArchive, Pencil, Download, Check,
} from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageContextMenu, type ContextMenuItem } from '@/components/chat/MessageContextMenu';
import { exportStickersZip } from '@/lib/sticker-export';
import type { Sticker } from '@/types';

// StickerPicker 在 chat 里把列表缓存进 LocalStorage 以加速首屏。
// 这里增删改后顺手清掉，避免回到 chat 时短暂显示旧数据（picker 自身会重拉刷新）。
const PICKER_CACHE_PREFIX = 'xiangqi_sticker_cache_';

function clearPickerCache(ownerId: string) {
  try { localStorage.removeItem(PICKER_CACHE_PREFIX + ownerId); } catch {}
}

// ===== 卡片 =====

interface StickerCardProps {
  sticker: Sticker;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  editable?: boolean; // true = 自己上传的（可右键改/删）；预设 false
  onContextMenu?: (e: React.MouseEvent, sticker: Sticker) => void;
}

function StickerCard({ sticker, selectMode, selected, onToggleSelect, editable, onContextMenu }: StickerCardProps) {
  const { theme } = useTheme();
  const isEmoji = sticker.kind === 'emoji';

  const handleClick = () => {
    if (selectMode && onToggleSelect) onToggleSelect(sticker.id);
  };
  const handleContextMenu = (e: React.MouseEvent) => {
    if (editable && onContextMenu && !selectMode) {
      e.preventDefault();
      onContextMenu(e, sticker);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2, ease: theme.motion.easing.entrance }}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className="group relative flex flex-col items-center"
      style={{
        padding: '12px 8px 10px',
        borderRadius: '12px',
        backgroundColor: selected ? theme.tokens.primaryMuted : theme.tokens.surfaceOverlay,
        border: `1px solid ${selected ? theme.tokens.primary : theme.tokens.borderSubtle}`,
        cursor: selectMode ? 'pointer' : (editable ? 'context-menu' : 'default'),
        userSelect: 'none',
      }}
    >
      {selectMode && (
        <span
          className="absolute flex items-center justify-center"
          style={{
            top: '6px',
            left: '6px',
            width: '18px',
            height: '18px',
            borderRadius: '6px',
            border: `1.5px solid ${selected ? theme.tokens.primary : theme.tokens.border}`,
            backgroundColor: selected ? theme.tokens.primary : theme.tokens.surface,
            color: theme.components.button.primary.text,
          }}
        >
          {selected && <Check size={11} strokeWidth={3} />}
        </span>
      )}

      <div className="flex items-center justify-center" style={{ width: '56px', height: '56px' }}>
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

// ===== 共用的元数据字段（名称 / 场景描述 / 搜索关键词） =====

function StickerMetaFields({ label, setLabel, description, setDescription, tags, setTags }: {
  label: string; setLabel: (v: string) => void;
  description: string; setDescription: (v: string) => void;
  tags: string; setTags: (v: string) => void;
}) {
  const { theme } = useTheme();
  const parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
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
    <>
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
    </>
  );
}

// 弹窗外壳（遮罩 + 居中卡片 + 头部/底部）—— 添加与编辑共用
function PanelShell({ title, onClose, children, footer }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const { theme } = useTheme();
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
        <div
          className="flex flex-shrink-0 items-center justify-between px-5 py-3.5"
          style={{ borderBottom: `1px solid ${theme.tokens.border}` }}
        >
          <span
            className="text-[14px] font-semibold"
            style={{ color: theme.tokens.text, letterSpacing: '0.04em', fontFamily: theme.fonts.heading }}
          >
            {title}
          </span>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="flex items-center justify-center"
            style={{
              width: '24px', height: '24px', borderRadius: '6px', border: 'none',
              backgroundColor: 'transparent', color: theme.tokens.textMuted, cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary; e.currentTarget.style.color = theme.tokens.text; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = theme.tokens.textMuted; }}
          >
            <X size={14} />
          </button>
        </div>
        <div className="flex flex-col gap-4 px-5 py-4">{children}</div>
        <div
          className="flex flex-shrink-0 items-center justify-end gap-2 px-5 py-3"
          style={{ borderTop: `1px solid ${theme.tokens.border}` }}
        >
          {footer}
        </div>
      </motion.div>
    </motion.div>
  );
}

function PanelButton({ children, variant, onClick, disabled, loading }: {
  children: React.ReactNode;
  variant: 'primary' | 'ghost';
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const { theme } = useTheme();
  const btn = theme.components.button;
  if (variant === 'ghost') {
    return (
      <button
        onClick={onClick}
        className="px-4 py-1.5 text-[13px]"
        style={{
          borderRadius: '6px',
          border: `1px solid ${theme.tokens.border}`,
          backgroundColor: 'transparent',
          color: theme.tokens.textMuted,
          cursor: 'pointer',
        }}
      >
        {children}
      </button>
    );
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-medium"
      style={{
        borderRadius: '6px',
        border: 'none',
        backgroundColor: disabled ? theme.tokens.border : btn.primary.background,
        color: disabled ? theme.tokens.textMuted : btn.primary.text,
        cursor: disabled ? 'not-allowed' : 'pointer',
        boxShadow: disabled ? 'none' : (btn.primary.shadow ?? 'none'),
      }}
    >
      {loading && <Loader2 size={13} className="animate-spin" />}
      {children}
    </button>
  );
}

// ===== 添加表情面板（4 tab：字符 / 图片 / 网址 / 导入压缩包） =====

type AddMode = 'emoji' | 'image' | 'url' | 'import';

const ADD_TABS: { key: AddMode; label: string; icon: React.ReactNode }[] = [
  { key: 'emoji', label: '表情字符', icon: <Smile size={13} /> },
  { key: 'image', label: '上传图片', icon: <ImageIcon size={13} /> },
  { key: 'url', label: '网址', icon: <Link2 size={13} /> },
  { key: 'import', label: '导入压缩包', icon: <FileArchive size={13} /> },
];

interface AddStickerPanelProps {
  ownerId: string;
  onClose: () => void;
  onAdded: (stickers: Sticker[]) => void; // 提交新增到父级（不负责关闭）
}

function AddStickerPanel({ ownerId, onClose, onAdded }: AddStickerPanelProps) {
  const { theme } = useTheme();
  const [mode, setMode] = useState<AddMode>('emoji');
  const [emojiSrc, setEmojiSrc] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 切换 mode 时清残留状态
  useEffect(() => {
    setError(null);
    setImportResult(null);
  }, [mode]);

  // 图片文件预览
  useEffect(() => {
    if (!imageFile) { setImagePreview(null); return; }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
  const needMeta = mode !== 'import';
  const metaOk = label.trim().length > 0 && description.trim().length >= 3 && parsedTags.length > 0;
  const canSubmit = !submitting && (
    mode === 'import'
      ? !!zipFile
      : mode === 'emoji'
        ? (emojiSrc.length > 0 && metaOk)
        : mode === 'url'
          ? (imageUrl.trim().length > 0 && metaOk)
          : /* image */ (imageFile !== null && metaOk)
  );

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    setImportResult(null);
    try {
      if (mode === 'import') {
        const fd = new FormData();
        fd.append('file', zipFile!);
        const res = await fetch('/api/sticker/import', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '导入失败');
        const created: Sticker[] = data.stickers ?? [];
        if (created.length > 0) {
          onAdded(created);
          clearPickerCache(ownerId);
        }
        const errs: string[] = data.errors ?? [];
        if (errs.length === 0) {
          onClose();
        } else {
          setImportResult({ imported: created.length, errors: errs });
          setZipFile(null);
          if (zipInputRef.current) zipInputRef.current.value = '';
        }
        return;
      }

      let res: Response;
      if (mode === 'emoji') {
        res = await fetch('/api/sticker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'emoji', src: emojiSrc, label: label.trim(), description: description.trim(), tags: parsedTags }),
        });
      } else if (mode === 'url') {
        res = await fetch('/api/sticker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'image', url: imageUrl.trim(), label: label.trim(), description: description.trim(), tags: parsedTags }),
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
      onAdded([data.sticker]);
      onClose();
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
    <PanelShell
      title="添加表情"
      onClose={onClose}
      footer={
        <>
          <PanelButton variant="ghost" onClick={onClose}>
            {importResult ? '完成' : '取消'}
          </PanelButton>
          {!importResult && (
            <PanelButton variant="primary" onClick={handleSubmit} disabled={!canSubmit} loading={submitting}>
              {mode === 'import' ? '导入' : '保存'}
            </PanelButton>
          )}
        </>
      }
    >
      {/* 类型切换 */}
      <div className="flex p-1" style={{ backgroundColor: theme.tokens.backgroundSecondary, borderRadius: '8px' }}>
        {ADD_TABS.map(t => {
          const active = mode === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setMode(t.key)}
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
              {t.icon}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 各模式输入区 —— 用 key 强制 remount，避免 React 复用 input 导致受控→非受控告警 */}
      {mode === 'emoji' && (
        <div key="emoji">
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
            <div className="mt-2 flex items-center justify-center py-3" style={{ backgroundColor: theme.tokens.backgroundSecondary, borderRadius: '8px' }}>
              <span style={{ fontSize: '40px', fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif' }}>
                {emojiSrc}
              </span>
            </div>
          )}
        </div>
      )}

      {mode === 'image' && (
        <div key="image">
          <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
            图片（≤2MB · png/jpg/gif/webp）
          </label>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            style={{ display: 'none' }}
          />
          <button
            onClick={() => imageInputRef.current?.click()}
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

      {mode === 'url' && (
        <div key="url">
          <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
            图片网址（http/https · 服务端下载到本地，≤2MB）
          </label>
          <input
            value={imageUrl || ''}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://example.com/sticker.png"
            autoFocus
            style={inputStyle}
          />
          <div className="mt-1.5 text-[10px]" style={{ color: theme.tokens.textMuted, opacity: 0.7, lineHeight: 1.4 }}>
            下载失败会提示"添加失败"。仅支持 png/jpg/gif/webp，不允许内网/本地地址。
          </div>
        </div>
      )}

      {mode === 'import' && (
        <div key="import">
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
            style={{ display: 'none' }}
          />
          <button
            onClick={() => zipInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center py-6 text-[12px]"
            style={{
              borderRadius: '8px',
              border: `1.5px dashed ${theme.tokens.border}`,
              backgroundColor: theme.tokens.surface,
              color: theme.tokens.textMuted,
              cursor: 'pointer',
            }}
          >
            <FileArchive size={20} style={{ marginBottom: '6px', opacity: 0.5 }} />
            {zipFile ? `${zipFile.name} · ${Math.round(zipFile.size / 1024)}KB` : '点击选择 zip 压缩包'}
          </button>
          <div
            className="mt-2 text-[10.5px]"
            style={{ color: theme.tokens.textMuted, opacity: 0.75, lineHeight: 1.5 }}
          >
            压缩包内需含 <code style={{ fontSize: '10px' }}>manifest.json</code> + 图片文件：
            <br />
            <code style={{ fontSize: '10px' }}>{
              '{ "version":1, "stickers":[ { "kind":"image", "file":"images/a.png", "label":"得意", "description":"...", "tags":["得意"] } ] }'
            }</code>
            <br />
            emoji 条目用 <code style={{ fontSize: '10px' }}>"src":"😊"</code> 代替 file。可从"导出"功能生成同结构压缩包。
          </div>
          {importResult && (
            <div
              className="mt-2 text-[12px]"
              style={{
                color: importResult.errors.length ? theme.tokens.danger : theme.tokens.success,
                padding: '8px 10px',
                backgroundColor: theme.tokens.surfaceOverlay,
                borderRadius: '6px',
                lineHeight: 1.5,
              }}
            >
              成功导入 {importResult.imported} 个
              {importResult.errors.length > 0 && (
                <>
                  ；失败 {importResult.errors.length} 条：
                  <ul className="mt-1 list-disc pl-4">
                    {importResult.errors.map((err, i) => <li key={i}>{err}</li>)}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* 元数据字段（导入模式不需要） */}
      {needMeta && !importResult && (
        <StickerMetaFields
          label={label}
          setLabel={setLabel}
          description={description}
          setDescription={setDescription}
          tags={tags}
          setTags={setTags}
        />
      )}

      {error && (
        <div
          className="text-[12px]"
          style={{ color: theme.tokens.danger, padding: '6px 10px', backgroundColor: theme.tokens.surfaceOverlay, borderRadius: '6px' }}
        >
          {error}
        </div>
      )}
    </PanelShell>
  );
}

// ===== 修改表情面板 =====

interface EditStickerPanelProps {
  sticker: Sticker;
  ownerId: string;
  onClose: () => void;
  onUpdated: (s: Sticker) => void;
}

function EditStickerPanel({ sticker, ownerId, onClose, onUpdated }: EditStickerPanelProps) {
  const { theme } = useTheme();
  const [label, setLabel] = useState(sticker.label);
  const [description, setDescription] = useState(sticker.description);
  const [tags, setTags] = useState(sticker.tags.join(', '));
  const [emojiSrc, setEmojiSrc] = useState(sticker.kind === 'emoji' ? sticker.src : '');
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(sticker.kind === 'image' ? sticker.src : null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!newImageFile) return;
    const url = URL.createObjectURL(newImageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [newImageFile]);

  const parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
  const canSubmit = !submitting
    && label.trim().length > 0
    && description.trim().length >= 3
    && parsedTags.length > 0
    && (sticker.kind === 'image' ? true : emojiSrc.length > 0);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      let res: Response;
      if (newImageFile) {
        const fd = new FormData();
        fd.append('file', newImageFile);
        fd.append('label', label.trim());
        fd.append('description', description.trim());
        fd.append('tags', tags);
        res = await fetch(`/api/sticker?id=${encodeURIComponent(sticker.id)}`, { method: 'PUT', body: fd });
      } else if (sticker.kind === 'emoji') {
        res = await fetch(`/api/sticker?id=${encodeURIComponent(sticker.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label: label.trim(), description: description.trim(), tags: parsedTags, src: emojiSrc }),
        });
      } else {
        res = await fetch(`/api/sticker?id=${encodeURIComponent(sticker.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label: label.trim(), description: description.trim(), tags: parsedTags }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存失败');
      clearPickerCache(ownerId);
      onUpdated(data.sticker);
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
    <PanelShell
      title="修改表情"
      onClose={onClose}
      footer={
        <>
          <PanelButton variant="ghost" onClick={onClose}>取消</PanelButton>
          <PanelButton variant="primary" onClick={handleSubmit} disabled={!canSubmit} loading={submitting}>
            保存
          </PanelButton>
        </>
      }
    >
      {sticker.kind === 'emoji' ? (
        <div>
          <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
            Emoji 字符
          </label>
          <input
            value={emojiSrc || ''}
            onChange={(e) => setEmojiSrc(e.target.value)}
            maxLength={16}
            style={{
              ...inputStyle,
              fontSize: '20px',
              textAlign: 'center',
              fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif',
            }}
          />
        </div>
      ) : (
        <div>
          <label className="mb-1.5 block text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
            图片（可选 · 换一张新图）
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={(e) => setNewImageFile(e.target.files?.[0] ?? null)}
            style={{ display: 'none' }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center py-4 text-[12px]"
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
                点击更换图片
              </>
            )}
          </button>
          {newImageFile && (
            <div className="mt-1.5 text-[10px] text-center" style={{ color: theme.tokens.textMuted }}>
              {newImageFile.name} · {Math.round(newImageFile.size / 1024)}KB
            </div>
          )}
        </div>
      )}

      <StickerMetaFields
        label={label}
        setLabel={setLabel}
        description={description}
        setDescription={setDescription}
        tags={tags}
        setTags={setTags}
      />

      {error && (
        <div
          className="text-[12px]"
          style={{ color: theme.tokens.danger, padding: '6px 10px', backgroundColor: theme.tokens.surfaceOverlay, borderRadius: '6px' }}
        >
          {error}
        </div>
      )}
    </PanelShell>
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
  const [editing, setEditing] = useState<Sticker | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; sticker: Sticker } | null>(null);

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

  const handleAdded = useCallback((stickers: Sticker[]) => {
    if (stickers.length === 0) return;
    setMine(prev => [...prev, ...stickers].sort((a, b) => a.sortOrder - b.sortOrder));
  }, []);

  const handleUpdated = useCallback((s: Sticker) => {
    setMine(prev => prev.map(x => x.id === s.id ? s : x).sort((a, b) => a.sortOrder - b.sortOrder));
    setEditing(null);
  }, []);

  const openContextMenu = useCallback((e: React.MouseEvent, sticker: Sticker) => {
    setContextMenu({ x: e.clientX, y: e.clientY, sticker });
  }, []);

  // ===== 多选 / 导出 =====
  const allList = [...mine, ...presets];
  const allSelected = selectMode && allList.length > 0 && allList.every(s => selectedIds.has(s.id));

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedIds(prev => {
      if (allList.length > 0 && allList.every(s => prev.has(s.id))) return new Set();
      return new Set(allList.map(s => s.id));
    });
  }, [allList]);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, []);

  const handleExport = useCallback(async () => {
    const selected = allList.filter(s => selectedIds.has(s.id));
    if (selected.length === 0) return;
    setExporting(true);
    setError(null);
    try {
      const { ok, skipped } = await exportStickersZip(selected);
      if (skipped.length > 0) {
        setError(`导出完成，${ok} 张成功；${skipped.length} 张失败：${skipped.map(s => s.label).join('、')}`);
      }
      exitSelectMode();
    } catch (e) {
      setError(`导出失败：${(e as Error).message}`);
    } finally {
      setExporting(false);
    }
  }, [allList, selectedIds, exitSelectMode]);

  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
    gap: '8px',
  };

  const contextMenuItems: ContextMenuItem[] = contextMenu
    ? [
        { key: 'edit', label: '修改', icon: <Pencil size={13} />, onClick: () => setEditing(contextMenu.sticker) },
        { key: 'delete', label: '删除', icon: <Trash2 size={13} />, danger: true, onClick: () => handleDelete(contextMenu.sticker.id) },
      ]
    : [];

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 sm:px-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            className="text-[26px] font-semibold"
            style={{ color: theme.tokens.text, letterSpacing: '0.02em', lineHeight: 1.3, fontFamily: theme.fonts.heading }}
          >
            表情包
          </h1>
          <p className="mt-1.5 text-[13px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}>
            上传或添加表情，AI 也能搜索到、发送
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!selectMode ? (
            <>
              <button
                onClick={() => { setSelectMode(true); setSelectedIds(new Set()); }}
                className="flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium transition-all duration-200"
                style={{
                  borderRadius: theme.components.button.radius,
                  backgroundColor: 'transparent',
                  color: theme.tokens.text,
                  border: `1px solid ${theme.tokens.border}`,
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                <Download size={14} />
                导出
              </button>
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
            </>
          ) : (
            <>
              <button
                onClick={toggleAll}
                className="flex items-center gap-1.5 px-3 py-2 text-[13px]"
                style={{
                  borderRadius: theme.components.button.radius,
                  backgroundColor: 'transparent',
                  color: theme.tokens.text,
                  border: `1px solid ${theme.tokens.border}`,
                  cursor: 'pointer',
                }}
              >
                <Check size={13} />
                {allSelected ? '取消全选' : '全选'}
              </button>
              <button
                onClick={handleExport}
                disabled={selectedIds.size === 0 || exporting}
                className="flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium"
                style={{
                  borderRadius: theme.components.button.radius,
                  backgroundColor: selectedIds.size === 0 ? theme.tokens.border : theme.components.button.primary.background,
                  color: selectedIds.size === 0 ? theme.tokens.textMuted : theme.components.button.primary.text,
                  border: 'none',
                  cursor: selectedIds.size === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={14} />}
                下载压缩包({selectedIds.size})
              </button>
              <button
                onClick={exitSelectMode}
                className="px-3 py-2 text-[13px]"
                style={{
                  borderRadius: theme.components.button.radius,
                  backgroundColor: 'transparent',
                  color: theme.tokens.textMuted,
                  border: `1px solid ${theme.tokens.border}`,
                  cursor: 'pointer',
                }}
              >
                退出
              </button>
            </>
          )}
        </div>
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
                  editable
                  onContextMenu={openContextMenu}
                  selectMode={selectMode}
                  selected={selectedIds.has(s.id)}
                  onToggleSelect={toggleSelect}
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
              <StickerCard
                key={s.id}
                sticker={s}
                selectMode={selectMode}
                selected={selectedIds.has(s.id)}
                onToggleSelect={toggleSelect}
              />
            ))}
          </div>
        )}
      </section>

      <p className="mt-6 text-[11px]" style={{ color: theme.tokens.textMuted, opacity: 0.6, lineHeight: 1.5 }}>
        提示：在"我添加的"里右键表情可修改或删除；点击右上"导出"可多选后打包下载（zip = manifest.json + 图片）。
      </p>

      <AnimatePresence>
        {showAdd && (
          <AddStickerPanel
            ownerId={ownerId}
            onClose={() => setShowAdd(false)}
            onAdded={handleAdded}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editing && (
          <EditStickerPanel
            sticker={editing}
            ownerId={ownerId}
            onClose={() => setEditing(null)}
            onUpdated={handleUpdated}
          />
        )}
      </AnimatePresence>

      {contextMenu && (
        <MessageContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
