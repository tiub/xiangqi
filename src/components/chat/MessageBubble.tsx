'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { MessageMetadata } from '@/types';

export interface MessageBubbleProps {
  role: 'user' | 'assistant' | 'avatar' | 'owner_override' | 'system';
  content: string;
  isDraft?: boolean;
  status?: 'visible' | 'pending' | 'cancelled';
  revealAt?: Date | null;
  onCancel?: () => void;
  timestamp?: Date;
  viewerRole?: 'user' | 'owner_override';
  // 右键菜单 — 由 MessageList 统一管理弹层
  onContextMenu?: (e: React.MouseEvent) => void;
  // metadata.kind === 'sticker' 时切换为 sticker 渲染（无气泡容器，emoji 大字 / 图片）
  metadata?: MessageMetadata;
}

export function MessageBubble({
  role,
  content,
  isDraft,
  status = 'visible',
  revealAt,
  onCancel,
  timestamp,
  viewerRole = 'user',
  onContextMenu,
  metadata,
}: MessageBubbleProps) {
  const { theme } = useTheme();
  const mt = theme.components.message;

  // 表情包消息：走独立渲染分支（无气泡容器/无背景色，像微信表情那样直接显示）
  if (metadata?.kind === 'sticker') {
    return (
      <StickerBubble
        role={role}
        metadata={metadata}
        isDraft={isDraft}
        status={status}
        isPending={status === 'pending'}
        revealAt={revealAt}
        onCancel={onCancel}
        timestamp={timestamp}
        viewerRole={viewerRole}
        onContextMenu={onContextMenu}
      />
    );
  }

  // 倒计时：pending 状态下计算 revealAt - now 的剩余秒数
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() =>
    status === 'pending' && revealAt
      ? Math.max(0, Math.ceil((revealAt.getTime() - Date.now()) / 1000))
      : null
  );
  // pending 气泡整体可点击取消 — hover 微抬不透明度作为可点提示
  const [isHovered, setIsHovered] = useState(false);
  useEffect(() => {
    if (status !== 'pending' || !revealAt) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const s = Math.max(0, Math.ceil((revealAt.getTime() - Date.now()) / 1000));
      setSecondsLeft(s);
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [status, revealAt]);

  const isSystem = role === 'system';
  const isPending = status === 'pending';
  const isCancelled = status === 'cancelled';

  // AI 分身就是主人本人，视觉上不区分 avatar / owner_override
  const isMe = viewerRole === 'owner_override'
    ? (role === 'avatar' || role === 'owner_override' || role === 'assistant')
    : (role === 'user');

  let variant = mt.ai;
  if (isMe) variant = mt.user;
  if (isSystem) variant = mt.system;

  // 系统消息：居中、轻量、像低语
  if (isSystem) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, ease: theme.motion.easing.entrance }}
        className="flex w-full justify-center"
        style={{ marginBottom: '12px' }}
      >
        <span
          className="text-[12px]"
          style={{
            color: variant.text,
            opacity: 0.7,
            letterSpacing: '0.05em',
            fontFamily: 'var(--font-body)',
          }}
        >
          {content}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: theme.motion.easing.entrance }}
      className="flex w-full flex-col"
      style={{ alignItems: isMe ? 'flex-end' : 'flex-start', marginBottom: '16px' }}
    >
      {/* 包装层：承载气泡 + 浮动倒计时徽章。
          徽章作为气泡的兄弟节点，独立于气泡的 opacity，不会被压暗。 */}
      <div
        className="relative"
        style={{ maxWidth: mt.maxWidth }}
        onContextMenu={onContextMenu}
      >
        <div
          className="relative text-[15px]"
          style={{
            padding: '11px 16px',
            borderRadius: mt.radius,
            // 始终沿用正常气泡配色 — pending/cancelled 只靠降低不透明度变"灰一点"
            backgroundColor: variant.background,
            color: variant.text,
            border: variant.border ?? 'none',
            boxShadow: (isDraft || isPending || isCancelled) ? 'none' : (variant.shadow ?? 'none'),
            opacity: isDraft
              ? 0.65
              : isPending
              ? (isHovered ? 0.72 : 0.55)
              : isCancelled
              ? 0.5
              : 1,
            outline: isDraft ? `1px dashed ${theme.tokens.border}` : 'none',
            outlineOffset: isDraft ? '3px' : 0,
            wordBreak: 'break-word',
            fontFamily: 'var(--font-body)',
            lineHeight: 1.65,
            letterSpacing: '0.01em',
            // pending 气泡整体可点击取消
            cursor: isPending && onCancel ? 'pointer' : 'default',
          }}
          onClick={isPending && onCancel ? onCancel : undefined}
          onMouseEnter={isPending && onCancel ? () => setIsHovered(true) : undefined}
          onMouseLeave={isPending && onCancel ? () => setIsHovered(false) : undefined}
          role={isPending && onCancel ? 'button' : undefined}
          title={isPending && onCancel ? '点击取消发送' : undefined}
          aria-label={isPending && onCancel ? `取消发送，剩余 ${secondsLeft ?? ''} 秒` : undefined}
        >
          {content}
        </div>

        {/* pending：浮现的半透明倒计时徽章（仅展示倒计时，点击由气泡本体承担） */}
        {isPending && secondsLeft !== null && (
          <span
            className="absolute -top-2 -right-2 flex items-center justify-center rounded-full"
            style={{
              minWidth: '22px',
              height: '22px',
              padding: '0 6px',
              backgroundColor: theme.tokens.surfaceOverlay,
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              border: `1px solid ${theme.tokens.border}`,
              color: theme.tokens.primary,
              pointerEvents: 'none',
            }}
          >
            <span className="text-[10px] font-semibold" style={{ letterSpacing: '0.02em' }}>
              {secondsLeft}s
            </span>
          </span>
        )}
      </div>

      {/* cancelled 状态：取消/重发/编辑等操作统一收归右键菜单
          （pending 仍保留点击取消 — 时间敏感，需即时操作） */}

      {timestamp && !isSystem && !isPending && !isCancelled && (
        <span
          className="mt-1.5 text-[10px]"
          style={{ color: theme.tokens.textMuted, opacity: 0.5, letterSpacing: '0.03em' }}
        >
          {timestamp.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      )}
    </motion.div>
  );
}

