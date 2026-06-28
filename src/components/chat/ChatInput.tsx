'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Send, X, Smile } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { StickerPicker } from './StickerPicker';
import type { QuoteRef, Sticker } from '@/types';

interface ChatInputProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
  quote?: QuoteRef | null;
  onClearQuote?: () => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  // 表情包 — ownerId 决定能选哪些（预设 + 主人自己的）
  ownerId?: string | null;
  onSendSticker?: (sticker: Sticker) => void;
}

export function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled,
  placeholder = '输入消息...',
  quote,
  onClearQuote,
  inputRef,
  ownerId = null,
  onSendSticker,
}: ChatInputProps) {
  const { theme } = useTheme();
  const t = theme.components.input;
  const bt = theme.components.button;

  const [focused, setFocused] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [stickerAnchor, setStickerAnchor] = useState<DOMRect | null>(null);
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef ?? internalRef;

  const handleSubmit = useCallback(() => {
    if (!value.trim() || disabled) return;
    onSubmit();
  }, [value, disabled, onSubmit]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // 自适应高度：value 变化时重算（外部注入引用/编辑内容也能触发）
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 160) + 'px';
    }
  }, [value, textareaRef]);

  const canSend = value.trim().length > 0 && !disabled;

  const handleToggleSticker = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    if (!onSendSticker) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setStickerAnchor(rect);
    setStickerOpen(v => !v);
  }, [onSendSticker]);

  const handlePickSticker = useCallback((s: Sticker) => {
    onSendSticker?.(s);
  }, [onSendSticker]);

  return (
    <div
      className="flex-shrink-0 px-6 pb-5 pt-3 sm:px-10"
      style={{
        borderTop: `1px solid ${theme.tokens.border}`,
        backgroundColor: theme.tokens.surfaceOverlay,
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      }}
    >
      <div
        className="mx-auto flex max-w-[880px] flex-col p-2 transition-all duration-300 xl:max-w-[960px] 2xl:max-w-[1040px]"
        style={{
          backgroundColor: t.background,
          borderColor: focused ? t.borderFocus : t.border,
          borderRadius: t.radius,
          border: `1.5px solid ${focused ? t.borderFocus : t.border}`,
          boxShadow: focused
            ? `0 0 0 3px ${theme.tokens.primaryGlow}, ${theme.shadows.sm}`
            : theme.shadows.sm,
        }}
      >
        {/* 引用预览块 — 引用时显示在被回复内容上方，可关闭 */}
        {quote && onClearQuote && (
          <div
            className="mx-0.5 mt-0.5 flex flex-col"
            style={{
              padding: '8px 10px',
              backgroundColor: theme.tokens.backgroundSecondary,
              borderRadius: '8px',
              borderLeft: `2px solid ${theme.tokens.primary}`,
            }}
          >
            <div className="flex items-center justify-between" style={{ marginBottom: '4px' }}>
              <span
                className="text-[11px]"
                style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em' }}
              >
                引用 {quote.speakerLabel}
              </span>
              <button
                onClick={onClearQuote}
                aria-label="取消引用"
                className="flex items-center justify-center transition-colors"
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: 'transparent',
                  color: theme.tokens.textMuted,
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = theme.tokens.border;
                  e.currentTarget.style.color = theme.tokens.text;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = theme.tokens.textMuted;
                }}
              >
                <X size={11} />
              </button>
            </div>
            <div
              className="text-[12.5px]"
              style={{
                color: theme.tokens.text,
                opacity: 0.75,
                lineHeight: 1.55,
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                wordBreak: 'break-word',
              }}
            >
              {quote.content}
            </div>
          </div>
        )}

        <div className="flex items-end gap-2.5">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => { onChange(e.target.value); }}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className="flex-1 resize-none bg-transparent py-2.5 pl-4 pr-2 text-[15px] outline-none"
            style={{
              color: t.text,
              fontFamily: 'var(--font-body)',
              lineHeight: 1.6,
              maxHeight: 160,
              letterSpacing: '0.01em',
            }}
          />
          {/* 表情按钮 — 仅当 onSendSticker 提供时显示 */}
          {onSendSticker && (
            <button
              onClick={handleToggleSticker}
              aria-label="表情"
              aria-expanded={stickerOpen}
              className="flex flex-shrink-0 items-center justify-center transition-all duration-200"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: bt.radius,
                background: stickerOpen ? theme.tokens.backgroundSecondary : 'transparent',
                color: stickerOpen ? theme.tokens.primary : theme.tokens.textMuted,
                border: 'none',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                if (!stickerOpen) {
                  e.currentTarget.style.background = theme.tokens.backgroundSecondary;
                  e.currentTarget.style.color = theme.tokens.text;
                }
              }}
              onMouseLeave={(e) => {
                if (!stickerOpen) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = theme.tokens.textMuted;
                }
              }}
            >
              <Smile size={18} />
            </button>
          )}
          <button
            onClick={handleSubmit}
            disabled={!canSend}
            aria-label="发送"
            className="flex flex-shrink-0 items-center justify-center transition-all duration-200 disabled:cursor-not-allowed"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: bt.radius,
              background: canSend ? (bt.primary.background as string) : theme.tokens.border,
              color: canSend ? bt.primary.text : theme.tokens.textMuted,
              boxShadow: canSend ? (bt.primary.shadow ?? 'none') : 'none',
              transform: canSend ? 'scale(1)' : 'scale(0.95)',
            }}
            onMouseEnter={(e) => {
              if (canSend) {
                e.currentTarget.style.background = bt.primary.hoverBackground as string;
                e.currentTarget.style.transform = 'scale(1.05)';
              }
            }}
            onMouseLeave={(e) => {
              if (canSend) {
                e.currentTarget.style.background = bt.primary.background as string;
                e.currentTarget.style.transform = 'scale(1)';
              }
            }}
          >
            <Send size={15} />
          </button>
        </div>
      </div>
      <div
        className="mx-auto mt-2 max-w-[880px] text-center text-[10px] xl:max-w-[960px] 2xl:max-w-[1040px]"
        style={{ color: theme.tokens.textMuted, letterSpacing: '0.06em', opacity: 0.5 }}
      >
        Enter 发送 · Shift + Enter 换行 · 右键消息查看更多操作
      </div>
      {onSendSticker && (
        <StickerPicker
          open={stickerOpen}
          ownerId={ownerId}
          anchorRect={stickerAnchor}
          onSelect={handlePickSticker}
          onClose={() => setStickerOpen(false)}
          query={value}
        />
      )}
    </div>
  );
}
