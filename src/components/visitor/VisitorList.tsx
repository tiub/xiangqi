'use client';

import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Mail, Pin, PinOff, EyeOff } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageContextMenu, type ContextMenuItem } from '@/components/chat/MessageContextMenu';

export interface VisitorItem {
  id: string;
  index: number;
  label: string;
  conversationCount: number;
  unreadCount?: number;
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
  pinnedIds?: string[];
  onTogglePin?: (id: string) => void;
  onHide?: (id: string) => void;
}

// 列表项排序：置顶 > 有未读 > 普通；同组内按最近消息时间倒序
function sortVisitors(list: VisitorItem[], pinnedIds: string[]): VisitorItem[] {
  const pinnedSet = new Set(pinnedIds);
  const ts = (v: VisitorItem) => v.lastMessageAt ? new Date(v.lastMessageAt).getTime() : 0;
  return [...list].sort((a, b) => {
    const ap = pinnedSet.has(a.id) ? 2 : (a.unreadCount && a.unreadCount > 0 ? 1 : 0);
    const bp = pinnedSet.has(b.id) ? 2 : (b.unreadCount && b.unreadCount > 0 ? 1 : 0);
    if (ap !== bp) return bp - ap;
    return ts(b) - ts(a);
  });
}

export function VisitorList({
  visitors,
  loading,
  error,
  onSelect,
  activeVisitorId,
  pinnedIds = [],
  onTogglePin,
  onHide,
}: VisitorListProps) {
  const { theme } = useTheme();
  const [menu, setMenu] = useState<{ x: number; y: number; visitorId: string } | null>(null);

  const handleContextMenu = useCallback((e: React.MouseEvent, visitorId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY, visitorId });
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);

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

  const sorted = sortVisitors(visitors, pinnedIds);
  const pinnedSet = new Set(pinnedIds);

  // 右键菜单项
  const menuItems: ContextMenuItem[] = menu
    ? [
        {
          key: 'pin',
          label: pinnedSet.has(menu.visitorId) ? '取消置顶' : '置顶',
          icon: pinnedSet.has(menu.visitorId) ? <PinOff size={13} /> : <Pin size={13} />,
          onClick: () => onTogglePin?.(menu.visitorId),
        },
        {
          key: 'hide',
          label: '隐藏',
          icon: <EyeOff size={13} />,
          onClick: () => onHide?.(menu.visitorId),
          danger: true,
        },
      ]
    : [];

  // ===== 来信列表 — 每条像一封短信 =====
  return (
    <>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          padding: '10px 10px',
        }}
      >
        {sorted.map((v, index) => {
          const lastText = v.lastMessage?.content
            ? v.lastMessage.content.slice(0, 48) + (v.lastMessage.content.length > 48 ? '…' : '')
            : '（暂无言）';
          const lastAt = v.lastMessageAt ? new Date(v.lastMessageAt) : null;
          const atText = lastAt
            ? lastAt.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
            : '';
          const isActive = activeVisitorId === v.id;
          const isPinned = pinnedSet.has(v.id);
          const unread = v.unreadCount ?? 0;

          return (
            <motion.button
              key={v.id}
              onClick={() => onSelect(v)}
              onContextMenu={(e) => handleContextMenu(e, v.id)}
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

              {/* 寄件人 + 时间 + 未读数 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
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
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  {isPinned && (
                    <Pin
                      size={11}
                      style={{ color: theme.tokens.primary, opacity: 0.7, flexShrink: 0 }}
                    />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {v.label}
                  </span>
                </span>
                <span
                  style={{
                    fontSize: '10.5px',
                    color: theme.tokens.textMuted,
                    opacity: 0.7,
                    fontFamily: theme.fonts.mono,
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {unread > 0 && (
                    <span
                      style={{
                        minWidth: '16px',
                        height: '16px',
                        padding: '0 5px',
                        borderRadius: '8px',
                        backgroundColor: theme.tokens.primary,
                        color: theme.tokens.textInverse,
                        fontSize: '10px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        lineHeight: 1,
                      }}
                    >
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                  {atText}
                </span>
              </div>

              {/* 来信预览 — 引文感 */}
              <div
                style={{
                  fontSize: '12.5px',
                  color: unread > 0 ? theme.tokens.text : theme.tokens.textMuted,
                  lineHeight: 1.65,
                  marginBottom: '6px',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  fontFamily: theme.fonts.body,
                  fontWeight: unread > 0 ? 500 : 400,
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

      {menu && (
        <MessageContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems}
          onClose={closeMenu}
        />
      )}
    </>
  );
}
