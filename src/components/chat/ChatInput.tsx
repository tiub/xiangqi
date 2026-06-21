'use client';

import React, { useState, useRef, useCallback } from 'react';
import { Send, CornerDownLeft } from 'lucide-react';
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
      className="px-8 py-5"
      style={{
        borderTop: `1px solid ${theme.tokens.border}`,
        backgroundColor: theme.tokens.surface,
      }}
    >
      <div
        className="flex items-end gap-3 p-2.5 transition-all"
        style={{
          backgroundColor: t.background,
          borderColor: focused ? t.borderFocus : t.border,
          borderRadius: t.radius,
          border: `1.5px solid ${focused ? t.borderFocus : t.border}`,
          boxShadow: focused
            ? `0 0 0 3px ${theme.tokens.primaryGlow}`
            : '0 1px 3px rgba(0,0,0,0.04)',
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
          className="flex-1 resize-none bg-transparent py-3 pl-4 pr-2 text-[15px] outline-none"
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
          className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium transition-all disabled:cursor-not-allowed"
          style={{
            borderRadius: bt.radius,
            background: canSend ? (bt.primary.background as string) : theme.tokens.border,
            color: canSend ? bt.primary.text : theme.tokens.textMuted,
            boxShadow: canSend ? (bt.primary.shadow ?? 'none') : 'none',
          }}
          onMouseEnter={(e) => {
            if (canSend) {
              const hoverBg = bt.primary.hoverBackground as string;
              e.currentTarget.style.background = hoverBg;
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = `0 4px 16px rgba(0,0,0,0.12)`;
            }
          }}
          onMouseLeave={(e) => {
            if (canSend) {
              e.currentTarget.style.background = bt.primary.background as string;
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = bt.primary.shadow ?? 'none';
            }
          }}
        >
          <Send size={15} />
          <span className="hidden sm:inline">发送</span>
          <CornerDownLeft size={12} className="opacity-50" />
        </button>
      </div>
      <div className="mt-2.5 text-center text-[11px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.05em', opacity: 0.7 }}>
        Enter 发送 · Shift + Enter 换行
      </div>
    </div>
  );
}
