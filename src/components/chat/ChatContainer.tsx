'use client';

import React, { useCallback, useRef, useState } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { MessageList } from './MessageList';
import { ChatInput } from './ChatInput';
import type { Message, QuoteRef } from '@/types';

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
  const [draft, setDraft] = useState('');
  const [quote, setQuote] = useState<QuoteRef | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 引用：把消息塞进引用预览块，聚焦输入框等用户写回复
  const handleQuoteMessage = useCallback((q: QuoteRef) => {
    setQuote(q);
    inputRef.current?.focus();
  }, []);

  // 编辑（复制到对话框）：把消息内容灌入草稿，清掉引用，聚焦输入框
  const handleEditMessage = useCallback((content: string) => {
    setQuote(null);
    setDraft(content);
    inputRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(() => {
    const reply = draft.trim();
    if (!reply) return;
    let content = reply;
    if (quote) {
      // markdown blockquote：AI 也能识别为引用
      const quotedLines = quote.content.split('\n').map(l => `> ${l}`).join('\n');
      content = `> 引用 ${quote.speakerLabel}：\n${quotedLines}\n\n${reply}`;
    }
    onSendMessage(content);
    setDraft('');
    setQuote(null);
  }, [draft, quote, onSendMessage]);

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
        onQuoteMessage={handleQuoteMessage}
        onEditMessage={handleEditMessage}
      />
      <ChatInput
        value={draft}
        onChange={setDraft}
        onSubmit={handleSubmit}
        placeholder={placeholder}
        quote={quote}
        onClearQuote={() => setQuote(null)}
        inputRef={inputRef}
      />
    </div>
  );
}
