'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';

interface ConversationSummary {
  id: string;
  type: string;
  isActive: boolean;
  updatedAt: string;
}

interface ConversationListProps {
  userId: string;
  activeId: string | null;
  onSelect: (id: string) => void;
}

export function ConversationList({ userId, activeId, onSelect }: ConversationListProps) {
  const { theme } = useTheme();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  useEffect(() => {
    fetch('/api/conversation')
      .then(res => res.json())
      .then(data => setConversations(data.conversations ?? []))
      .catch(console.error);
  }, [userId]);

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'self_talk': return '自我对话';
      case 'avatar_chat': return '分身对话';
      default: return type;
    }
  };

  return (
    <div>
      {conversations.length === 0 && (
        <div style={{
          padding: '24px 16px',
          textAlign: 'center',
          color: theme.tokens.textMuted,
          fontSize: '13px',
          letterSpacing: '0.03em',
        }}>
          还没有对话
        </div>
      )}
      {conversations.map(conv => {
        const isActive = activeId === conv.id;
        return (
          <button
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            style={{
              display: 'block',
              width: '100%',
              padding: '14px 16px 14px 20px',
              textAlign: 'left',
              backgroundColor: isActive ? theme.tokens.backgroundSecondary : 'transparent',
              border: 'none',
              borderTop: `1px solid ${theme.tokens.borderSubtle}`,
              color: theme.tokens.text,
              cursor: 'pointer',
              fontSize: '14px',
              fontFamily: 'inherit',
              transition: 'background-color 0.15s ease, transform 0.15s ease',
              position: 'relative',
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                e.currentTarget.style.backgroundColor = theme.tokens.background;
                e.currentTarget.style.transform = 'scale(1.01)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.transform = 'scale(1)';
              }
            }}
          >
            {/* 左侧彩色指示条 */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: '50%',
                transform: 'translateY(-50%)',
                width: '3px',
                height: isActive ? '24px' : '0px',
                borderRadius: '0 3px 3px 0',
                backgroundColor: theme.tokens.primary,
                transition: 'height 0.2s ease',
              }}
            />
            <div style={{ fontWeight: 500, marginBottom: '4px' }}>
              {getTypeLabel(conv.type)}
            </div>
            <div style={{
              fontSize: '11px',
              color: theme.tokens.textMuted,
              letterSpacing: '0.02em',
            }}>
              {new Date(conv.updatedAt).toLocaleDateString('zh-CN')}
            </div>
          </button>
        );
      })}
    </div>
  );
}
