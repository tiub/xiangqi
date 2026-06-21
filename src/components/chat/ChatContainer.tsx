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
  disabled?: boolean;
  isTyping?: boolean;
  emptyHint?: string;
  viewerRole?: 'user' | 'owner_override';
}

export function ChatContainer({
  messages,
  onSendMessage,
  placeholder,
  modeLabel,
  disabled,
  isTyping,
  emptyHint,
  viewerRole,
}: ChatContainerProps) {
  const { theme } = useTheme();

  const handleSend = useCallback((content: string) => {
    if (disabled) return;
    onSendMessage(content);
  }, [onSendMessage, disabled]);

  return (
    <div className="relative flex h-full flex-col">
      {modeLabel && (
        <div
          className="flex items-center justify-center gap-2 px-6 py-2.5 text-center text-xs"
          style={{
            borderBottom: `1px solid ${theme.tokens.border}`,
            color: theme.tokens.textMuted,
            backgroundColor: theme.tokens.surface,
            letterSpacing: '0.05em',
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.tokens.primary }} />
          {modeLabel}
        </div>
      )}
      <MessageList messages={messages} isTyping={isTyping ?? false} emptyHint={emptyHint} viewerRole={viewerRole} />
      <ChatInput onSend={handleSend} placeholder={placeholder} disabled={disabled} />
    </div>
  );
}
