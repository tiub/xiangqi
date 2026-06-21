'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';

export interface VisitorItem {
  id: string;
  index: number;
  label: string;
  conversationCount: number;
  latestConversationId: string | null;
  isOwnerInControl: boolean;
  lastMessage: { content: string; role: string; at: Date | string } | null;
  lastMessageAt: Date | string | null;
}

interface VisitorListProps {
  onSelect: (visitor: VisitorItem) => void;
  refreshKey: number;
}

export function VisitorList({ onSelect, refreshKey }: VisitorListProps) {
  const { theme } = useTheme();
  const [visitors, setVisitors] = useState<VisitorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/visitor');
        if (!res.ok) throw new Error('加载失败');
        const data = await res.json();
        if (mounted) setVisitors(data.visitors ?? []);
      } catch (err) {
        if (mounted) setError((err as Error).message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [refreshKey]);

  if (loading) {
    return (
      <div style={{ padding: '16px' }}>
        {[1, 2, 3].map(i => (
          <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'flex-start' }}>
            <div className="skeleton" style={{ width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ height: '14px', width: '60%', marginBottom: '6px' }} />
              <div className="skeleton" style={{ height: '12px', width: '90%', marginBottom: '4px' }} />
              <div className="skeleton" style={{ height: '10px', width: '40%' }} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (error) {
    return <div style={{ padding: '20px', color: theme.tokens.textMuted, fontSize: '13px' }}>{error}</div>;
  }
  if (visitors.length === 0) {
    return (
      <div style={{
        padding: '32px 20px',
        textAlign: 'center',
        color: theme.tokens.textMuted,
        fontSize: '13px',
        lineHeight: 1.6,
      }}>
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            backgroundColor: theme.tokens.primaryMuted,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
            fontSize: '20px',
          }}
        >
          ✦
        </div>
        <div>还没有访客</div>
        <div style={{ fontSize: '12px', marginTop: '4px', opacity: 0.7 }}>
          把你的相期链接（/r/你的用户名）分享出去试试
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {visitors.map(v => {
        const lastText = v.lastMessage?.content
          ? v.lastMessage.content.slice(0, 60) + (v.lastMessage.content.length > 60 ? '…' : '')
          : '（暂无消息）';
        const lastAt = v.lastMessageAt ? new Date(v.lastMessageAt) : null;
        const atText = lastAt
          ? lastAt.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
          : '';
        const avatarColor = `hsl(${(v.label.charCodeAt(0) * 37) % 360}, 45%, 65%)`;

        return (
          <button
            key={v.id}
            onClick={() => onSelect(v)}
            style={{
              padding: '14px 16px',
              borderBottom: `1px solid ${theme.tokens.borderSubtle}`,
              backgroundColor: 'transparent',
              textAlign: 'left',
              cursor: 'pointer',
              fontFamily: 'inherit',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start',
              transition: 'background-color 0.15s ease, transform 0.15s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
              e.currentTarget.style.transform = 'scale(1.01)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            {/* 首字母头像 */}
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: avatarColor,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                fontWeight: 600,
                flexShrink: 0,
                letterSpacing: '0.02em',
              }}
            >
              {v.label.charAt(0)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '14px', fontWeight: 500, color: theme.tokens.text }}>
                  {v.label}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {v.isOwnerInControl && (
                    <span style={{
                      fontSize: '10px',
                      padding: '2px 8px',
                      backgroundColor: theme.tokens.primaryMuted,
                      color: theme.tokens.primary,
                      borderRadius: '4px',
                      letterSpacing: '0.03em',
                    }}>
                      你在
                    </span>
                  )}
                  <span style={{ fontSize: '11px', color: theme.tokens.textMuted }}>{atText}</span>
                </div>
              </div>
              <span style={{ fontSize: '12px', color: theme.tokens.textMuted, lineHeight: 1.5, display: 'block', marginTop: '2px' }}>{lastText}</span>
              <span style={{ fontSize: '11px', color: theme.tokens.textMuted, opacity: 0.6 }}>
                共 {v.conversationCount} 次对话
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
