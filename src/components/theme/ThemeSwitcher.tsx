'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Palette, Check } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { ThemeDefinition } from '@/types';

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setThemeById, availableThemes } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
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
    const width = 280;
    const estimatedHeight = 380;
    // 智能定位：避免溢出
    const left = Math.min(rect.left, window.innerWidth - width - 12);
    const top = Math.min(rect.bottom + 8, Math.max(8, window.innerHeight - estimatedHeight - 12));
    setDropdownPos({ top, left, width });
    setIsOpen(true);
  };

  const toggleMenu = () => {
    if (isOpen) setIsOpen(false);
    else openMenu();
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
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.22, ease: theme.motion.easing.entrance }}
            className="fixed z-50 overflow-hidden"
            style={{
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              backgroundColor: theme.tokens.surface,
              border: `1px solid ${theme.tokens.border}`,
              borderRadius: 'var(--radius-lg)',
              boxShadow: theme.shadows.lg,
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            }}
          >
            {/* 头部 */}
            <div
              style={{
                padding: '14px 16px 10px',
                borderBottom: `1px solid ${theme.tokens.borderSubtle}`,
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  color: theme.tokens.textMuted,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  fontFamily: theme.fonts.mono,
                }}
              >
                CHOOSE YOUR STYLE
              </div>
              <div
                style={{
                  fontSize: '14px',
                  color: theme.tokens.text,
                  marginTop: '4px',
                  fontFamily: theme.fonts.heading,
                  letterSpacing: '0.04em',
                }}
              >
                选择你的风格
              </div>
            </div>

            {/* 风格画廊 */}
            <div style={{ padding: '8px' }}>
              {Object.values(availableThemes).map((t, idx) => (
                <ThemeCard
                  key={t.id}
                  themeDef={t}
                  isActive={t.id === theme.id}
                  onSelect={() => { setThemeById(t.id); setIsOpen(false); }}
                  index={idx}
                />
              ))}
            </div>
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
        title="切换风格"
      >
        <Palette size={compact ? 18 : 14} />
        {!compact && <span>{theme.nameZh}</span>}
      </button>
      {typeof document !== 'undefined' && createPortal(dropdown, document.body)}
    </>
  );
}

// ===== 风格预览卡 =====
function ThemeCard({
  themeDef,
  isActive,
  onSelect,
  index,
}: {
  themeDef: ThemeDefinition;
  isActive: boolean;
  onSelect: () => void;
  index: number;
}) {
  const { theme: currentTheme } = useTheme();

  return (
    <motion.button
      onClick={onSelect}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.25,
        delay: Math.min(index * 0.04, 0.16),
        ease: currentTheme.motion.easing.entrance,
      }}
      style={{
        width: '100%',
        padding: '8px',
        backgroundColor: isActive
          ? currentTheme.tokens.primaryMuted
          : 'transparent',
        border: 'none',
        borderRadius: 'var(--radius-md)',
        cursor: 'pointer',
        fontFamily: 'inherit',
        display: 'flex',
        gap: '10px',
        alignItems: 'center',
        transition: 'background-color 0.15s ease',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        if (!isActive) e.currentTarget.style.backgroundColor = currentTheme.tokens.backgroundSecondary;
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
      }}
    >
      {/* 预览缩略图 — 真实渐变 + accent 点 */}
      <div
        style={{
          width: '44px',
          height: '44px',
          borderRadius: 'var(--radius-md)',
          background: themeDef.preview.gradient,
          flexShrink: 0,
          position: 'relative',
          overflow: 'hidden',
          border: `1px solid ${isActive ? themeDef.tokens.primary : 'transparent'}`,
          boxShadow: isActive ? `0 0 0 2px ${themeDef.tokens.primaryGlow}` : 'none',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        {/* accent 点 — 主题主色 */}
        <span
          style={{
            position: 'absolute',
            bottom: '6px',
            right: '6px',
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: themeDef.preview.accentDot,
            boxShadow: `0 0 8px ${themeDef.tokens.primaryGlow}`,
          }}
        />
      </div>

      {/* 名称 + 描述 — 用主题自己的字体 */}
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <div
          style={{
            fontSize: '14px',
            fontWeight: 500,
            color: isActive ? currentTheme.tokens.primary : currentTheme.tokens.text,
            fontFamily: themeDef.fonts.heading,
            letterSpacing: '0.04em',
            transition: 'color 0.15s ease',
          }}
        >
          {themeDef.nameZh}
        </div>
        <div
          style={{
            fontSize: '11.5px',
            color: currentTheme.tokens.textMuted,
            marginTop: '2px',
            fontFamily: themeDef.fonts.body,
            opacity: 0.85,
          }}
        >
          {themeDef.description}
        </div>
      </div>

      {/* 选中标记 */}
      {isActive && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          style={{
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            backgroundColor: currentTheme.tokens.primary,
            color: currentTheme.tokens.textInverse,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Check size={11} strokeWidth={3} />
        </motion.span>
      )}
    </motion.button>
  );
}
