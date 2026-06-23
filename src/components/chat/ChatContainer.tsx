'use client';

import React, { useCallback } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageList } from './MessageList';
import { ChatInput } from './ChatInput';
import type { Message } from '@/types';

interface ChatContainerProps {
  messages: Array<Message>;
  onSendMessage: (content: string) => void;
  placeholder?: string;
  modeLabel?: string;
  emptyHint?: string;
  viewerRole?: 'user' | 'owner_override';
  isTyping?: boolean;
  typingText?: string;
  onCancelMessage?: (messageId: string) => void;
  onResendMessage?: (messageId: string) => void;
}

export function ChatContainer({
  messages,
  onSendMessage,
  placeholder,
  modeLabel,
  emptyHint,
  viewerRole,
  isTyping,
  typingText,
  onCancelMessage,
  onResendMessage,
}: ChatContainerProps) {
  const { theme } = useTheme();

  return (
    <div className="relative flex h-full flex-col">
      {modeLabel && (
        <div
          className="flex flex-shrink-0 items-center justify-center gap-2 px-6 py-2 text-center text-[11px]"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            color: theme.tokens.textMuted,
            backgroundColor: theme.tokens.surfaceOverlay,
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            letterSpacing: '0.06em',
          }}
        >
          <span
            className="h-1 w-1 rounded-full"
            style={{ backgroundColor: theme.tokens.primary, opacity: 0.6 }}
          />
          {modeLabel}
        </div>
      )}
      <MessageList
        messages={messages}
        emptyHint={emptyHint}
        viewerRole={viewerRole}
        isTyping={isTyping}
        typingText={typingText}
        onCancelMessage={onCancelMessage}
        onResendMessage={onResendMessage}
      />
      <ChatInput onSend={onSendMessage} placeholder={placeholder} />
    </div>
  );
}
