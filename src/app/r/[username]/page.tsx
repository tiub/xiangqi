'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ChatContainer } from '@/components/chat/ChatContainer';
import type { Message } from '@/types';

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
        setOwnerThemeId(userData.themeId || 'morning-light');

        const sessionKey = `xiangqi_visitor_${userData.id}`;
        const visitorSessionId = localStorage.getItem(sessionKey);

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
            localStorage.setItem(sessionKey, convData.conversation.visitorSessionId);
          }
          const msgRes = await fetch(`/api/conversation/${convData.conversation.id}`);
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
    return () => { aborted = true; };
  }, [params.username]);

  useEffect(() => {
    if (usingOwnTheme) {
      setThemeById('morning-light');
    } else {
      setThemeById(ownerThemeId);
    }
  }, [usingOwnTheme, ownerThemeId, setThemeById]);

  const handleSendMessage = useCallback(async (content: string) => {
    if (!conversationId) return;

    setMessages(prev => [...prev, {
      id: `temp_${Date.now()}`,
      conversationId,
      role: 'user',
      content,
      createdAt: new Date(),
    }]);
    setIsTyping(true);

    try {
      const res = await fetch(`/api/conversation/${conversationId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });

      if (res.status === 200 && res.body) {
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
      } else if (res.status === 202) {
        setMessages(prev => [...prev, {
          id: `waiting_${Date.now()}`,
          conversationId,
          role: 'system',
          content: '对方正在输入...',
          createdAt: new Date(),
        }]);
      }
    } catch (error) {
      console.error('Send error:', error);
    } finally {
      setIsTyping(false);
    }
  }, [conversationId]);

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
        进入中...
      </div>
    );
  }

  if (notFound) {
    return (
      <div
        className="flex h-screen flex-col items-center justify-center gap-3"
        style={{
          backgroundColor: theme.tokens.background,
          color: theme.tokens.text,
          fontFamily: theme.fonts.body,
        }}
      >
        <span className="text-lg">这个空间不存在</span>
        <span className="text-sm" style={{ color: theme.tokens.textMuted }}>@{params.username}</span>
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
      <header
        className="flex flex-shrink-0 items-center justify-between px-5"
        style={{
          height: '56px',
          borderBottom: `1px solid ${theme.tokens.border}`,
          backgroundColor: theme.tokens.surface,
        }}
      >
        <div className="flex items-center gap-2.5">
          <Sparkles size={16} style={{ color: theme.tokens.primary }} />
          <span className="text-[15px] font-semibold">{ownerName} 的相期</span>
        </div>
        <button
          onClick={() => setUsingOwnTheme(!usingOwnTheme)}
          className="px-3 py-1.5 text-[13px] transition-colors"
          style={{
            backgroundColor: 'transparent',
            border: `1px solid ${theme.tokens.border}`,
            borderRadius: 'var(--radius-md)',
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
          {usingOwnTheme ? `他的风格 (${availableThemes[ownerThemeId]?.nameZh || '默认'})` : '我的风格'}
        </button>
      </header>

      <div className="flex-1 overflow-hidden">
        <ChatContainer
          messages={messages}
          onSendMessage={handleSendMessage}
          placeholder={`和 ${ownerName} 聊天...`}
          disabled={isTyping}
          isTyping={isTyping}
          emptyHint={`你好，我是 ${ownerName}。有什么想聊的吗？`}
        />
      </div>
    </div>
  );
}
