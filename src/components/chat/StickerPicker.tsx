'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { Sticker } from '@/types';

interface StickerPickerProps {
  open: boolean;
  ownerId: string | null; // null = 只看预设（极少见，未登录场景兜底）
  onSelect: (sticker: Sticker) => void;
  onClose: () => void;
  /** 锚点位置（按钮的相对位置）— 用 fixed 定位避免被父容器裁切 */
  anchorRect?: DOMRect | null;
  /** 来自聊天输入框的初始搜索词 — 用户在输入框打字后点表情，picker 自动按这个词过滤 */
  query?: string;
}

const CACHE_KEY_PREFIX = 'xiangqi_sticker_cache_';

/**
 * 客户端表情过滤 — 权重：label=3 / tags=2 / description=1 子串匹配，按 score 降序排列。
 * query 为空时返回全部（保持原排序）。
 */
function filterStickersByQuery(stickers: Sticker[], q: string): Sticker[] {
  const query = q.trim().toLowerCase();
  if (!query) return stickers;

  const scored = stickers.map(s => {
    const label = s.label.toLowerCase();
    const desc = (s.description || '').toLowerCase();
    const tags = (s.tags || []).map(t => t.toLowerCase());
    let score = 0;
    if (label.includes(query)) score += 3;
    if (tags.some(t => t.includes(query))) score += 2;
    if (desc.includes(query)) score += 1;
    return { s, score };
  });

  return scored
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(x => x.s);
}

