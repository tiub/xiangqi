'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MessageCircle, User, Users, PanelLeftClose, PanelLeftOpen, Mail, Smile } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { ProfilePanel } from '@/components/sidebar/ProfilePanel';
import { SelfTalkPanel } from '@/components/owner/SelfTalkPanel';
import { StickerManager } from '@/components/owner/StickerManager';
import { VisitorList, VisitorItem } from '@/components/visitor/VisitorList';
import { VisitorConversationDetail } from '@/components/visitor/VisitorConversationDetail';

type Mode = 'self-talk' | 'profile' | 'visitors' | 'stickers';

// localStorage 键 — 持久化后台页面状态，刷新后保持原位
const STORAGE_KEYS = {
  mode: 'xiangqi_owner_mode',
  activeVisitorId: 'xiangqi_owner_active_visitor_id',
  sidebarCollapsed: 'xiangqi_owner_sidebar_collapsed',
  pinnedVisitors: 'xiangqi_owner_pinned_visitors',
  hiddenVisitors: 'xiangqi_owner_hidden_visitors',
  seen: 'xiangqi_owner_seen', // { [visitorId]: lastSeenMs }
};

// 气泡自动消失时间（无 hover/点击交互时）
const BUBBLE_AUTO_DISMISS_MS = 6000;

// 读取 localStorage JSON 数组
function readList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(x => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

// 写入 localStorage JSON 数组
function writeList(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
}

// 读取 localStorage JSON 对象
function readMap<T = Record<string, number>>(key: string): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {} as T;
    return JSON.parse(raw) as T;
  } catch {
    return {} as T;
  }
}

// 写入 localStorage JSON 对象
function writeMap<T = Record<string, number>>(key: string, map: T) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {}
}

