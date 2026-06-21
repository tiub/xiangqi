'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ChatContainer } from '@/components/chat/ChatContainer';
import type { Conversation, Message } from '@/types';

interface SelfTalkPanelProps {
  onError: (message: string) => void;
}

export function SelfTalkPanel({ onError }: SelfTalkPanelProps) {
  const { theme } = useTheme();
  const [conversationId, setConversationId] = useState<string | null>(null);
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
      createdAt: new Date(),
    }]);
    setIsTyping(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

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

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              streamContent += parsed.content;
              setMessages(prev => {
                const filtered = prev.filter(m => m.id !== `stream_${conversationId}`);
                return [
                  ...filtered,
                  {
                    id: `stream_${conversationId}`,
                    conversationId,
                    role: 'assistant',
                    content: streamContent,
                    createdAt: new Date(),
                  },
                ];
              });
            }
          } catch {}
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
        {/* Header skeleton */}
        <div
          className="flex flex-shrink-0 items-center justify-between px-6 py-3"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            backgroundColor: theme.tokens.surface,
          }}
        >
          <div className="flex items-center gap-2">
            <div className="skeleton h-2 w-2 rounded-full" />
            <div className="skeleton h-4 w-20" />
          </div>
          <div className="skeleton h-3 w-32" />
        </div>
        {/* Message skeletons */}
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
        className="flex flex-shrink-0 items-center justify-between px-8 py-4"
        style={{
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surface,
        }}
      >
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: theme.tokens.primary }} />
          <span className="text-[15px] font-semibold" style={{ color: theme.tokens.text, letterSpacing: '0.01em' }}>
            自我对话
          </span>
        </div>
        <span className="text-[12px]" style={{ color: theme.tokens.textMuted, letterSpacing: '0.04em', opacity: 0.7 }}>
          同一个 AI 一直在了解你
        </span>
      </div>

      <div className="flex-1 overflow-hidden">
        <ChatContainer
          messages={messages}
          onSendMessage={handleSend}
          placeholder="和 AI 聊聊，它会从中理解你..."
          disabled={isTyping}
          isTyping={isTyping}
          emptyHint="开始聊聊吧 — 这是你和 AI 之间持续的对话"
        />
      </div>
    </div>
  );
}
