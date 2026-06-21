'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ThemeDefinition } from '@/types';
import { getTheme, themes } from './themes';

interface ThemeContextValue {
  theme: ThemeDefinition;
  setThemeById: (id: string) => void;
  availableThemes: typeof themes;
  isTransitioning: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function setCssVariables(theme: ThemeDefinition) {
  const root = document.documentElement;
  const t = theme.tokens;

  root.style.setProperty('--color-background', t.background);
  root.style.setProperty('--color-background-secondary', t.backgroundSecondary);
  root.style.setProperty('--color-surface', t.surface);
  root.style.setProperty('--color-surface-elevated', t.surfaceElevated);
  root.style.setProperty('--color-surface-overlay', t.surfaceOverlay);
  root.style.setProperty('--color-primary', t.primary);
  root.style.setProperty('--color-primary-muted', t.primaryMuted);
  root.style.setProperty('--color-primary-glow', t.primaryGlow);
  root.style.setProperty('--color-text', t.text);
  root.style.setProperty('--color-text-muted', t.textMuted);
  root.style.setProperty('--color-text-inverse', t.textInverse);
  root.style.setProperty('--color-border', t.border);
  root.style.setProperty('--color-border-subtle', t.borderSubtle);
  root.style.setProperty('--color-danger', t.danger);
  root.style.setProperty('--color-success', t.success);

  root.style.setProperty('--font-heading', theme.fonts.heading);
  root.style.setProperty('--font-body', theme.fonts.body);
  root.style.setProperty('--font-mono', theme.fonts.mono);

  root.style.setProperty('--radius-sm', theme.radii.sm);
  root.style.setProperty('--radius-md', theme.radii.md);
  root.style.setProperty('--radius-lg', theme.radii.lg);
  root.style.setProperty('--radius-xl', theme.radii.xl);
  root.style.setProperty('--radius-full', theme.radii.full);

  root.style.setProperty('--shadow-sm', theme.shadows.sm);
  root.style.setProperty('--shadow-md', theme.shadows.md);
  root.style.setProperty('--shadow-lg', theme.shadows.lg);
  root.style.setProperty('--shadow-glow', theme.shadows.glow);
  root.style.setProperty('--shadow-inset', theme.shadows.inset);

  root.style.setProperty('--motion-fast', theme.motion.fast);
  root.style.setProperty('--motion-normal', theme.motion.normal);
  root.style.setProperty('--motion-slow', theme.motion.slow);
  root.style.setProperty('--motion-spring', theme.motion.spring);
}

export function ThemeProvider({
  children,
  defaultThemeId,
}: {
  children: React.ReactNode;
  defaultThemeId?: string;
}) {
  const [themeId, setThemeId] = useState(defaultThemeId || 'morning-light');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const theme = useMemo(() => getTheme(themeId), [themeId]);

  useEffect(() => {
    setCssVariables(theme);
  }, [theme]);

  const setThemeById = useCallback((id: string) => {
    if (!themes[id] || id === themeId) return;
    setIsTransitioning(true);
    setThemeId(id);
    window.setTimeout(() => setIsTransitioning(false), 500);
  }, [themeId]);

  const Ambient = theme.AmbientBackground;

  return (
    <ThemeContext.Provider
      value={{ theme, setThemeById, availableThemes: themes, isTransitioning }}
    >
      <div
        className="min-h-full"
        style={{
          backgroundColor: theme.tokens.background,
          color: theme.tokens.text,
          fontFamily: theme.fonts.body,
        }}
      >
        <AnimatePresence mode="wait">
          {Ambient && (
            <motion.div
              key={`bg-${theme.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <Ambient />
            </motion.div>
          )}
        </AnimatePresence>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