export default function OwnerPage() {
  const { theme } = useTheme();
  const [showLogin, setShowLogin] = useState(true);
  const [isSetup, setIsSetup] = useState(false);
  const [mode, setMode] = useState<Mode>('self-talk');
  const [activeVisitor, setActiveVisitor] = useState<VisitorItem | null>(null);
  const [visitorRefreshKey, setVisitorRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // 当前登录主人 ID — 用于 StickerManager 清 picker 缓存
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null);
  // 标记是否已挂载，避免挂载时的 effect 把 localStorage 的值清掉
  const ownerMounted = useRef(false);

  // 启动时从 localStorage 恢复 mode
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem(STORAGE_KEYS.mode);
      if (savedMode && ['self-talk', 'profile', 'visitors', 'stickers'].includes(savedMode)) {
        setMode(savedMode as Mode);
      }
    } catch {}
  }, []);

  // mode 变化时写回
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.mode, mode);
    } catch {}
  }, [mode]);

  // activeVisitor 变化时只记 id，刷新后由访客列表重新匹配
  // 首次挂载时不写 — 防止把 localStorage 里的 id 在恢复前清掉
  useEffect(() => {
    if (!ownerMounted.current) {
      ownerMounted.current = true;
      return;
    }
    try {
      if (activeVisitor) {
        localStorage.setItem(STORAGE_KEYS.activeVisitorId, activeVisitor.id);
      } else {
        localStorage.removeItem(STORAGE_KEYS.activeVisitorId);
      }
    } catch {}
  }, [activeVisitor]);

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
          const data = await authRes.json();
          setOwnerUserId(data.user?.id ?? null);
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
        const data = await res.json();
        setOwnerUserId(data.user?.id ?? null);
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
        const data = await res.json();
        setOwnerUserId(data.user?.id ?? null);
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
    { key: 'self-talk', label: '自我对话', icon: <MessageCircle size={15} /> },
    { key: 'profile', label: '我的画像', icon: <User size={15} /> },
    { key: 'visitors', label: '访客', icon: <Users size={15} /> },
    { key: 'stickers', label: '表情包', icon: <Smile size={15} /> },
  ];

  return (
    <div
      className="flex h-screen flex-col overflow-hidden"
      style={{
        backgroundColor: theme.tokens.background,
        color: theme.tokens.text,
        fontFamily: theme.fonts.body,
      }}
    >
      {/* 顶部栏 — 极简，居中tabs + 右侧主题切换 */}
      <header
        className="flex flex-shrink-0 items-center justify-between px-6"
        style={{
          height: '56px',
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surfaceOverlay,
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        }}
      >
        {/* 左侧 Logo */}
        <div className="flex w-[120px] items-center">
          <span
            className="text-[18px] font-semibold"
            style={{
              color: theme.tokens.text,
              letterSpacing: '0.08em',
              fontFamily: theme.fonts.heading,
            }}
          >
            相期
          </span>
        </div>

        {/* 中间导航 tabs — 胶囊式 */}
        <nav
          className="flex items-center gap-1 rounded-full p-1"
          style={{
            backgroundColor: theme.tokens.backgroundSecondary,
          }}
        >
          {navItems.map((item) => {
            const active = mode === item.key;
            return (
              <button
                key={item.key}
                onClick={() => { setMode(item.key); if (item.key !== 'visitors') setActiveVisitor(null); }}
                className="relative flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-medium transition-colors duration-200"
                style={{
                  color: active ? theme.tokens.text : theme.tokens.textMuted,
                  borderRadius: '9999px',
                }}
              >
                {active && (
                  <motion.div
                    layoutId="owner-nav-pill"
                    className="absolute inset-0 rounded-full"
                    style={{
                      backgroundColor: theme.tokens.surface,
                      boxShadow: theme.shadows.sm,
                    }}
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative flex items-center gap-1.5">
                  {item.icon}
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* 右侧主题切换 */}
        <div className="flex w-[120px] justify-end">
          <ThemeSwitcher compact />
        </div>
      </header>

      {/* 主工作区 */}
      <main className="relative flex flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {mode === 'self-talk' && (
            <motion.section
              key="self-talk"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
              className="flex h-full w-full"
            >
              <SelfTalkPanel onError={setError} />
            </motion.section>
          )}

          {mode === 'profile' && (
            <motion.section
              key="profile"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
              className="h-full w-full overflow-y-auto"
            >
              <div className="mx-auto max-w-3xl px-6 py-12 sm:px-10">
                <div className="mb-10 flex items-end justify-between">
                  <div>
                    <h1
                      className="text-[26px] font-semibold"
                      style={{
                        color: theme.tokens.text,
                        letterSpacing: '0.02em',
                        lineHeight: 1.3,
                        fontFamily: theme.fonts.heading,
                      }}
                    >
                      我的画像
                    </h1>
                    <p
                      className="mt-1.5 text-[13px]"
                      style={{
                        color: theme.tokens.textMuted,
                        letterSpacing: '0.04em',
                      }}
                    >
                      AI 对你的理解，源于你们的对话
                    </p>
                  </div>
                </div>
                <ProfilePanel userId="" onTalkAbout={() => setMode('self-talk')} />
              </div>
            </motion.section>
          )}

          {mode === 'stickers' && (
            <motion.section
              key="stickers"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
              className="h-full w-full overflow-y-auto"
            >
              {ownerUserId ? (
                <StickerManager ownerId={ownerUserId} />
              ) : (
                <div className="flex h-full items-center justify-center text-[13px]" style={{ color: theme.tokens.textMuted }}>
                  加载中…
                </div>
              )}
            </motion.section>
          )}

          {mode === 'visitors' && (
            <motion.section
              key="visitors"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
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

interface NewMessageBubble {
  visitorId: string;
  label: string;
  preview: string;
}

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
  const [visitors, setVisitors] = useState<VisitorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [bubble, setBubble] = useState<NewMessageBubble | null>(null);
  const [bubblePaused, setBubblePaused] = useState(false);

  // 主人端本地视图状态 — 仅存 localStorage，不影响数据本身
  // （SSR 时 localStorage 不存在 → 必须用 useEffect 恢复避免 hydration mismatch；
  //  这与项目原有的 setMode/setSidebarCollapsed 模式一致）
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  // seen map（{ visitorId: lastSeenMs }）— 用于后端算 unreadCount
  const seenMapRef = useRef<Record<string, number>>({});

  // 已知时间戳：visitorId → lastMessageAt 毫秒数
  const knownTimestamps = useRef<Map<string, number>>(new Map());
  // 是否首次加载（首次不触发气泡）
  const isFirstLoad = useRef(true);
  // 当前活跃访客 ID 的 ref（避免轮询 effect 频繁重建）
  const activeVisitorIdRef = useRef<string | null>(null);
  // 是否已尝试恢复刷新前的访客选择（避免重复触发）
  const hasRestoredVisitor = useRef(false);

  // 从 localStorage 恢复侧栏折叠状态 + pinned/hidden/seen
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.sidebarCollapsed);
      if (saved === 'true') setSidebarCollapsed(true);
    } catch {}
    setPinnedIds(readList(STORAGE_KEYS.pinnedVisitors));
    setHiddenIds(readList(STORAGE_KEYS.hiddenVisitors));
    seenMapRef.current = readMap<Record<string, number>>(STORAGE_KEYS.seen);
  }, []);

  // 侧栏折叠状态写回
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, String(sidebarCollapsed));
    } catch {}
  }, [sidebarCollapsed]);

  // 同步 activeVisitorIdRef（给轮询 effect 读，不依赖 effect 频繁重建）
  useEffect(() => {
    activeVisitorIdRef.current = activeVisitor?.id ?? null;
  }, [activeVisitor]);

  // 包装选中访客：在事件回调里同步更新 seen + 乐观清零未读 + 清气泡
  // （不在 effect 里 setState — 避免 cascading renders）
  const handleSelectVisitor = useCallback((v: VisitorItem | null) => {
    if (v) {
      const next = { ...seenMapRef.current, [v.id]: Date.now() };
      seenMapRef.current = next;
      writeMap(STORAGE_KEYS.seen, next);
      // 立即清零该访客未读，避免等下次 polling
      setVisitors(prev => prev.map(x =>
        x.id === v.id ? { ...x, unreadCount: 0 } : x
      ));
      setBubble(prev => (prev && prev.visitorId === v.id ? null : prev));
    }
    onSelectVisitor(v);
  }, [onSelectVisitor]);

  // 切换置顶
  const togglePin = useCallback((id: string) => {
    setPinnedIds(prev => {
      const next = prev.includes(id)
        ? prev.filter(x => x !== id)
        : [...prev, id];
      writeList(STORAGE_KEYS.pinnedVisitors, next);
      return next;
    });
  }, []);

  // 隐藏（软删除 — 只是不在列表显示，数据保留）
  const hideVisitor = useCallback((id: string) => {
    setHiddenIds(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      writeList(STORAGE_KEYS.hiddenVisitors, next);
      return next;
    });
    // 若隐藏的是当前选中访客，回到访客列表
    if (activeVisitorIdRef.current === id) {
      onSelectVisitor(null);
    }
  }, [onSelectVisitor]);

  // 拉取 + 轮询
  useEffect(() => {
    let mounted = true;

    async function loadVisitors(isPoll: boolean) {
      try {
        const res = await fetch('/api/visitor', {
          headers: {
            'x-owner-seen': JSON.stringify(seenMapRef.current),
          },
        });
        if (!res.ok) throw new Error('加载失败');
        const data = await res.json();
        if (!mounted) return;
        const newVisitors: VisitorItem[] = data.visitors ?? [];

        // 首次拉取时，如果 localStorage 中有刷新前选中的访客 id，则尝试恢复
        if (!isPoll && !hasRestoredVisitor.current) {
          hasRestoredVisitor.current = true;
          try {
            const savedVisitorId = localStorage.getItem(STORAGE_KEYS.activeVisitorId);
            if (savedVisitorId) {
              const matched = newVisitors.find(v => v.id === savedVisitorId);
              if (matched) handleSelectVisitor(matched);
            }
          } catch {}
        }

        // 检测新消息（非首次、非当前活跃访客、非已隐藏）
        if (!isFirstLoad.current) {
          const currentActiveId = activeVisitorIdRef.current;
          const hiddenSet = new Set(readList(STORAGE_KEYS.hiddenVisitors));
          for (const v of newVisitors) {
            if (v.id === currentActiveId) continue;
            if (hiddenSet.has(v.id)) continue;
            const known = knownTimestamps.current.get(v.id) || 0;
            const current = v.lastMessageAt ? new Date(v.lastMessageAt).getTime() : 0;
            if (current > known && current > 0) {
              const preview = v.lastMessage?.content
                ? v.lastMessage.content.slice(0, 36) + (v.lastMessage.content.length > 36 ? '…' : '')
                : '（新消息）';
              setBubble({ visitorId: v.id, label: v.label, preview });
              break;
            }
          }
        }

        // 更新已知时间戳
        for (const v of newVisitors) {
          const ts = v.lastMessageAt ? new Date(v.lastMessageAt).getTime() : 0;
          knownTimestamps.current.set(v.id, ts);
        }

        setVisitors(newVisitors);
        isFirstLoad.current = false;
      } catch (err) {
        if (mounted && !isPoll) setError((err as Error).message);
      } finally {
        if (mounted && !isPoll) setLoading(false);
      }
    }

    loadVisitors(false);
    const interval = setInterval(() => loadVisitors(true), 12000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [refreshKey, handleSelectVisitor]);

  // 气泡自动消失（hover/点击交互时暂停）
  useEffect(() => {
    if (!bubble || bubblePaused) return;
    const timer = setTimeout(() => setBubble(null), BUBBLE_AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [bubble, bubblePaused]);

  const handleBubbleClick = useCallback(() => {
    if (!bubble) return;
    const v = visitors.find(x => x.id === bubble.visitorId);
    if (v) onSelectVisitor(v);
    setBubble(null);
  }, [bubble, visitors, onSelectVisitor]);

  // 过滤掉隐藏的访客
  const visibleVisitors = visitors.filter(v => !hiddenIds.includes(v.id));

  return (
    <>
      {/* 侧栏 — 可收起 */}
      <AnimatePresence initial={false}>
        {!sidebarCollapsed && (
          <motion.div
            initial={{ width: 300, opacity: 1 }}
            animate={{ width: 300, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
            className="flex h-full flex-shrink-0 flex-col overflow-hidden"
            style={{
              borderRight: `1px solid ${theme.tokens.border}`,
              backgroundColor: theme.tokens.surface,
            }}
          >
            <div
              className="flex flex-shrink-0 items-center justify-between px-5 py-4"
              style={{ borderBottom: `1px solid ${theme.tokens.border}` }}
            >
              <span
                className="text-[13px] font-medium"
                style={{
                  color: theme.tokens.textMuted,
                  letterSpacing: '0.06em',
                  fontFamily: theme.fonts.heading,
                }}
              >
                来信
              </span>
              <button
                onClick={() => setSidebarCollapsed(true)}
                className="flex items-center justify-center transition-colors"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'transparent',
                  color: theme.tokens.textMuted,
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
                  e.currentTarget.style.color = theme.tokens.text;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = theme.tokens.textMuted;
                }}
                title="收起来信"
              >
                <PanelLeftClose size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <VisitorList
                visitors={visibleVisitors}
                loading={loading}
                error={error}
                onSelect={handleSelectVisitor}
                activeVisitorId={activeVisitor?.id}
                pinnedIds={pinnedIds}
                onTogglePin={togglePin}
                onHide={hideVisitor}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 收起后的展开按钮 — 竖排细栏 */}
      <AnimatePresence initial={false}>
        {sidebarCollapsed && (
          <motion.button
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 44, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
            onClick={() => setSidebarCollapsed(false)}
            className="flex h-full flex-shrink-0 flex-col items-center gap-3 overflow-hidden pt-4"
            style={{
              borderRight: `1px solid ${theme.tokens.border}`,
              backgroundColor: theme.tokens.surface,
              cursor: 'pointer',
            }}
            title="展开来信"
          >
            <span
              className="flex items-center justify-center"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: theme.tokens.primaryMuted,
                color: theme.tokens.primary,
              }}
            >
              <PanelLeftOpen size={15} />
            </span>
            <span
              style={{
                writingMode: 'vertical-rl',
                fontSize: '11px',
                color: theme.tokens.textMuted,
                letterSpacing: '0.15em',
                fontFamily: theme.fonts.heading,
              }}
            >
              来信
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* 对话区 */}
      <div
        className="relative flex flex-1 overflow-hidden"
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
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <div
              className="flex items-center justify-center rounded-full"
              style={{
                width: '56px',
                height: '56px',
                backgroundColor: theme.tokens.primaryMuted,
              }}
            >
              <Users size={22} style={{ color: theme.tokens.primary, opacity: 0.6 }} />
            </div>
            <span className="text-[14px]" style={{ color: theme.tokens.textMuted }}>
              从左侧选择一位访客
            </span>
            <span className="text-[12px]" style={{ color: theme.tokens.textMuted, opacity: 0.6 }}>
              查看与TA的对话，随时可以接管
            </span>
          </div>
        )}

        {/* 新消息气泡 — 顶部居中，不挡底部输入框；hover 时暂停自动消失 */}
        <AnimatePresence>
          {bubble && (
            <motion.button
              initial={{ opacity: 0, y: -24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -24, scale: 0.9 }}
              transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
              onClick={handleBubbleClick}
              onMouseEnter={() => setBubblePaused(true)}
              onMouseLeave={() => setBubblePaused(false)}
              className="absolute left-1/2 top-6 z-50 flex items-center gap-3 px-4 py-3 text-left"
              style={{
                transform: 'translateX(-50%)',
                backgroundColor: theme.tokens.surface,
                border: `1px solid ${theme.tokens.border}`,
                borderRadius: 'var(--radius-lg)',
                boxShadow: theme.shadows.lg,
                backdropFilter: 'blur(20px) saturate(180%)',
                WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                cursor: 'pointer',
                maxWidth: 'calc(100% - 48px)',
              }}
            >
              <span
                className="flex flex-shrink-0 items-center justify-center"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: theme.tokens.primaryMuted,
                  color: theme.tokens.primary,
                }}
              >
                <Mail size={15} />
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 500,
                    color: theme.tokens.text,
                    fontFamily: theme.fonts.heading,
                    letterSpacing: '0.02em',
                  }}
                >
                  {bubble.label} 来信
                </div>
                <div
                  style={{
                    fontSize: '11.5px',
                    color: theme.tokens.textMuted,
                    marginTop: '2px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '220px',
                  }}
                >
                  {bubble.preview}
                </div>
              </div>
              <span
                className="animate-breathe"
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: theme.tokens.primary,
                  flexShrink: 0,
                }}
              />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

