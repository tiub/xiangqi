'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ChatContainer } from '@/components/chat/ChatContainer';
import type { Conversation, Message, Sticker } from '@/types';

interface SelfTalkPanelProps {
  onError: (message: string) => void;
}

export function SelfTalkPanel({ onError }: SelfTalkPanelProps) {
  const { theme } = useTheme();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  // 确保存在且仅使用一个自我对话
  useEffect(() => {
    let mounted = true;
    async function ensureConversation() {
      try {
        const listRes = await fetch('/api/conversation?type=self_talk');
        const listData = await listRes.json();
        let conv = (listData.conversations ?? [])[0] as Conversation | undefined;

        if (!conv) {
          const createRes = await fetch('/api/conversation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: 'self_talk' }),
          });
          const createData = await createRes.json();
          conv = createData.conversation as Conversation | undefined;
        }

        if (mounted && conv) {
          setConversationId(conv.id);
          setOwnerId(conv.userId);
        }
      } catch {
        if (mounted) onError('初始化自我对话失败');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    ensureConversation();
    return () => { mounted = false; };
  }, [onError]);

  // 加载当前对话的消息
  useEffect(() => {
    if (!conversationId) return;
    let mounted = true;
    async function loadMessages() {
      try {
        const res = await fetch(`/api/conversation/${conversationId}`);
        const data = await res.json();
        if (mounted) setMessages(data.messages ?? []);
      } catch {
        if (mounted) onError('加载消息失败');
      }
    }
    loadMessages();
    return () => { mounted = false; };
  }, [conversationId, onError]);

  const handleSend = useCallback(async (content: string) => {
    if (!conversationId) return;

    setMessages(prev => [...prev, {
      id: `temp_user_${Date.now()}`,
      conversationId,
      role: 'user',
      content,
      status: 'visible',
      createdAt: new Date(),
    }]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // 立即显示"在想"提示 — 不等后端响应
    setIsTyping(true);

    try {
      const res = await fetch(`/api/conversation/${conversationId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        onError('消息发送失败');
        return;
      }

      // 消费流式响应：累积到本地但不渲染，等 [DONE] 一次性 reload
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamContent = '';
      let done = false;

      while (!done) {
        const { done: readerDone, value } = await reader.read();
        if (readerDone) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') { done = true; break; }
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              streamContent += parsed.content;
              // 故意不调用 setMessages — 流式内容不逐步渲染
            }
          } catch {}
        }
      }

      // 流结束，从数据库一次性 reload，让完整消息以一条气泡形式出现
      const reloadRes = await fetch(`/api/conversation/${conversationId}`);
      const reloadData = await reloadRes.json();
      setMessages(reloadData.messages ?? []);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') onError('连接中断');
    } finally {
      setIsTyping(false);
      abortRef.current = null;
    }
  }, [conversationId, onError]);

  // 主人在自我对话里发表情包 — self_talk 走 SSE 流，但表情包只是个静态消息
  // 我们仍走 message POST（带 metadata），后端会写一条 user sticker 消息并触发 AI 回复
  const handleSendSticker = useCallback(async (sticker: Sticker) => {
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
      id: `temp_user_${Date.now()}`,
      conversationId,
      role: 'user',
      content: fallbackContent,
      status: 'visible',
      metadata,
      createdAt: new Date(),
    }]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsTyping(true);

    try {
      const res = await fetch(`/api/conversation/${conversationId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: fallbackContent, metadata }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        onError('消息发送失败');
        return;
      }
      // 消费流（和文字消息一致），等 [DONE] reload
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let done = false;
      while (!done) {
        const { done: readerDone, value } = await reader.read();
        if (readerDone) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          if (line.slice(6).trim() === '[DONE]') { done = true; break; }
        }
      }
      const reloadRes = await fetch(`/api/conversation/${conversationId}`);
      const reloadData = await reloadRes.json();
      setMessages(reloadData.messages ?? []);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') onError('连接中断');
    } finally {
      setIsTyping(false);
      abortRef.current = null;
    }
  }, [conversationId, onError]);

  if (loading) {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden">
        <div
          className="flex flex-shrink-0 items-center justify-between px-6 py-3.5"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            backgroundColor: theme.tokens.surfaceOverlay,
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          <div className="flex items-center gap-2">
            <div className="skeleton h-2 w-2 rounded-full" />
            <div className="skeleton h-4 w-20" />
          </div>
          <div className="skeleton h-3 w-32" />
        </div>
        <div className="flex-1 p-6">
          <div className="mb-4 flex justify-start">
            <div className="skeleton h-10 w-48 rounded-2xl" />
          </div>
          <div className="mb-4 flex justify-end">
            <div className="skeleton h-12 w-36 rounded-2xl" />
          </div>
          <div className="mb-4 flex justify-start">
            <div className="skeleton h-16 w-64 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <div
        className="flex flex-shrink-0 items-center justify-between px-6 py-3.5"
        style={{
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surfaceOverlay,
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: theme.tokens.primary,
              animation: 'breathe 3s ease-in-out infinite',
            }}
          />
          <span
            className="text-[14px] font-semibold"
            style={{
              color: theme.tokens.text,
              letterSpacing: '0.02em',
              fontFamily: theme.fonts.heading,
            }}
          >
            自我对话
          </span>
        </div>
        <span
          className="text-[11px]"
          style={{
            color: theme.tokens.textMuted,
            letterSpacing: '0.06em',
            opacity: 0.7,
          }}
        >
          AI 在持续了解你
        </span>
      </div>

      <div className="flex-1 overflow-hidden">
        <ChatContainer
          messages={messages}
          onSendMessage={handleSend}
          placeholder="和 AI 聊聊，它会从中理解你..."
          emptyHint="开始聊聊吧 — 这是你和 AI 之间持续的对话"
          isTyping={isTyping}
          typingText="AI 在想"
          ownerId={ownerId}
          onSendSticker={handleSendSticker}
        />
      </div>
    </div>
  );
}
