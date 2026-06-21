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

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
      className="flex w-full flex-col"
      style={{ alignItems: isMe ? 'flex-end' : 'flex-start', marginBottom: '14px' }}
    >
      <div
        className="relative text-[15px] leading-relaxed"
        style={{
          maxWidth: mt.maxWidth,
          padding: isSystem ? '4px 12px' : '12px 16px',
          borderRadius: isSystem ? '9999px' : mt.radius,
          backgroundColor: variant.background,
          color: variant.text,
          border: variant.border ?? 'none',
          boxShadow: isDraft ? 'none' : (variant.shadow ?? 'none'),
          opacity: isDraft ? 0.55 : 1,
          outline: isDraft ? `1px dashed ${theme.tokens.border}` : 'none',
          outlineOffset: isDraft ? '2px' : 0,
          wordBreak: 'break-word',
          fontFamily: 'var(--font-body)',
        }}
      >
        {content}
      </div>
      {timestamp && !isSystem && (
        <span
          className="mt-1 text-[11px]"
          style={{ color: theme.tokens.textMuted, opacity: 0.7 }}
        >
          {timestamp.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      )}
    </motion.div>
  );
}
