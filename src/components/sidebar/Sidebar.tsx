'use client';

import React, { useState } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { ConversationList } from './ConversationList';
import { ProfilePanel } from './ProfilePanel';

type ActiveTab = 'conversations' | 'profile' | 'visitors';

interface SidebarProps {
  userId: string;
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onSelectProfile: () => void;
  onSelectVisitors?: () => void;
}

export function Sidebar({ userId, activeConversationId, onSelectConversation, onSelectProfile, onSelectVisitors }: SidebarProps) {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<ActiveTab>('conversations');

  const tabs: { key: ActiveTab; label: string }[] = [
    { key: 'conversations', label: '对话' },
    { key: 'profile', label: '画像' },
    { key: 'visitors', label: '访客' },
  ];

  return (
    <div style={{
      width: '280px',
      backgroundColor: theme.tokens.surface,
      borderRight: `1px solid ${theme.tokens.border}`,
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
    }}>
      {/* Tab 切换 */}
      <div style={{
        display: 'flex',
        padding: '0 12px',
        borderBottom: `1px solid ${theme.tokens.border}`,
      }}>
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              if (tab.key === 'profile') onSelectProfile();
              else if (tab.key === 'visitors' && onSelectVisitors) onSelectVisitors();
            }}
            style={{
              flex: 1,
              padding: '14px 8px',
              fontSize: '13px',
              color: activeTab === tab.key ? theme.tokens.primary : theme.tokens.textMuted,
              backgroundColor: 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.key ? `2px solid ${theme.tokens.primary}` : '2px solid transparent',
              cursor: 'pointer',
              fontWeight: activeTab === tab.key ? 500 : 400,
              transition: 'all 0.2s ease',
              fontFamily: 'inherit',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 内容 */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {activeTab === 'conversations' && (
          <ConversationList
            userId={userId}
            activeId={activeConversationId}
            onSelect={onSelectConversation}
          />
        )}
        {activeTab === 'profile' && (
          <ProfilePanel userId={userId} onTalkAbout={() => onSelectProfile()} />
        )}
        {activeTab === 'visitors' && (
          <div style={{ padding: '20px', color: theme.tokens.textMuted, fontSize: '13px' }}>
            暂无访客记录
          </div>
        )}
      </div>
    </div>
  );
}
