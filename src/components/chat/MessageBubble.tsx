'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';

export interface MessageBubbleProps {
  role: 'user' | 'assistant' | 'avatar' | 'owner_override' | 'system';
  content: string;
  isDraft?: boolean;
  timestamp?: Date;
  viewerRole?: 'user' | 'owner_override';
}

export function MessageBubble({ role, content, isDraft, timestamp, viewerRole = 'user' }: MessageBubbleProps) {
  const { theme } = useTheme();
  const mt = theme.components.message;

  const isSystem = role === 'system';

  // AI 分身就是主人本人，视觉上不区分 avatar / owner_override
  // 后台视角：avatar + owner_override + assistant 都是"我"（右侧）
  // 访客视角：user 是"我"（右侧），avatar + owner_override + assistant 都是"对方"（左侧）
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
          backgroundColor: variant.background,
          color: variant.text,
          border: variant.border ?? 'none',
          boxShadow: isDraft ? 'none' : (variant.shadow ?? 'none'),
          opacity: isDraft ? 0.5 : 1,
          outline: isDraft ? `1px dashed ${theme.tokens.border}` : 'none',
          outlineOffset: isDraft ? '3px' : 0,
          wordBreak: 'break-word',
          fontFamily: 'var(--font-body)',
          lineHeight: 1.65,
          letterSpacing: '0.01em',
        }}
      >
        {content}
      </div>
      {timestamp && !isSystem && (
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
