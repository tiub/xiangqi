'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ChatContainer } from '@/components/chat/ChatContainer';
import type { Message, Sticker } from '@/types';

const POLL_INTERVAL_MS = 1200;

export default function RoomPageWrapper() {
  return (
    <Suspense fallback={<div>加载中...</div>}>
      <RoomPage />
    </Suspense>
  );
}

function RoomPage() {
  const params = useParams<{ username: string }>();
  const { theme, setThemeById, availableThemes } = useTheme();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [ownerThemeId, setOwnerThemeId] = useState<string>('morning-light');
  const [usingOwnTheme, setUsingOwnTheme] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [ownerName, setOwnerName] = useState<string>('');
  const [ownerId, setOwnerId] = useState<string>('');

  // 访客匿名凭证 — 所有 GET 都带它
  const visitorSessionIdRef = useRef<string | null>(null);

  // polling 一直跑，组件 unmount 时停
  // 没有"AI 说完了"的判断——前端不该猜这个，AI 说不说完由 AI 决定
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const startPolling = useCallback(() => {
    if (!conversationId || !visitorSessionIdRef.current) return;
    if (pollTimerRef.current) return; // 已在跑

    setIsTyping(true);

    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/conversation/${conversationId}?visitorSessionId=${visitorSessionIdRef.current}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const newMsgs: Message[] = data.messages ?? [];

        // 每次拿最新数据直接 setMessages
        setMessages(newMsgs);

        // 一旦有非 user 消息，"在想"提示就消失
        if (newMsgs.some(m => m.role !== 'user')) {
          setIsTyping(false);
        }
      } catch (e) {
        console.error('Poll error:', e);
      }
    }, POLL_INTERVAL_MS);
  }, [conversationId]);

  useEffect(() => {
    let aborted = false;
    async function init() {
      try {
        const userRes = await fetch(`/api/user/${params.username}`);
        if (!userRes.ok) {
          if (!aborted) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        const userData = await userRes.json();
        if (aborted) return;
        setOwnerName(userData.username || params.username);
        setOwnerId(userData.id);
        setOwnerThemeId(userData.themeId || 'morning-light');

        const sessionKey = `xiangqi_visitor_${userData.id}`;
        const visitorSessionId = localStorage.getItem(sessionKey);
        visitorSessionIdRef.current = visitorSessionId;

        const convRes = await fetch('/api/conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'avatar_chat',
            ownerId: userData.id,
            visitorSessionId,
          }),
        });
        const convData = await convRes.json();
        if (aborted) return;
        if (convData.conversation) {
          setConversationId(convData.conversation.id);
          if (convData.conversation.visitorSessionId) {
            visitorSessionIdRef.current = convData.conversation.visitorSessionId;
            localStorage.setItem(sessionKey, convData.conversation.visitorSessionId);
          }
          const msgRes = await fetch(
            `/api/conversation/${convData.conversation.id}?visitorSessionId=${visitorSessionIdRef.current}`
          );
          const msgData = await msgRes.json();
          if (!aborted) setMessages(msgData.messages ?? []);
        }
      } catch {
        if (!aborted) setNotFound(true);
      } finally {
        if (!aborted) setLoading(false);
      }
    }
    init();
    return () => { aborted = true; stopPolling(); };
  }, [params.username, stopPolling]);

  useEffect(() => {
    if (usingOwnTheme) {
      setThemeById('morning-light');
    } else {
      setThemeById(ownerThemeId);
    }
  }, [usingOwnTheme, ownerThemeId, setThemeById]);

  const handleSendMessage = useCallback((content: string) => {
    if (!conversationId) return;

    // 立即 push 到本地（独立气泡）
    setMessages(prev => [...prev, {
      id: `temp_${Date.now()}`,
      conversationId,
      role: 'user',
      content,
      status: 'visible',
      createdAt: new Date(),
    }]);

    // 立即 POST — 后端写 DB + 会话级 debounce 决定何时调 LLM
    (async () => {
      try {
        const res = await fetch(`/api/conversation/${conversationId}/message`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        });

        if (res.status === 200) {
          const data = await res.json();
          if (data.status === 'queued') {
            // 后端已收，开始 polling 等 AI 回复
            startPolling();
          } else if (data.status === 'waiting_for_owner') {
            // 主人接管中 — 也启动 polling 等主人回复
            startPolling();
          }
        }
      } catch (error) {
        console.error('Send error:', error);
        setIsTyping(false);
      }
    })();
  }, [conversationId, startPolling]);

  // 访客发表情包 — 走和文字消息同样的路径，只是带 metadata
  const handleSendSticker = useCallback((sticker: Sticker) => {
    if (!conversationId) return;
    const fallbackContent = `[表情：${sticker.label}]`;
    const metadata = {
      kind: 'sticker' as const,
      stickerId: sticker.id,
      src: sticker.src,
      alt: sticker.label,
      label: sticker.label,
    };

    setMessages(prev => [...prev, {
      id: `temp_${Date.now()}`,
      conversationId,
      role: 'user',
      content: fallbackContent,
      status: 'visible',
      metadata,
      createdAt: new Date(),
    }]);

    (async () => {
      try {
        const res = await fetch(`/api/conversation/${conversationId}/message`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: fallbackContent, metadata }),
        });

        if (res.status === 200) {
          const data = await res.json();
          if (data.status === 'queued' || data.status === 'waiting_for_owner') {
            startPolling();
          }
        }
      } catch (error) {
        console.error('Send sticker error:', error);
        setIsTyping(false);
      }
    })();
  }, [conversationId, startPolling]);

  if (loading) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{
          backgroundColor: theme.tokens.background,
          color: theme.tokens.text,
          fontFamily: theme.fonts.body,
        }}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="relative flex items-center justify-center" style={{ width: '48px', height: '48px' }}>
            <div
              className="absolute inset-0 rounded-full"
              style={{
                backgroundColor: theme.tokens.primaryMuted,
                animation: 'breathe 3s ease-in-out infinite',
              }}
            />
            <span
              className="relative text-lg"
              style={{ color: theme.tokens.primary, opacity: 0.8 }}
            >
              ✦
            </span>
          </div>
          <span className="text-[13px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.05em' }}>
            正在进入...
          </span>
        </motion.div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div
        className="flex h-screen flex-col items-center justify-center gap-4"
        style={{
          backgroundColor: theme.tokens.background,
          color: theme.tokens.text,
          fontFamily: theme.fonts.body,
        }}
      >
        <div
          className="flex items-center justify-center rounded-full"
          style={{
            width: '64px',
            height: '64px',
            backgroundColor: theme.tokens.primaryMuted,
          }}
        >
          <span className="text-2xl" style={{ color: theme.tokens.primary, opacity: 0.6 }}>✦</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-[16px] font-medium">这个空间不存在</span>
          <span className="text-[13px]" style={{ color: theme.tokens.textMuted }}>@{params.username}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex h-screen flex-col"
      style={{
        backgroundColor: theme.tokens.background,
        color: theme.tokens.text,
        fontFamily: theme.fonts.body,
      }}
    >
      {/* 浮动顶栏 — 玻璃质感，沉浸式 */}
      <header
        className="flex flex-shrink-0 items-center justify-between px-6"
        style={{
          height: '52px',
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surfaceOverlay,
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        }}
      >
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: theme.motion.easing.entrance }}
          className="flex items-center gap-2.5"
        >
          <span
            className="text-[15px] font-semibold"
            style={{
              color: theme.tokens.text,
              letterSpacing: '0.02em',
              fontFamily: theme.fonts.heading,
            }}
          >
            {ownerName}
          </span>
          <span
            className="text-[12px]"
            style={{
              color: theme.tokens.textMuted,
              letterSpacing: '0.06em',
            }}
          >
            的相期
          </span>
        </motion.div>

        <motion.button
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: theme.motion.easing.entrance }}
          onClick={() => setUsingOwnTheme(!usingOwnTheme)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] transition-all duration-200"
          style={{
            backgroundColor: 'transparent',
            border: `1px solid ${theme.tokens.border}`,
            borderRadius: '9999px',
            color: theme.tokens.textMuted,
            fontFamily: 'var(--font-body)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = theme.tokens.primary;
            e.currentTarget.style.color = theme.tokens.text;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = theme.tokens.border;
            e.currentTarget.style.color = theme.tokens.textMuted;
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: usingOwnTheme ? theme.tokens.textMuted : theme.tokens.primary,
            }}
          />
          {usingOwnTheme
            ? `他的风格 · ${availableThemes[ownerThemeId]?.nameZh || '默认'}`
            : '换回我的风格'}
        </motion.button>
      </header>

      {/* 全屏对话区 */}
      <div className="flex-1 overflow-hidden">
        <ChatContainer
          messages={messages}
          onSendMessage={handleSendMessage}
          placeholder={`和 ${ownerName} 聊聊...`}
          emptyHint={`你好，我是 ${ownerName}。有什么想聊的吗？`}
          isTyping={isTyping}
          typingText={`${ownerName} 在想`}
          ownerId={ownerId || null}
          onSendSticker={handleSendSticker}
        />
      </div>
    </div>
  );
}