// ====== LoginForm — 进入相期的世界 ======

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

  return (
    <div
      className="flex h-screen items-center justify-center px-4"
      style={{
        backgroundColor: theme.tokens.background,
        fontFamily: theme.fonts.body,
      }}
    >
      <div
        className="w-full max-w-[400px] p-10 sm:p-12"
        style={{
          backgroundColor: theme.tokens.surfaceOverlay,
          borderRadius: 'var(--radius-xl)',
          border: `1px solid ${theme.tokens.border}`,
          boxShadow: `${theme.shadows.lg}`,
          backdropFilter: 'blur(40px) saturate(180%)',
          WebkitBackdropFilter: 'blur(40px) saturate(180%)',
        }}
      >
        {/* 标题 — 相期 */}
        <div className="mb-2 flex items-center justify-center">
          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: theme.motion.easing.entrance }}
            className="text-[36px] font-semibold"
            style={{
              color: theme.tokens.text,
              letterSpacing: '0.15em',
              fontFamily: theme.fonts.heading,
            }}
          >
            相期
          </motion.h1>
        </div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.3, ease: 'easeOut' }}
          className="mb-10 text-center text-[12px]"
          style={{
            color: theme.tokens.textMuted,
            letterSpacing: '0.15em',
          }}
        >
          {isSetup ? '初次相见，创建你的空间' : '欢迎回来'}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4, ease: theme.motion.easing.entrance }}
          className="flex flex-col gap-4"
        >
          <input
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="用户名"
            onKeyDown={handleKeyDown}
            disabled={loading}
            autoFocus
            style={{
              padding: '13px 16px',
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
              padding: '13px 16px',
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
            className="mt-2 w-full py-3.5 text-[15px] font-semibold transition-all duration-200 disabled:cursor-not-allowed"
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
              letterSpacing: '0.05em',
            }}
            onMouseEnter={(e) => {
              if (!loading && username.trim() && password.trim()) {
                e.currentTarget.style.background = theme.components.button.primary.hoverBackground;
                e.currentTarget.style.transform = 'translateY(-1px)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = loading || !username.trim() || !password.trim()
                ? theme.tokens.border
                : theme.components.button.primary.background;
              e.currentTarget.style.transform = 'none';
            }}
          >
            {loading ? '...' : isSetup ? '创建空间' : '进入'}
          </button>
        </motion.div>
      </div>
    </div>
  );
}
