'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ChatContainer } from '@/components/chat/ChatContainer';
import type { Message } from '@/types';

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
  const [isOwnerInControl, setIsOwnerInControl] = useState(initialIsOwnerInControl);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let aborted = false;
    async function load() {
      try {
        const res = await fetch(`/api/conversation/${conversationId}`);
        const data = await res.json();
        if (!aborted) setMessages(data.messages ?? []);
      } finally {
        if (!aborted) setLoading(false);
      }
    }
    load();
    return () => { aborted = true; };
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
        body: JSON.stringify({ content, role: 'owner_override' }),
        signal: controller.signal,
      });

      if (res.status === 202) {
        const reloadRes = await fetch(`/api/conversation/${conversationId}`);
        const reloadData = await reloadRes.json();
        setMessages(reloadData.messages ?? []);
      } else if (res.ok && res.body) {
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
                      role: 'avatar',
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
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') console.error(e);
    } finally {
      setIsTyping(false);
      abortRef.current = null;
    }
  }, [conversationId, ensureOwnerInControl]);

  if (loading) {
    return (
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        {/* Header skeleton */}
        <div
          className="flex flex-shrink-0 items-center gap-3 px-5 py-2.5"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            backgroundColor: theme.tokens.surface,
          }}
        >
          <div className="skeleton h-7 w-14 rounded-md" />
          <div className="skeleton h-4 w-24" />
          <div className="ml-auto skeleton h-7 w-28 rounded-md" />
        </div>
        {/* Message skeletons */}
        <div className="flex-1 p-6">
          <div className="mb-4 flex justify-start">
            <div className="skeleton h-10 w-40 rounded-2xl" />
          </div>
          <div className="mb-4 flex justify-end">
            <div className="skeleton h-14 w-56 rounded-2xl" />
          </div>
          <div className="mb-4 flex justify-start">
            <div className="skeleton h-8 w-32 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden">
      <div
        className="flex flex-shrink-0 items-center gap-3 px-5 py-2.5"
        style={{
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surface,
        }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] transition-colors"
          style={{
            backgroundColor: 'transparent',
            border: `1px solid ${theme.tokens.border}`,
            borderRadius: 'var(--radius-md)',
            color: theme.tokens.textMuted,
            fontFamily: 'var(--font-body)',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = theme.tokens.primary; e.currentTarget.style.color = theme.tokens.text; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = theme.tokens.border; e.currentTarget.style.color = theme.tokens.textMuted; }}
        >
          <ArrowLeft size={12} />
          返回
        </button>
        <span className="flex-1 text-[14px] font-medium" style={{ color: theme.tokens.text }}>
          {visitorLabel}
        </span>
        <button
          onClick={handleToggleControl}
          className="px-3.5 py-1.5 text-[12px] font-medium transition-colors"
          style={{
            backgroundColor: isOwnerInControl ? theme.tokens.primary : 'transparent',
            color: isOwnerInControl ? theme.tokens.textInverse : theme.tokens.primary,
            border: `1px solid ${theme.tokens.primary}`,
            borderRadius: 'var(--radius-md)',
            fontFamily: 'var(--font-body)',
          }}
        >
          {isOwnerInControl ? '我在回 (点击交还)' : '让AI回'}
        </button>
      </div>

      <div className="flex-1 overflow-hidden">
        <ChatContainer
          messages={messages}
          onSendMessage={handleSend}
          placeholder={isOwnerInControl ? '由你回复访客...' : 'AI正在回，你也可介入'}
          disabled={isTyping}
          isTyping={isTyping}
          emptyHint="访客还没有说话"
          viewerRole="owner_override"
        />
      </div>
    </div>
  );
}
