'use client';

import React, { useRef, useEffect, useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Quote, RotateCcw, Pencil } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageBubble, type MessageBubbleProps } from './MessageBubble';
import { MessageContextMenu, type ContextMenuItem } from './MessageContextMenu';
import { TypingIndicator } from './TypingIndicator';
import type { Message, QuoteRef } from '@/types';

interface MessageListProps {
  messages: Array<Message & { isDraft?: boolean }>;
  emptyHint?: string;
  viewerRole?: 'user' | 'owner_override';
  isTyping?: boolean;
  typingText?: string;
  // 主人预览窗口交互
  onCancelMessage?: (messageId: string) => void;
  onResendMessage?: (messageId: string) => void;
  // 右键菜单：引用 / 编辑
  onQuoteMessage?: (q: QuoteRef) => void;
  onEditMessage?: (content: string) => void;
}

export function MessageList({
  messages,
  emptyHint = '开始一段对话吧',
  viewerRole,
  isTyping = false,
  typingText,
  onCancelMessage,
  onResendMessage,
  onQuoteMessage,
  onEditMessage,
}: MessageListProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  // 是否"贴底"：用户在底部时新消息自动滚到底；用户往上翻看历史时不强制拉回，
  // 否则轮询 setMessages（即便内容未变）会每 1.2~2s 把用户拽回最新消息。
  const stickToBottomRef = useRef(true);
  const prevFirstIdRef = useRef<string | undefined>(undefined);

  // 右键菜单状态 — 同一时刻只开一个
  const [ctxMenu, setCtxMenu] = useState<{ msgId: string; x: number; y: number } | null>(null);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }, []);

  useEffect(() => {
    const firstId = messages[0]?.id;
    // 切换对话（首条 id 变化）或首次加载：重置贴底，回到底部
    if (firstId !== prevFirstIdRef.current) {
      prevFirstIdRef.current = firstId;
      stickToBottomRef.current = true;
    }
    if (!stickToBottomRef.current) return;
    const el = containerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleContextMenu = useCallback((e: React.MouseEvent, msgId: string) => {
    e.preventDefault();
    setCtxMenu({ msgId, x: e.clientX, y: e.clientY });
  }, []);

  // 说话人标签 — 用于引用块显示"引用 谁"
  const getSpeakerLabel = useCallback((msg: Message) => {
    const isMe = viewerRole === 'owner_override'
      ? (msg.role === 'avatar' || msg.role === 'owner_override' || msg.role === 'assistant')
      : (msg.role === 'user');
    return isMe ? '我' : '对方';
  }, [viewerRole]);

  // 根据消息状态/角色组装菜单项
  const buildItems = useCallback((msg: Message & { isDraft?: boolean }): ContextMenuItem[] => {
    const items: ContextMenuItem[] = [];
    const status = msg.status;
    const isCancelled = status === 'cancelled';

    // 被取消的消息：重新发送 / 编辑（复制到对话框）
    if (isCancelled && onResendMessage) {
      items.push({
        key: 'resend',
        label: '重新发送',
        icon: <RotateCcw size={13} />,
        onClick: () => onResendMessage(msg.id),
      });
    }
    if (isCancelled && onEditMessage) {
      items.push({
        key: 'edit',
        label: '编辑',
        icon: <Pencil size={13} />,
        onClick: () => onEditMessage(msg.content),
      });
    }

    // 所有消息：复制 / 引用
    items.push({
      key: 'copy',
      label: '复制',
      icon: <Copy size={13} />,
      onClick: () => {
        try {
          void navigator.clipboard?.writeText(msg.content);
        } catch {
          // 非 secure context 或无权限 — 静默失败，不打断菜单
        }
      },
    });
    if (onQuoteMessage) {
      items.push({
        key: 'quote',
        label: '引用',
        icon: <Quote size={13} />,
        onClick: () => onQuoteMessage({
          id: msg.id,
          content: msg.content,
          speakerLabel: getSpeakerLabel(msg),
        }),
      });
    }
    return items;
  }, [onResendMessage, onEditMessage, onQuoteMessage, getSpeakerLabel]);

  const ctxMessage = ctxMenu ? messages.find(m => m.id === ctxMenu.msgId) : null;
  const ctxItems = ctxMessage ? buildItems(ctxMessage) : [];

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex flex-1 flex-col overflow-y-auto"
      style={{
        backgroundColor: 'transparent',
        scrollBehavior: 'smooth',
      }}
    >
      <div className="mx-auto flex w-full max-w-[880px] flex-col px-6 py-8 sm:px-10 xl:max-w-[960px] 2xl:max-w-[1040px]">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: theme.motion.easing.entrance }}
            className="flex flex-1 flex-col items-center justify-center gap-6 py-20 text-center"
          >
            {/* 优雅的空状态 — 呼吸的光晕 */}
            <div className="relative flex items-center justify-center" style={{ width: '72px', height: '72px' }}>
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundColor: theme.tokens.primaryMuted,
                  animation: 'breathe 4s ease-in-out infinite',
                }}
              />
              <div
                className="absolute rounded-full"
                style={{
                  inset: '12px',
                  backgroundColor: theme.tokens.primary,
                  opacity: 0.15,
                  animation: 'breathe 4s ease-in-out infinite reverse',
                }}
              />
              <motion.span
                className="relative text-2xl"
                style={{ color: theme.tokens.primary, opacity: 0.8 }}
                animate={{ y: [0, -3, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              >
                ✦
              </motion.span>
            </div>
            <span
              className="text-[14px]"
              style={{
                color: theme.tokens.textMuted,
                letterSpacing: '0.04em',
                lineHeight: 1.8,
                maxWidth: '320px',
              }}
            >
              {emptyHint}
            </span>
          </motion.div>
        )}

        {messages.map((msg, index) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              delay: Math.min(index * 0.03, 0.2),
              ease: theme.motion.easing.entrance,
            }}
          >
            <MessageBubble
              role={msg.role as MessageBubbleProps['role']}
              content={msg.content}
              isDraft={msg.isDraft}
              status={msg.status}
              revealAt={msg.revealAt ? new Date(msg.revealAt) : null}
              onCancel={onCancelMessage ? () => onCancelMessage(msg.id) : undefined}
              timestamp={new Date(msg.createdAt)}
              viewerRole={viewerRole}
              onContextMenu={(e) => handleContextMenu(e, msg.id)}
              metadata={msg.metadata}
            />
          </motion.div>
        ))}

        {isTyping && <TypingIndicator text={typingText} />}
      </div>

      {ctxMenu && ctxMessage && ctxItems.length > 0 && (
        <MessageContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={ctxItems}
          onClose={() => setCtxMenu(null)}
        />
      )}
    </div>
  );
}
