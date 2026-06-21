'use client';

import React, { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageBubble, type MessageBubbleProps } from './MessageBubble';
import { TypingIndicator } from './TypingIndicator';
import type { Message } from '@/types';

interface MessageListProps {
  messages: Array<Message & { isDraft?: boolean }>;
  isTyping: boolean;
  emptyHint?: string;
  viewerRole?: 'user' | 'owner_override';
}

export function MessageList({ messages, isTyping, emptyHint = '开始一段对话吧', viewerRole }: MessageListProps) {
  const { theme } = useTheme();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div
      className="flex flex-1 flex-col overflow-y-auto px-8 py-8"
      style={{
        backgroundColor: 'transparent',
        scrollBehavior: 'smooth',
      }}
    >
      {messages.length === 0 && !isTyping && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-1 flex-col items-center justify-center gap-4 text-center"
        >
          {/* 优雅的空状态图标 */}
          <div
            className="relative flex items-center justify-center"
            style={{ width: '80px', height: '80px' }}
          >
            <div
              className="absolute inset-0 rounded-full"
              style={{
                backgroundColor: theme.tokens.primaryMuted,
                animation: 'pulse-glow 3s ease-in-out infinite',
              }}
            />
            <motion.span
              className="relative text-3xl"
              style={{ color: theme.tokens.primary }}
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            >
              ✦
            </motion.span>
          </div>
          <span
            className="text-sm"
            style={{
              color: theme.tokens.textMuted,
              letterSpacing: '0.03em',
            }}
          >
            {emptyHint}
          </span>
        </motion.div>
      )}

      {messages.map((msg, index) => (
        <motion.div
          key={msg.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.35,
            delay: Math.min(index * 0.04, 0.3),
            ease: theme.motion.easing.entrance,
          }}
        >
          <MessageBubble
            role={msg.role as MessageBubbleProps['role']}
            content={msg.content}
            isDraft={msg.isDraft}
            timestamp={new Date(msg.createdAt)}
            viewerRole={viewerRole}
          />
        </motion.div>
      ))}

      {isTyping && <TypingIndicator />}

      <div ref={bottomRef} />
    </div>
  );
}
