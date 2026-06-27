'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ChatContainer } from '@/components/chat/ChatContainer';
import type { Message, Sticker } from '@/types';

interface VisitorConversationDetailProps {
  conversationId: string;
  visitorLabel: string;
  initialIsOwnerInControl: boolean;
  onBack: () => void;
  onUpdate: () => void;
}

export function VisitorConversationDetail({
  conversationId,
  visitorLabel,
  initialIsOwnerInControl,
  onBack,
  onUpdate,
}: VisitorConversationDetailProps) {
  const { theme } = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [isOwnerInControl, setIsOwnerInControl] = useState(initialIsOwnerInControl);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!conversationId) return;
    let aborted = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    async function load() {
      try {
        const res = await fetch(`/api/conversation/${conversationId}`);
        const data = await res.json();
        if (aborted) return;
        setMessages(data.messages ?? []);
        // 关键：从 API 读出该对话自己的 isOwnerInControl，不能用 prop 的"最新一条"
        if (data.conversation && typeof data.conversation.isOwnerInControl === 'boolean') {
          setIsOwnerInControl(data.conversation.isOwnerInControl);
        }
        // 拿到 ownerId 后存起来，给 ChatContainer 用于表情包范围
        if (data.conversation && typeof data.conversation.userId === 'string') {
          setOwnerId(data.conversation.userId);
        }
      } finally {
        if (!aborted) setLoading(false);
      }
    }

    // 主人预览窗口：访客发消息、AI 写 pending、pending → visible 都要实时看到
    // 主人端 polling（2s）— 比访客端（1.2s）慢一些：主人不需要那么即时，但要在
    // revealAt 窗口（2-3s）内发现 pending 消息以做 cancel 决策。
    load();
    interval = setInterval(load, 2000);

    return () => {
      aborted = true;
      if (interval) clearInterval(interval);
    };
  }, [conversationId]);

  const handleToggleControl = useCallback(async () => {
    const action = isOwnerInControl ? 'release' : 'takeover';
    try {
      const res = await fetch(`/api/conversation/${conversationId}/takeover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setIsOwnerInControl(!isOwnerInControl);
        onUpdate();
      }
    } catch (e) {
      console.error('Toggle error:', e);
    }
  }, [conversationId, isOwnerInControl, onUpdate]);

  const ensureOwnerInControl = useCallback(async () => {
    if (isOwnerInControl) return;
    try {
      const res = await fetch(`/api/conversation/${conversationId}/takeover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'takeover' }),
      });
      if (res.ok) {
        setIsOwnerInControl(true);
        onUpdate();
      }
    } catch (e) {
      console.error('Takeover error:', e);
    }
  }, [conversationId, isOwnerInControl, onUpdate]);

  const handleSend = useCallback(async (content: string) => {
    await ensureOwnerInControl();

    setMessages(prev => [...prev, {
      id: `temp_owner_${Date.now()}`,
      conversationId,
      role: 'owner_override',
      content,
      status: 'visible',
      createdAt: new Date(),
    }]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // 主人接管中发言 — 不显示"在想"提示（真人被接管后不会立即让对方看到在打字）
    try {
      const res = await fetch(`/api/conversation/${conversationId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, role: 'owner_override' }),
        signal: controller.signal,
      });

      // 后端一律 200（avatar_chat 走 200 + 写 DB，主人接管不调 LLM）
      if (res.ok) {
        const reloadRes = await fetch(`/api/conversation/${conversationId}`);
        const reloadData = await reloadRes.json();
        setMessages(reloadData.messages ?? []);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') console.error(e);
    } finally {
      abortRef.current = null;
    }
  }, [conversationId, ensureOwnerInControl]);

  // 主人接管中发表情包 — 与文字消息同路径，带 metadata
  const handleSendSticker = useCallback(async (sticker: Sticker) => {
    await ensureOwnerInControl();
    const fallbackContent = `[表情：${sticker.label}]`;
    const metadata = {
      kind: 'sticker' as const,
      stickerId: sticker.id,
      src: sticker.src,
      alt: sticker.label,
      label: sticker.label,
    };

    setMessages(prev => [...prev, {
      id: `temp_owner_${Date.now()}`,
      conversationId,
      role: 'owner_override',
      content: fallbackContent,
      status: 'visible',
      metadata,
      createdAt: new Date(),
    }]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(`/api/conversation/${conversationId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: fallbackContent, role: 'owner_override', metadata }),
        signal: controller.signal,
      });
      if (res.ok) {
        const reloadRes = await fetch(`/api/conversation/${conversationId}`);
        const reloadData = await reloadRes.json();
        setMessages(reloadData.messages ?? []);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') console.error(e);
    } finally {
      abortRef.current = null;
    }
  }, [conversationId, ensureOwnerInControl]);

  // ===== 主人预览窗口交互 =====
  const handleCancelMessage = useCallback(async (messageId: string) => {
    try {
      const res = await fetch(`/api/conversation/${conversationId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId }),
      });
      if (res.ok) {
        // 重新拉一次以反映状态变化
        const reloadRes = await fetch(`/api/conversation/${conversationId}`);
        const reloadData = await reloadRes.json();
        setMessages(reloadData.messages ?? []);
      } else {
        const err = await res.json();
        console.warn('取消失败:', err.error);
      }
    } catch (e) {
      console.error('Cancel error:', e);
    }
  }, [conversationId]);

  // messageId 是被取消的 avatar 消息 id（来自右键菜单）
  // 后端 resend 路由会先 clearReplyTimer 再直接调 runAvatarReply — 不会重复写用户消息
  const handleResendMessage = useCallback(async (messageId: string) => {
    try {
      const res = await fetch(`/api/conversation/${conversationId}/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId }),
      });
      if (res.ok) {
        const reloadRes = await fetch(`/api/conversation/${conversationId}`);
        const reloadData = await reloadRes.json();
        setMessages(reloadData.messages ?? []);
      } else {
        const err = await res.json();
        console.warn('重发失败:', err.error);
      }
    } catch (e) {
      console.error('Resend error:', e);
    }
  }, [conversationId]);

  // ===== 加载态 =====
  if (loading) {
    return (
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        <div
          className="flex flex-shrink-0 items-center gap-3 px-6 py-3"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            backgroundColor: theme.tokens.surfaceOverlay,
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          }}
        >
          <div className="skeleton h-7 w-16" style={{ borderRadius: 'var(--radius-md)' }} />
          <div className="skeleton h-4 w-28" />
          <div className="ml-auto skeleton h-7 w-24" style={{ borderRadius: 'var(--radius-md)' }} />
        </div>
        <div className="flex-1 p-6">
          <div className="mb-4 flex justify-start">
            <div className="skeleton h-10 w-40" style={{ borderRadius: 'var(--radius-md)' }} />
          </div>
          <div className="mb-4 flex justify-end">
            <div className="skeleton h-14 w-56" style={{ borderRadius: 'var(--radius-md)' }} />
          </div>
          <div className="mb-4 flex justify-start">
            <div className="skeleton h-8 w-32" style={{ borderRadius: 'var(--radius-md)' }} />
          </div>
        </div>
      </div>
    );
  }

  // ===== 主视图 =====
  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden">
      {/* 玻璃顶栏 — 沉浸式 */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
        className="flex flex-shrink-0 items-center gap-3 px-6 py-3"
        style={{
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surfaceOverlay,
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        }}
      >
        {/* 返回 — 更轻 */}
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] transition-colors"
          style={{
            backgroundColor: 'transparent',
            border: `1px solid ${theme.tokens.border}`,
            borderRadius: 'var(--radius-md)',
            color: theme.tokens.textMuted,
            fontFamily: theme.fonts.body,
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
          <ArrowLeft size={12} />
          来信
        </button>

        {/* 寄件人 — 带呼吸点 */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <span
            className="animate-breathe"
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: isOwnerInControl
                ? theme.tokens.primary
                : theme.tokens.textMuted,
              flexShrink: 0,
            }}
          />
          <span
            className="text-[14px] font-medium truncate"
            style={{
              color: theme.tokens.text,
              fontFamily: theme.fonts.heading,
              letterSpacing: '0.02em',
            }}
          >
            {visitorLabel}
          </span>
          <span
            className="text-[11px] flex-shrink-0"
            style={{
              color: theme.tokens.textMuted,
              opacity: 0.6,
            }}
          >
            {isOwnerInControl ? '· 你在回信' : '· AI 在回信'}
          </span>
        </div>

        {/* 切换按钮 — 更优雅 */}
        <button
          onClick={handleToggleControl}
          className="px-3.5 py-1.5 text-[12px] font-medium transition-all duration-200"
          style={{
            backgroundColor: isOwnerInControl
              ? theme.tokens.primary
              : 'transparent',
            color: isOwnerInControl
              ? theme.tokens.textInverse
              : theme.tokens.primary,
            border: `1px solid ${isOwnerInControl ? theme.tokens.primary : theme.tokens.border}`,
            borderRadius: 'var(--radius-md)',
            fontFamily: theme.fonts.body,
            letterSpacing: '0.02em',
          }}
          onMouseEnter={(e) => {
            if (!isOwnerInControl) {
              e.currentTarget.style.borderColor = theme.tokens.primary;
              e.currentTarget.style.backgroundColor = theme.tokens.primaryMuted;
            }
          }}
          onMouseLeave={(e) => {
            if (!isOwnerInControl) {
              e.currentTarget.style.borderColor = theme.tokens.border;
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          {isOwnerInControl ? '交还 AI' : '我来回'}
        </button>
      </motion.div>

      {/* 对话区 */}
      <div className="flex-1 overflow-hidden">
        <ChatContainer
          messages={messages}
          onSendMessage={handleSend}
          placeholder={isOwnerInControl ? '由你回信…' : '旁观中，可随时介入…'}
          emptyHint="TA 还没有说话"
          viewerRole="owner_override"
          isTyping={isTyping}
          typingText={isOwnerInControl ? `${visitorLabel} 在想` : 'AI 在想'}
          onCancelMessage={handleCancelMessage}
          onResendMessage={handleResendMessage}
          ownerId={ownerId}
          onSendSticker={handleSendSticker}
        />
      </div>
    </div>
  );
}
