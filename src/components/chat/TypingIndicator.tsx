'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';

interface TypingIndicatorProps {
  text?: string;
}

/**
 * 纯文字版"正在输入"提示 — 不用三个点的呼吸气泡。
 * 真人聊天时对方不会显示"对方正在输入..."的气泡，
 * 但会显示一个轻量的文字提示，作为"我看到消息了，在想"的可感知反馈。
 */
export function TypingIndicator({ text = '对方正在输入' }: TypingIndicatorProps) {
  const { theme } = useTheme();

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
        className="flex items-center gap-2 py-3"
        style={{
          alignSelf: 'flex-start',
        }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{
            backgroundColor: theme.tokens.primary,
            opacity: 0.5,
            animation: 'breathe 2.4s ease-in-out infinite',
          }}
        />
        <span
          className="text-[12px]"
          style={{
            color: theme.tokens.textMuted,
            letterSpacing: '0.06em',
            opacity: 0.7,
            fontFamily: theme.fonts.body,
          }}
        >
          {text}
        </span>
      </motion.div>
    </AnimatePresence>
  );
}
