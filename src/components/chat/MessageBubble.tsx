'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, RotateCcw } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';

export interface MessageBubbleProps {
  role: 'user' | 'assistant' | 'avatar' | 'owner_override' | 'system';
  content: string;
  isDraft?: boolean;
  status?: 'visible' | 'pending' | 'cancelled';
  revealAt?: Date | null;
  onCancel?: () => void;
  onResend?: () => void;
  timestamp?: Date;
  viewerRole?: 'user' | 'owner_override';
}

export function MessageBubble({
  role,
  content,
  isDraft,
  status = 'visible',
  revealAt,
  onCancel,
  onResend,
  timestamp,
  viewerRole = 'user',
}: MessageBubbleProps) {
  const { theme } = useTheme();
  const mt = theme.components.message;

  // 倒计时：pending 状态下计算 revealAt - now 的剩余秒数
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() =>
    status === 'pending' && revealAt
      ? Math.max(0, Math.ceil((revealAt.getTime() - Date.now()) / 1000))
      : null
  );
  useEffect(() => {
    if (status !== 'pending' || !revealAt) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const s = Math.max(0, Math.ceil((revealAt.getTime() - Date.now()) / 1000));
      setSecondsLeft(s);
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [status, revealAt]);

  const isSystem = role === 'system';
  const isPending = status === 'pending';
  const isCancelled = status === 'cancelled';

  // AI 分身就是主人本人，视觉上不区分 avatar / owner_override
  const isMe = viewerRole === 'owner_override'
    ? (role === 'avatar' || role === 'owner_override' || role === 'assistant')
    : (role === 'user');

  let variant = mt.ai;
  if (isMe) variant = mt.user;
  if (isSystem) variant = mt.system;

  // 系统消息：居中、轻量、像低语
  if (isSystem) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, ease: theme.motion.easing.entrance }}
        className="flex w-full justify-center"
        style={{ marginBottom: '12px' }}
      >
        <span
          className="text-[12px]"
          style={{
            color: variant.text,
            opacity: 0.7,
            letterSpacing: '0.05em',
            fontFamily: 'var(--font-body)',
          }}
        >
          {content}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: theme.motion.easing.entrance }}
      className="flex w-full flex-col"
      style={{ alignItems: isMe ? 'flex-end' : 'flex-start', marginBottom: '16px' }}
    >
      <div
        className="relative text-[15px]"
        style={{
          maxWidth: mt.maxWidth,
          padding: '11px 16px',
          borderRadius: mt.radius,
          backgroundColor: isPending
            ? theme.tokens.surface
            : isCancelled
            ? 'transparent'
            : variant.background,
          color: isCancelled
            ? theme.tokens.textMuted
            : variant.text,
          border: isCancelled
            ? `1px dashed ${theme.tokens.border}`
            : (variant.border ?? 'none'),
          boxShadow: isDraft ? 'none' : (variant.shadow ?? 'none'),
          opacity: isDraft || isPending ? 0.65 : isCancelled ? 0.5 : 1,
          outline: isDraft ? `1px dashed ${theme.tokens.border}` : 'none',
          outlineOffset: isDraft ? '3px' : 0,
          wordBreak: 'break-word',
          fontFamily: 'var(--font-body)',
          lineHeight: 1.65,
          letterSpacing: '0.01em',
          textDecoration: isCancelled ? 'line-through' : 'none',
        }}
      >
        {content}

        {/* pending 状态：右上角悬浮倒计时 + × 取消按钮 */}
        {isPending && onCancel && (
          <button
            onClick={onCancel}
            className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full transition-transform hover:scale-110"
            style={{
              backgroundColor: theme.tokens.surfaceOverlay,
              border: `1px solid ${theme.tokens.border}`,
              color: theme.tokens.textMuted,
              backdropFilter: 'blur(8px)',
            }}
            title="取消这条"
            aria-label="取消这条"
          >
            <X size={10} />
          </button>
        )}
      </div>

      {/* pending 倒计时提示 */}
      {isPending && secondsLeft !== null && (
        <span
          className="mt-1.5 text-[10px] flex items-center gap-1"
          style={{ color: theme.tokens.textMuted, opacity: 0.6, letterSpacing: '0.03em' }}
        >
          剩余 {secondsLeft}s
        </span>
      )}

      {/* cancelled 状态：底部 "重发" 按钮（仅 user 类消息可重发） */}
      {isCancelled && onResend && role === 'user' && (
        <button
          onClick={onResend}
          className="mt-1.5 flex items-center gap-1 text-[10px] transition-colors"
          style={{
            color: theme.tokens.primary,
            opacity: 0.8,
            letterSpacing: '0.03em',
          }}
        >
          <RotateCcw size={9} />
          重发
        </button>
      )}

      {timestamp && !isSystem && !isPending && !isCancelled && (
        <span
          className="mt-1.5 text-[10px]"
          style={{ color: theme.tokens.textMuted, opacity: 0.5, letterSpacing: '0.03em' }}
        >
          {timestamp.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      )}
    </motion.div>
  );
}
