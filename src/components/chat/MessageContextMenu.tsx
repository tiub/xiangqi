'use client';

import React, { useEffect, useRef, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';

export interface ContextMenuItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

interface MessageContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

/**
 * 消息右键菜单 — 通过 portal 渲染到 body，避免被气泡的 stacking context 压住。
 * 边界自适应、点击外部/Escape/滚动/失焦自动关闭。
 */
export function MessageContextMenu({ x, y, items, onClose }: MessageContextMenuProps) {
  const { theme } = useTheme();
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });

  // 边界自适应：超出视口则回缩
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let nx = x;
    let ny = y;
    if (nx + rect.width > window.innerWidth - 8) nx = window.innerWidth - rect.width - 8;
    if (ny + rect.height > window.innerHeight - 8) ny = window.innerHeight - rect.height - 8;
    if (nx < 8) nx = 8;
    if (ny < 8) ny = 8;
    setPos({ x: nx, y: ny });
  }, [x, y]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();
    const handleBlur = () => onClose();
    document.addEventListener('mousedown', handleClick, true);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('mousedown', handleClick, true);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [onClose]);

  if (items.length === 0) return null;

  return createPortal(
    <motion.div
      ref={menuRef}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.14, ease: theme.motion.easing.entrance }}
      style={{
        position: 'fixed',
        left: pos.x,
        top: pos.y,
        zIndex: 9999,
        minWidth: '156px',
        padding: '4px',
        backgroundColor: theme.tokens.surfaceElevated,
        border: `1px solid ${theme.tokens.border}`,
        borderRadius: '12px',
        boxShadow: theme.shadows.lg,
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      }}
    >
      {items.map((item) => (
        <button
          key={item.key}
          onClick={() => { item.onClick(); onClose(); }}
          className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors"
          style={{
            color: item.danger ? theme.tokens.danger : theme.tokens.text,
            borderRadius: '8px',
            fontFamily: 'var(--font-body)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          {item.icon && (
            <span className="flex flex-shrink-0 items-center" style={{ opacity: 0.8 }}>
              {item.icon}
            </span>
          )}
          <span>{item.label}</span>
        </button>
      ))}
    </motion.div>,
    document.body
  );
}