// ===== StickerBubble — 表情包气泡（独立组件）=====
//
// 设计要点：
// - 无气泡容器（无背景色/边框），像微信表情那样直接显示
// - emoji 类型用大字号渲染（避免引入额外字体/图片资源）
// - image 类型用 img，限制最大 120x120，圆角避免硬边
// - pending 状态保留可点击取消 + 倒计时徽章（与文字气泡一致的交互）
// - 仍支持右键菜单（引用 / 复制 / 取消 / 重发）— metadata 已带 alt/label 可读
interface StickerBubbleProps {
  role: 'user' | 'assistant' | 'avatar' | 'owner_override' | 'system';
  metadata: MessageMetadata;
  isDraft?: boolean;
  status?: 'visible' | 'pending' | 'cancelled';
  isPending: boolean;
  revealAt?: Date | null;
  onCancel?: () => void;
  timestamp?: Date;
  viewerRole?: 'user' | 'owner_override';
  onContextMenu?: (e: React.MouseEvent) => void;
}

function StickerBubble({
  role,
  metadata,
  isDraft,
  status,
  isPending,
  revealAt,
  onCancel,
  timestamp,
  viewerRole = 'user',
  onContextMenu,
}: StickerBubbleProps) {
  const { theme } = useTheme();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() =>
    isPending && revealAt
      ? Math.max(0, Math.ceil((revealAt.getTime() - Date.now()) / 1000))
      : null
  );
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!isPending || !revealAt) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const s = Math.max(0, Math.ceil((revealAt.getTime() - Date.now()) / 1000));
      setSecondsLeft(s);
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [isPending, revealAt]);

  const isCancelled = status === 'cancelled';
  const isMe = viewerRole === 'owner_override'
    ? (role === 'avatar' || role === 'owner_override' || role === 'assistant')
    : (role === 'user');

  const isEmoji = metadata.src && metadata.src.length <= 8; // 单字符或带 ZWJ 的复合 emoji 一般 ≤ 8 字节
  const renderable = metadata.src || '';
  const altText = metadata.alt || metadata.label || '表情';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: theme.motion.easing.entrance }}
      className="flex w-full flex-col"
      style={{ alignItems: isMe ? 'flex-end' : 'flex-start', marginBottom: '12px' }}
    >
      <div
        className="relative inline-flex items-center justify-center"
        onContextMenu={onContextMenu}
        style={{
          opacity: isDraft
            ? 0.65
            : isPending
            ? (isHovered ? 0.78 : 0.6)
            : isCancelled
            ? 0.5
            : 1,
          outline: isDraft ? `1px dashed ${theme.tokens.border}` : 'none',
          outlineOffset: isDraft ? '4px' : 0,
          borderRadius: '8px',
          cursor: isPending && onCancel ? 'pointer' : 'default',
        }}
        onClick={isPending && onCancel ? onCancel : undefined}
        onMouseEnter={isPending && onCancel ? () => setIsHovered(true) : undefined}
        onMouseLeave={isPending && onCancel ? () => setIsHovered(false) : undefined}
        role={isPending && onCancel ? 'button' : undefined}
        title={isPending && onCancel ? '点击取消发送' : altText}
        aria-label={isPending && onCancel ? `取消发送，剩余 ${secondsLeft ?? ''} 秒` : altText}
      >
        {isEmoji ? (
          <span
            style={{
              fontSize: '48px',
              lineHeight: 1.2,
              fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif',
              padding: '2px 4px',
              userSelect: 'none',
            }}
          >
            {renderable}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={renderable}
            alt={altText}
            style={{
              maxWidth: '120px',
              maxHeight: '120px',
              borderRadius: '8px',
              display: 'block',
            }}
            draggable={false}
          />
        )}

        {/* pending 倒计时徽章 — 与文字气泡一致 */}
        {isPending && secondsLeft !== null && (
          <span
            className="absolute -top-2 -right-2 flex items-center justify-center rounded-full"
            style={{
              minWidth: '22px',
              height: '22px',
              padding: '0 6px',
              backgroundColor: theme.tokens.surfaceOverlay,
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              border: `1px solid ${theme.tokens.border}`,
              color: theme.tokens.primary,
              pointerEvents: 'none',
            }}
          >
            <span className="text-[10px] font-semibold" style={{ letterSpacing: '0.02em' }}>
              {secondsLeft}s
            </span>
          </span>
        )}
      </div>

      {timestamp && !isPending && !isCancelled && (
        <span
          className="mt-1.5 text-[10px]"
          style={{ color: theme.tokens.textMuted, opacity: 0.5, letterSpacing: '0.03em' }}
        >
          {timestamp.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      )}
    </motion.div>
  );
}

