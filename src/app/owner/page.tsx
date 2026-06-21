'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MessageCircle, User, Users, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { ProfilePanel } from '@/components/sidebar/ProfilePanel';
import { SelfTalkPanel } from '@/components/owner/SelfTalkPanel';
import { VisitorList, VisitorItem } from '@/components/visitor/VisitorList';
import { VisitorConversationDetail } from '@/components/visitor/VisitorConversationDetail';


type Mode = 'self-talk' | 'profile' | 'visitors';

export default function OwnerPage() {
  const { theme } = useTheme();
  const [showLogin, setShowLogin] = useState(true);
  const [isSetup, setIsSetup] = useState(false);
  const [mode, setMode] = useState<Mode>('self-talk');
  const [activeVisitor, setActiveVisitor] = useState<VisitorItem | null>(null);
  const [visitorRefreshKey, setVisitorRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const setupRes = await fetch('/api/setup');
        const setupData = await setupRes.json();
        if (!setupData.hasUsers) {
          setIsSetup(true);
          setShowLogin(true);
          return;
        }
        const authRes = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'check' }),
        });
        if (authRes.ok) {
          setShowLogin(false);
        } else {
          setShowLogin(true);
        }
      } catch {
        setShowLogin(true);
      }
    }
    checkAuth();
  }, []);

  const handleLogin = useCallback(async (username: string, password: string) => {
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username, password }),
      });
      if (res.ok) {
        setShowLogin(false);
        setIsSetup(false);
      } else {
        setError('用户名或密码错误');
      }
    } catch {
      setError('网络错误，请重试');
    }
  }, []);

  const handleSetup = useCallback(async (username: string, password: string) => {
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        setShowLogin(false);
        setIsSetup(false);
      } else {
        const data = await res.json().catch(() => ({ error: '设置失败' }));
        setError(data.error || '设置失败');
      }
    } catch {
      setError('网络错误，请重试');
    }
  }, []);

  if (showLogin) {
    return (
      <LoginForm
        onLogin={handleLogin}
        onSetup={handleSetup}
        isSetup={isSetup}
        error={error}
      />
    );
  }

  const navItems: { key: Mode; label: string; icon: React.ReactNode }[] = [
    { key: 'self-talk', label: '自我对话', icon: <MessageCircle size={20} /> },
    { key: 'profile', label: '我的画像', icon: <User size={20} /> },
    { key: 'visitors', label: '访客', icon: <Users size={20} /> },
  ];

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{
        backgroundColor: theme.tokens.background,
        color: theme.tokens.text,
        fontFamily: theme.fonts.body,
      }}
    >
      {/* 左侧导航边栏 */}
      <aside
        className="flex w-[80px] flex-shrink-0 flex-col items-center"
        style={{
          borderRight: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surface,
        }}
      >
        <div className="flex h-[72px] w-full items-center justify-center">
          <Sparkles size={24} style={{ color: theme.tokens.primary }} />
        </div>

        <nav className="flex w-full flex-1 flex-col items-center gap-1.5 px-2.5 py-4">
          {navItems.map((item) => {
            const active = mode === item.key;
            return (
              <button
                key={item.key}
                onClick={() => { setMode(item.key); if (item.key !== 'visitors') setActiveVisitor(null); }}
                className="group relative flex w-full flex-col items-center gap-1.5 rounded-xl py-3.5 transition-all duration-200"
                style={{
                  backgroundColor: active ? theme.tokens.primaryMuted : 'transparent',
                  color: active ? theme.tokens.primary : theme.tokens.textMuted,
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
                    const icon = e.currentTarget.querySelector('svg') as SVGSVGElement | null;
                    if (icon) icon.style.transform = 'scale(1.12)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    const icon = e.currentTarget.querySelector('svg') as SVGSVGElement | null;
                    if (icon) icon.style.transform = 'scale(1)';
                  }
                }}
              >
                <span style={{ transition: 'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>{item.icon}</span>
                <span className="text-[10px] font-medium" style={{ letterSpacing: '0.03em' }}>{item.label}</span>
                {active && (
                  <motion.div
                    layoutId="owner-nav-indicator"
                    className="absolute left-0 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-r-full"
                    style={{ backgroundColor: theme.tokens.primary }}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex w-full flex-col items-center gap-3 border-t px-2.5 py-5" style={{ borderColor: theme.tokens.border }}>
          <ThemeSwitcher compact />
        </div>
      </aside>

      {/* 主工作区 */}
      <main className="relative flex flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {mode === 'self-talk' && (
            <motion.section
              key="self-talk"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
              className="flex h-full w-full"
            >
              <SelfTalkPanel onError={setError} />
            </motion.section>
          )}

          {mode === 'profile' && (
            <motion.section
              key="profile"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
              className="h-full w-full overflow-y-auto"
            >
              <div className="mx-auto max-w-3xl px-10 py-12">
                <div className="mb-10 flex items-end justify-between">
                  <h1
                    className="text-[28px] font-semibold"
                    style={{
                      color: theme.tokens.text,
                      letterSpacing: '-0.02em',
                      lineHeight: 1.2,
                    }}
                  >
                    我的画像
                  </h1>
                  <span
                    className="text-[13px]"
                    style={{
                      color: theme.tokens.textMuted,
                      letterSpacing: '0.04em',
                    }}
                  >
                    AI 对我的理解
                  </span>
                </div>
                <ProfilePanel userId="" onTalkAbout={() => setMode('self-talk')} />
              </div>
            </motion.section>
          )}

          {mode === 'visitors' && (
            <motion.section
              key="visitors"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
              className="flex h-full w-full"
            >
              <VisitorsWorkspace
                activeVisitor={activeVisitor}
                onSelectVisitor={setActiveVisitor}
                onVisitorUpdate={() => setVisitorRefreshKey(k => k + 1)}
                refreshKey={visitorRefreshKey}
              />
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {error && (
        <div
          onClick={() => setError(null)}
          className="fixed bottom-6 right-6 z-[999] cursor-pointer text-sm"
          style={{
            padding: '12px 20px',
            backgroundColor: theme.tokens.surface,
            border: `1px solid ${theme.tokens.border}`,
            borderRadius: 'var(--radius-md)',
            color: theme.tokens.text,
            boxShadow: theme.shadows.lg,
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}

// ====== 访客工作区 ======

function VisitorsWorkspace({
  activeVisitor,
  onSelectVisitor,
  onVisitorUpdate,
  refreshKey,
}: {
  activeVisitor: VisitorItem | null;
  onSelectVisitor: (v: VisitorItem | null) => void;
  onVisitorUpdate: () => void;
  refreshKey: number;
}) {
  const { theme } = useTheme();

  return (
    <>
      <div
        className="flex h-full w-[280px] flex-shrink-0 flex-col"
        style={{
          borderRight: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surface,
        }}
      >
        <div
          className="px-4 py-3.5 text-sm font-medium"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            color: theme.tokens.text,
            letterSpacing: '0.03em',
          }}
        >
          访客列表
        </div>
        <div className="flex-1 overflow-y-auto">
          <VisitorList onSelect={onSelectVisitor} refreshKey={refreshKey} />
        </div>
      </div>
      <div
        className="flex flex-1 overflow-hidden"
        style={{ backgroundColor: theme.tokens.backgroundSecondary }}
      >
        {activeVisitor && activeVisitor.latestConversationId ? (
          <VisitorConversationDetail
            conversationId={activeVisitor.latestConversationId}
            visitorLabel={activeVisitor.label}
            initialIsOwnerInControl={activeVisitor.isOwnerInControl}
            onBack={() => onSelectVisitor(null)}
            onUpdate={onVisitorUpdate}
          />
        ) : (
          <div
            className="flex flex-1 items-center justify-center text-sm"
            style={{ color: theme.tokens.textMuted }}
          >
            从左侧选择一个访客查看对话
          </div>
        )}
      </div>
    </>
  );
}

// ====== LoginForm 内联组件 ======

function LoginForm({
  onLogin,
  onSetup,
  isSetup,
  error,
}: {
  onLogin: (u: string, p: string) => void;
  onSetup: (u: string, p: string) => void;
  isSetup: boolean;
  error: string | null;
}) {
  const { theme } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!username.trim() || !password.trim()) return;
    setLoading(true);
    try {
      if (isSetup) await onSetup(username.trim(), password.trim());
      else await onLogin(username.trim(), password.trim());
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSubmit();
  };

  const titleChars = '相期'.split('');

  return (
    <div
      className="flex h-screen items-center justify-center px-4"
      style={{
        backgroundColor: theme.tokens.background,
        fontFamily: theme.fonts.body,
      }}
    >
      {/* 背景装饰 */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute -left-[15%] -top-[15%] h-[50vh] w-[50vh] rounded-full opacity-20 blur-[100px]"
          style={{ background: `radial-gradient(circle, ${theme.tokens.primary} 0%, transparent 70%)` }}
        />
        <div
          className="absolute -right-[10%] bottom-[10%] h-[40vh] w-[40vh] rounded-full opacity-15 blur-[80px]"
          style={{ background: `radial-gradient(circle, ${theme.tokens.primary} 0%, transparent 70%)` }}
        />
      </div>

      <div
        className="w-full max-w-[380px] p-10 sm:p-12"
        style={{
          backgroundColor: theme.tokens.surface,
          borderRadius: 'var(--radius-xl)',
          border: `1px solid ${theme.tokens.border}`,
          boxShadow: `${theme.shadows.lg}, 0 0 80px rgba(0,0,0,0.04)`,
        }}
      >
        <div className="mb-3 flex items-center justify-center gap-1.5">
          {titleChars.map((char, i) => (
            <span
              key={i}
              className="text-[32px] font-bold"
              style={{
                color: theme.tokens.text,
                letterSpacing: '4px',
                animation: `fade-in-up 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) ${0.1 + i * 0.18}s both`,
                opacity: 0,
              }}
            >
              {char}
            </span>
          ))}
        </div>
        <p
          className="mb-10 text-center text-[13px]"
          style={{
            color: theme.tokens.textMuted,
            letterSpacing: '0.06em',
            animation: 'fade-in-up 0.5s ease-out 0.5s both',
            opacity: 0,
          }}
        >
          {isSetup ? '首次使用，请创建你的账户' : '欢迎回来'}
        </p>

        <div className="flex flex-col gap-5">
          <input
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="用户名"
            onKeyDown={handleKeyDown}
            disabled={loading}
            autoFocus
            style={{
              padding: '12px 16px',
              borderRadius: theme.components.input.radius,
              border: `1.5px solid ${focusedField === 'username' ? theme.components.input.borderFocus : theme.components.input.border}`,
              backgroundColor: theme.components.input.background,
              color: theme.components.input.text,
              fontSize: '15px',
              outline: 'none',
              fontFamily: 'var(--font-body)',
              boxSizing: 'border-box',
              width: '100%',
              boxShadow: focusedField === 'username' ? `0 0 0 3px ${theme.tokens.primaryGlow}` : 'none',
              transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
            }}
            onFocus={() => setFocusedField('username')}
            onBlur={() => setFocusedField(null)}
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="密码"
            onKeyDown={handleKeyDown}
            disabled={loading}
            style={{
              padding: '12px 16px',
              borderRadius: theme.components.input.radius,
              border: `1.5px solid ${focusedField === 'password' ? theme.components.input.borderFocus : theme.components.input.border}`,
              backgroundColor: theme.components.input.background,
              color: theme.components.input.text,
              fontSize: '15px',
              outline: 'none',
              fontFamily: 'var(--font-body)',
              boxSizing: 'border-box',
              width: '100%',
              boxShadow: focusedField === 'password' ? `0 0 0 3px ${theme.tokens.primaryGlow}` : 'none',
              transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
            }}
            onFocus={() => setFocusedField('password')}
            onBlur={() => setFocusedField(null)}
          />
          {error && (
            <div className="text-center text-xs" style={{ color: theme.tokens.danger }}>{error}</div>
          )}
          <button
            onClick={handleSubmit}
            disabled={loading || !username.trim() || !password.trim()}
            className="mt-2 w-full py-3.5 text-[15px] font-semibold transition-all disabled:cursor-not-allowed"
            style={{
              borderRadius: theme.components.button.radius,
              background: loading || !username.trim() || !password.trim()
                ? theme.tokens.border
                : (theme.components.button.primary.background as string),
              color: loading || !username.trim() || !password.trim()
                ? theme.tokens.textMuted
                : theme.components.button.primary.text,
              boxShadow: loading || !username.trim() || !password.trim()
                ? 'none'
                : (theme.components.button.primary.shadow ?? 'none'),
              letterSpacing: '0.03em',
            }}
            onMouseEnter={(e) => {
              if (!loading && username.trim() && password.trim()) {
                e.currentTarget.style.backgroundColor = theme.components.button.primary.hoverBackground;
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = loading || !username.trim() || !password.trim()
                ? theme.tokens.border
                : theme.components.button.primary.background;
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = 'none';
            }}
            onMouseDown={(e) => {
              if (!loading && username.trim() && password.trim()) {
                e.currentTarget.style.transform = 'scale(0.98)';
              }
            }}
            onMouseUp={(e) => {
              if (!loading && username.trim() && password.trim()) {
                e.currentTarget.style.transform = 'translateY(-1px)';
              }
            }}
          >
            {loading ? '...' : isSetup ? '创建并进入' : '进入'}
          </button>
        </div>
      </div>
    </div>
  );
}
