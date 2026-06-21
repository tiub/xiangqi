'use client';

import React, { useState } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';

export function Input({
  className = '',
  style,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const { theme } = useTheme();
  const t = theme.components.input;
  const [focused, setFocused] = useState(false);

  return (
    <input
      className={`w-full outline-none transition-all ${className}`}
      style={{
        padding: '12px 16px',
        borderRadius: t.radius,
        backgroundColor: t.background,
        border: `1.5px solid ${focused ? t.borderFocus : t.border}`,
        color: t.text,
        fontSize: '15px',
        fontFamily: 'var(--font-body)',
        boxSizing: 'border-box',
        boxShadow: focused ? `0 0 0 3px ${theme.tokens.primaryGlow}` : 'none',
        ...style,
      }}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      {...props}
    />
  );
}
