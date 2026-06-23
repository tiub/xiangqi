'use client';

import React, { useState, useRef, useCallback } from 'react';
import { Send } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';

interface ChatInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ChatInput({ onSend, disabled, placeholder = '输入消息...' }: ChatInputProps) {
  const { theme } = useTheme();
  const t = theme.components.input;
  const bt = theme.components.button;

  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 160) + 'px';
    }
  };

  const canSend = value.trim().length > 0 && !disabled;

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
        className="mx-auto flex max-w-[880px] items-end gap-2.5 p-2 transition-all duration-300 xl:max-w-[960px] 2xl:max-w-[1040px]"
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
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => { setValue(e.target.value); handleInput(); }}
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
      <div
        className="mx-auto mt-2 max-w-[880px] text-center text-[10px] xl:max-w-[960px] 2xl:max-w-[1040px]"
        style={{ color: theme.tokens.textMuted, letterSpacing: '0.06em', opacity: 0.5 }}
      >
        Enter 发送 · Shift + Enter 换行
      </div>
    </div>
  );
}
