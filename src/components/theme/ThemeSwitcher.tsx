'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Palette } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setThemeById, availableThemes } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const openMenu = () => {
    if (!buttonRef.current || typeof window === 'undefined') return;
    const rect = buttonRef.current.getBoundingClientRect();
    const estimatedHeight = 220;
    if (compact) {
      const top = Math.min(rect.top, Math.max(8, window.innerHeight - estimatedHeight));
      setDropdownPos({ top, left: rect.right + 8 });
    } else {
      setDropdownPos({ top: rect.bottom + 8, left: rect.left });
    }
    setIsOpen(true);
  };

  const toggleMenu = () => {
    if (isOpen) {
      setIsOpen(false);
    } else {
      openMenu();
    }
  };

  const dropdown = (
    <AnimatePresence>
      {isOpen && dropdownPos && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, x: compact ? -8 : 0, y: compact ? 0 : -8, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: compact ? -8 : 0, y: compact ? 0 : -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: theme.motion.easing.entrance }}
            className="fixed z-50 min-w-[220px] overflow-hidden p-2"
            style={{
              top: dropdownPos.top,
              left: dropdownPos.left,
              backgroundColor: theme.tokens.surface,
              border: `1px solid ${theme.tokens.border}`,
              borderRadius: 'var(--radius-lg)',
              boxShadow: theme.shadows.lg,
            }}
          >
            <div className="px-2 pb-1.5 pt-1 text-xs font-medium" style={{ color: theme.tokens.textMuted }}>
              选择风格
            </div>
            {Object.values(availableThemes).map((t) => (
              <button
                key={t.id}
                onClick={() => { setThemeById(t.id); setIsOpen(false); }}
                className="flex w-full items-center gap-3 px-2.5 py-2 text-left transition-colors"
                style={{
                  backgroundColor: t.id === theme.id ? t.tokens.primaryMuted : 'transparent',
                  borderRadius: 'var(--radius-md)',
                  color: t.tokens.text,
                  fontFamily: theme.fonts.body,
                }}
                onMouseEnter={(e) => {
                  if (t.id !== theme.id) e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
                }}
                onMouseLeave={(e) => {
                  if (t.id !== theme.id) e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <span
                  className="h-5 w-5 flex-shrink-0 rounded-full border"
                  style={{
                    background: t.preview.gradient,
                    borderColor: t.id === theme.id ? t.tokens.primary : theme.tokens.border,
                    boxShadow: t.id === theme.id ? `0 0 0 2px ${t.tokens.primaryGlow}` : 'none',
                  }}
                />
                <div className="flex-1">
                  <div className="text-sm font-medium">{t.nameZh}</div>
                  <div className="text-xs" style={{ color: theme.tokens.textMuted }}>{t.description}</div>
                </div>
                {t.id === theme.id && (
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.tokens.primary }} />
                )}
              </button>
            ))}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <button
        ref={buttonRef}
        onClick={toggleMenu}
        className={`flex items-center text-sm transition-colors ${compact ? 'justify-center' : 'gap-2 px-3 py-1.5'}`}
        style={{
          backgroundColor: 'transparent',
          border: `1px solid ${theme.tokens.border}`,
          borderRadius: 'var(--radius-md)',
          color: theme.tokens.textMuted,
          fontFamily: 'var(--font-body)',
          width: compact ? '36px' : 'auto',
          height: compact ? '36px' : 'auto',
          padding: compact ? '0' : undefined,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = theme.tokens.primary;
          e.currentTarget.style.color = theme.tokens.text;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = theme.tokens.border;
          e.currentTarget.style.color = theme.tokens.textMuted;
        }}
        title="切换主题"
      >
        <Palette size={compact ? 18 : 14} />
        {!compact && <span>{theme.nameZh}</span>}
      </button>
      {typeof document !== 'undefined' && createPortal(dropdown, document.body)}
    </>
  );
}
