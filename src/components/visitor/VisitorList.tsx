'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Mail } from 'lucide-react';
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
  visitors: VisitorItem[];
  loading: boolean;
  error: string | null;
  onSelect: (visitor: VisitorItem) => void;
  activeVisitorId?: string | null;
}

export function VisitorList({ visitors, loading, error, onSelect, activeVisitorId }: VisitorListProps) {
  const { theme } = useTheme();

  // ===== 加载态 — 信纸骨架 =====
  if (loading) {
    return (
      <div style={{ padding: '12px 12px' }}>
        {[1, 2, 3].map(i => (
          <div
            key={i}
            className="skeleton"
            style={{
              height: '92px',
              marginBottom: '8px',
              borderRadius: 'var(--radius-md)',
            }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: '32px 20px',
          textAlign: 'center',
          color: theme.tokens.textMuted,
          fontSize: '13px',
          lineHeight: 1.7,
          fontFamily: theme.fonts.body,
        }}
      >
        {error}
      </div>
    );
  }

  // ===== 空态 — 还没有来信 =====
  if (visitors.length === 0) {
    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          color: theme.tokens.textMuted,
          fontFamily: theme.fonts.body,
        }}
      >
        <div
          className="animate-breathe"
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: theme.tokens.primaryMuted,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 18px',
          }}
        >
          <Mail size={20} style={{ color: theme.tokens.primary, opacity: 0.7 }} />
        </div>
        <div style={{ fontSize: '13px', letterSpacing: '0.05em', color: theme.tokens.text }}>
          还没有来信
        </div>
        <div style={{ fontSize: '11.5px', marginTop: '8px', opacity: 0.7, lineHeight: 1.7 }}>
          把你的相期链接分享出去<br />
          <span style={{ fontFamily: theme.fonts.mono, opacity: 0.6 }}>/r/你的用户名</span>
        </div>
      </div>
    );
  }

  // ===== 来信列表 — 每条像一封短信 =====
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        padding: '10px 10px',
      }}
    >
      {visitors.map((v, index) => {
        const lastText = v.lastMessage?.content
          ? v.lastMessage.content.slice(0, 48) + (v.lastMessage.content.length > 48 ? '…' : '')
          : '（暂无言）';
        const lastAt = v.lastMessageAt ? new Date(v.lastMessageAt) : null;
        const atText = lastAt
          ? lastAt.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
          : '';
        const isActive = activeVisitorId === v.id;

        return (
          <motion.button
            key={v.id}
            onClick={() => onSelect(v)}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.3,
              delay: Math.min(index * 0.04, 0.2),
              ease: theme.motion.easing.entrance,
            }}
            style={{
              padding: '14px 16px',
              backgroundColor: isActive ? theme.tokens.backgroundSecondary : 'transparent',
              textAlign: 'left',
              cursor: 'pointer',
              fontFamily: 'inherit',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              position: 'relative',
              transition: 'background-color 0.2s ease',
            }}
            onMouseEnter={e => {
              if (!isActive) e.currentTarget.style.backgroundColor = theme.tokens.backgroundSecondary;
            }}
            onMouseLeave={e => {
              if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            {/* 左侧细线 — 信封的隐喻 */}
            <div
              style={{
                position: 'absolute',
                left: '0px',
                top: '14px',
                bottom: '14px',
                width: '2px',
                borderRadius: '1px',
                backgroundColor: v.isOwnerInControl
                  ? theme.tokens.primary
                  : isActive
                    ? theme.tokens.primary
                    : 'transparent',
                opacity: v.isOwnerInControl || isActive ? 0.7 : 0,
                transition: 'opacity 0.2s ease',
              }}
            />

            {/* 寄件人 + 时间 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '8px',
                marginBottom: '6px',
              }}
            >
              <span
                style={{
                  fontSize: '13.5px',
                  fontWeight: 500,
                  color: isActive ? theme.tokens.primary : theme.tokens.text,
                  fontFamily: theme.fonts.heading,
                  letterSpacing: '0.02em',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  transition: 'color 0.15s ease',
                }}
              >
                {v.label}
              </span>
              <span
                style={{
                  fontSize: '10.5px',
                  color: theme.tokens.textMuted,
                  opacity: 0.7,
                  fontFamily: theme.fonts.mono,
                  flexShrink: 0,
                }}
              >
                {atText}
              </span>
            </div>

            {/* 来信预览 — 引文感 */}
            <div
              style={{
                fontSize: '12.5px',
                color: theme.tokens.textMuted,
                lineHeight: 1.65,
                marginBottom: '6px',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                fontFamily: theme.fonts.body,
              }}
            >
              {lastText}
            </div>

            {/* 底部元信息 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '10.5px',
                color: theme.tokens.textMuted,
                opacity: 0.65,
              }}
            >
              <span>{v.conversationCount} 次对话</span>
              {v.isOwnerInControl && (
                <>
                  <span style={{ opacity: 0.4 }}>·</span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: theme.tokens.primary,
                      opacity: 0.85,
                    }}
                  >
                    <span
                      style={{
                        width: '4px',
                        height: '4px',
                        borderRadius: '50%',
                        backgroundColor: theme.tokens.primary,
                      }}
                    />
                    你在回
                  </span>
                </>
              )}
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
