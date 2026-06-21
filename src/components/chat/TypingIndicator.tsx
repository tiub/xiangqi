'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';

export function TypingIndicator() {
  const { theme } = useTheme();
  const mt = theme.components.message;

  const dotColors = [
    theme.tokens.primary,
    theme.tokens.textMuted,
    theme.tokens.border,
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-3 flex w-fit items-center gap-1.5 self-start"
      style={{
        padding: '14px 18px',
        backgroundColor: mt.ai.background,
        border: mt.ai.border ?? 'none',
        borderRadius: mt.radius,
        boxShadow: mt.ai.shadow ?? 'none',
      }}
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="block rounded-full"
          style={{
            width: '6px',
            height: '6px',
            backgroundColor: dotColors[i],
          }}
          animate={{
            scale: [0.6, 1, 0.6],
            opacity: [0.3, 1, 0.3],
          }}
          transition={{
            duration: 1.2,
            repeat: Infinity,
            delay: i * 0.2,
            ease: 'easeInOut',
          }}
        />
      ))}
    </motion.div>
  );
}
