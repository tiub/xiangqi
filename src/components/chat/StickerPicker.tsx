'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { Sticker } from '@/types';

interface StickerPickerProps {
  open: boolean;
  ownerId: string | null; // null = 只看预设（极少见，未登录场景兜底）
  onSelect: (sticker: Sticker) => void;
  onClose: () => void;
  /** 锚点位置（按钮的相对位置）— 用 fixed 定位避免被父容器裁切 */
  anchorRect?: DOMRect | null;
}

const CACHE_KEY_PREFIX = 'xiangqi_sticker_cache_';

export function StickerPicker({
  open,
  ownerId,
  onSelect,
  onClose,
  anchorRect,
}: StickerPickerProps) {
  const { theme } = useTheme();
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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
          {/* 头部 */}
          <div
            className="flex flex-shrink-0 items-center justify-between px-4 py-2.5"
            style={{ borderBottom: `1px solid ${theme.tokens.border}` }}
          >
            <span
              className="text-[12px] font-medium"
              style={{
                color: theme.tokens.textMuted,
                letterSpacing: '0.06em',
                fontFamily: theme.fonts.heading,
              }}
            >
              表情
            </span>
            <button
              onClick={onClose}
              aria-label="关闭"
              className="flex items-center justify-center transition-colors"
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
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, 1fr)',
                gap: '4px',
              }}
            >
              {stickers.map(s => (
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
