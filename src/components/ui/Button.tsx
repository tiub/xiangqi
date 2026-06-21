'use client';

import React, { useState } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  style,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const { theme } = useTheme();
  const t = theme.components.button;
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const variantTokens = t[variant];

  const sizeStyles: Record<string, React.CSSProperties> = {
    sm: { padding: '6px 12px', fontSize: '13px' },
    md: { padding: '10px 18px', fontSize: '14px' },
    lg: { padding: '12px 24px', fontSize: '15px' },
  };

  return (
    <button
      className={`font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      disabled={disabled}
      style={{
        borderRadius: t.radius,
        backgroundColor: isHovered && !disabled ? variantTokens.hoverBackground : variantTokens.background,
        color: variantTokens.text,
        border: variantTokens.border ?? 'none',
        boxShadow: isHovered && !disabled
          ? `${variantTokens.shadow ?? 'none'}, 0 4px 12px rgba(0,0,0,0.08)`
          : (variantTokens.shadow ?? 'none'),
        fontFamily: 'var(--font-body)',
        transform: isPressed && !disabled ? 'scale(0.98)' : isHovered && !disabled ? 'translateY(-1px)' : 'none',
        ...sizeStyles[size],
        ...style,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); setIsPressed(false); }}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      {...props}
    >
      {children}
    </button>
  );
}
