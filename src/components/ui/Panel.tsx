'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';

interface PanelProps {
  children: React.ReactNode;
  isOpen: boolean;
  onClose?: () => void;
  position?: 'left' | 'right';
  width?: string;
}

export function Panel({ children, isOpen, onClose, position = 'right', width = '360px' }: PanelProps) {
  const { theme } = useTheme();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-40"
            style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
          />
          <motion.div
            initial={{ x: position === 'right' ? '100%' : '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: position === 'right' ? '100%' : '-100%' }}
            transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
            className="fixed top-0 bottom-0 z-50 overflow-y-auto"
            style={{
              [position]: 0,
              width,
              backgroundColor: theme.tokens.surface,
              borderLeft: position === 'right' ? `1px solid ${theme.tokens.border}` : undefined,
              borderRight: position === 'left' ? `1px solid ${theme.tokens.border}` : undefined,
              boxShadow: theme.shadows.lg,
            }}
          >
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