export function StickerPicker({
  open,
  ownerId,
  onSelect,
  onClose,
  anchorRect,
  query = '',
}: StickerPickerProps) {
  const { theme } = useTheme();
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 搜索词：初始/同步自外部 query（聊天输入框），用户可在 picker 里继续编辑
  const [searchText, setSearchText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 外部 query 变化时同步到搜索框（用户在聊天输入框继续打字会实时反映到 picker）
  useEffect(() => {
    if (open) setSearchText(query);
  }, [open, query]);

  // 打开时自动聚焦搜索框
  useEffect(() => {
    if (open) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 50);
      return () => clearTimeout(id);
    }
  }, [open]);

  const filtered = useMemo(
    () => filterStickersByQuery(stickers, searchText),
    [stickers, searchText],
  );

  // 拉 sticker 列表（带 ownerId 缓存键，避免切换主人时命中错误缓存）
  useEffect(() => {
    if (!open) return;
    let aborted = false;
    const cacheKey = CACHE_KEY_PREFIX + (ownerId ?? 'guest');

    async function load() {
      setLoading(true);
      setError(null);
      try {
        // 访客可能没登录，但 sticker API 必须能返回预设 + 主人的
        const url = ownerId
          ? `/api/sticker?ownerId=${encodeURIComponent(ownerId)}`
          : '/api/sticker?preset=1';
        const res = await fetch(url);
        if (!res.ok) throw new Error('加载失败');
        const data = await res.json();
        if (aborted) return;
        const list: Sticker[] = data.stickers ?? [];
        setStickers(list);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(list));
        } catch {}
      } catch (e) {
        if (!aborted) setError((e as Error).message);
      } finally {
        if (!aborted) setLoading(false);
      }
    }

    // 优先用缓存先渲染，再后台刷新
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const list = JSON.parse(cached) as Sticker[];
        if (Array.isArray(list)) setStickers(list);
      }
    } catch {}

    load();
    return () => { aborted = true; };
  }, [open, ownerId]);

  // 计算弹层位置：默认锚点右上方，超出视口则翻转
  const position = useCallback((): React.CSSProperties => {
    if (!anchorRect) return { left: 16, bottom: 96 };
    const pickerWidth = 320;
    const pickerHeight = 320;
    const margin = 8;

    let left = anchorRect.left;
    if (left + pickerWidth > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - pickerWidth - 8);
    }

    // 优先放在按钮上方
    const topSpace = anchorRect.top;
    const bottomSpace = window.innerHeight - anchorRect.bottom;
    const placeAbove = topSpace > pickerHeight + margin;
    const placeBelow = bottomSpace > pickerHeight + margin;

    if (placeAbove) {
      return {
        position: 'fixed',
        left,
        top: anchorRect.top - pickerHeight - margin,
        width: pickerWidth,
        maxHeight: pickerHeight,
      };
    }
    if (placeBelow) {
      return {
        position: 'fixed',
        left,
        top: anchorRect.bottom + margin,
        width: pickerWidth,
        maxHeight: pickerHeight,
      };
    }
    // 都没空间 — 居中弹
    return {
      position: 'fixed',
      left: Math.max(8, (window.innerWidth - pickerWidth) / 2),
      top: Math.max(8, (window.innerHeight - pickerHeight) / 2),
      width: pickerWidth,
      maxHeight: pickerHeight,
    };
  }, [anchorRect]);

  // 点击外部关闭
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    // 延迟一帧注册，避免触发的同一 click 立即关闭
    const id = setTimeout(() => {
      document.addEventListener('mousedown', onDocClick);
    }, 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, [open, onClose]);

  // ESC 关闭
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handlePick = useCallback((s: Sticker) => {
    onSelect(s);
    onClose();
  }, [onSelect, onClose]);

  // 用 createPortal 渲染到 body — 跳出 ChatInput 容器的 backdrop-filter 包含块
  // （backdrop-filter 会把 position:fixed 子元素锁定到该容器内，导致弹层被裁切不可见）
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0, y: 8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.18, ease: theme.motion.easing.entrance }}
          style={{
            ...position(),
            zIndex: 1000,
            backgroundColor: theme.tokens.surface,
            border: `1px solid ${theme.tokens.border}`,
            borderRadius: 'var(--radius-lg)',
            boxShadow: theme.shadows.lg,
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* 头部 — 搜索框 + 关闭按钮 */}
          <div
            className="flex flex-shrink-0 items-center gap-2 px-3 py-2"
            style={{ borderBottom: `1px solid ${theme.tokens.border}` }}
          >
            <div
              className="flex flex-1 items-center gap-1.5"
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                backgroundColor: theme.tokens.backgroundSecondary,
              }}
            >
              <Search size={13} style={{ color: theme.tokens.textMuted, flexShrink: 0 }} />
              <input
                ref={searchInputRef}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜索表情（名称 / 关键词 / 描述）"
                style={{
                  flex: 1,
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: theme.tokens.text,
                  fontSize: '12.5px',
                  fontFamily: 'var(--font-body)',
                  padding: 0,
                }}
              />
              {searchText && (
                <button
                  onClick={() => setSearchText('')}
                  aria-label="清除搜索"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: theme.tokens.textMuted,
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = theme.tokens.text; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = theme.tokens.textMuted; }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="关闭"
              className="flex flex-shrink-0 items-center justify-center transition-colors"
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: 'transparent',
                color: theme.tokens.textMuted,
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
                e.currentTarget.style.color = theme.tokens.text;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = theme.tokens.textMuted;
              }}
            >
              <X size={13} />
            </button>
          </div>

          {/* 表情网格 */}
          <div
            className="flex-1 overflow-y-auto p-2"
            style={{ minHeight: 0 }}
          >
            {loading && stickers.length === 0 && (
              <div className="flex h-full items-center justify-center text-[12px]" style={{ color: theme.tokens.textMuted }}>
                加载中...
              </div>
            )}
            {error && (
              <div className="flex h-full items-center justify-center text-[12px]" style={{ color: theme.tokens.danger }}>
                {error}
              </div>
            )}
            {stickers.length === 0 && !loading && !error && (
              <div className="flex h-full items-center justify-center text-[12px]" style={{ color: theme.tokens.textMuted }}>
                还没有可用表情
              </div>
            )}
            {stickers.length > 0 && filtered.length === 0 && !loading && !error && (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-[12px]" style={{ color: theme.tokens.textMuted }}>
                <span>没找到匹配的表情</span>
                <button
                  onClick={() => setSearchText('')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: theme.tokens.primary,
                    cursor: 'pointer',
                    fontSize: '11px',
                    padding: 0,
                  }}
                >
                  清除搜索
                </button>
              </div>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, 1fr)',
                gap: '4px',
              }}
            >
              {filtered.map(s => (
                <button
                  key={s.id}
                  onClick={() => handlePick(s)}
                  title={s.label}
                  className="flex aspect-square items-center justify-center transition-transform"
                  style={{
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'transparent',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
                    e.currentTarget.style.transform = 'scale(1.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  {s.kind === 'emoji' ? (
                    <span
                      style={{
                        fontSize: '24px',
                        fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif',
                        lineHeight: 1,
                      }}
                    >
                      {s.src}
                    </span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={s.src}
                      alt={s.label}
                      style={{ maxWidth: '32px', maxHeight: '32px' }}
                      draggable={false}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
