'use client';

import React, { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageBubble, type MessageBubbleProps } from './MessageBubble';
import { TypingIndicator } from './TypingIndicator';
import type { Message } from '@/types';

interface MessageListProps {
  messages: Array<Message & { isDraft?: boolean }>;
  emptyHint?: string;
  viewerRole?: 'user' | 'owner_override';
  isTyping?: boolean;
  typingText?: string;
  // 主人预览窗口交互
  onCancelMessage?: (messageId: string) => void;
  onResendMessage?: (messageId: string) => void;
}

export function MessageList({
  messages,
  emptyHint = '开始一段对话吧',
  viewerRole,
  isTyping = false,
  typingText,
  onCancelMessage,
  onResendMessage,
}: MessageListProps) {
  const { theme } = useTheme();
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isTyping]);

  return (
    <div
      ref={containerRef}
      className="flex flex-1 flex-col overflow-y-auto"
      style={{
        backgroundColor: 'transparent',
        scrollBehavior: 'smooth',
      }}
    >
      <div className="mx-auto flex w-full max-w-[880px] flex-col px-6 py-8 sm:px-10 xl:max-w-[960px] 2xl:max-w-[1040px]">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: theme.motion.easing.entrance }}
            className="flex flex-1 flex-col items-center justify-center gap-6 py-20 text-center"
          >
            {/* 优雅的空状态 — 呼吸的光晕 */}
            <div className="relative flex items-center justify-center" style={{ width: '72px', height: '72px' }}>
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundColor: theme.tokens.primaryMuted,
                  animation: 'breathe 4s ease-in-out infinite',
                }}
              />
              <div
                className="absolute rounded-full"
                style={{
                  inset: '12px',
                  backgroundColor: theme.tokens.primary,
                  opacity: 0.15,
                  animation: 'breathe 4s ease-in-out infinite reverse',
                }}
              />
              <motion.span
                className="relative text-2xl"
                style={{ color: theme.tokens.primary, opacity: 0.8 }}
                animate={{ y: [0, -3, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              >
                ✦
              </motion.span>
            </div>
            <span
              className="text-[14px]"
              style={{
                color: theme.tokens.textMuted,
                letterSpacing: '0.04em',
                lineHeight: 1.8,
                maxWidth: '320px',
              }}
            >
              {emptyHint}
            </span>
          </motion.div>
        )}

        {messages.map((msg, index) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              delay: Math.min(index * 0.03, 0.2),
              ease: theme.motion.easing.entrance,
            }}
          >
            <MessageBubble
              role={msg.role as MessageBubbleProps['role']}
              content={msg.content}
              isDraft={msg.isDraft}
              status={(msg as any).status as MessageBubbleProps['status']}
              revealAt={(msg as any).revealAt ? new Date((msg as any).revealAt) : null}
              onCancel={onCancelMessage ? () => onCancelMessage(msg.id) : undefined}
              onResend={onResendMessage ? () => onResendMessage(msg.id) : undefined}
              timestamp={new Date(msg.createdAt)}
              viewerRole={viewerRole}
            />
          </motion.div>
        ))}

        {isTyping && <TypingIndicator text={typingText} />}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
