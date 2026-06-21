import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, desc, and, inArray } from 'drizzle-orm';

// GET: 列出当前主人所有访客对话 (按 visitorSessionId 分组)
export async function GET() {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  // 查出当前用户的所有 avatar_chat 对话
  const convs = await db.select({
    id: conversations.id,
    visitorSessionId: conversations.visitorSessionId,
    isOwnerInControl: conversations.isOwnerInControl,
    createdAt: conversations.createdAt,
    updatedAt: conversations.updatedAt,
  }).from(conversations)
    .where(and(
      eq(conversations.userId, session.id),
      eq(conversations.type, 'avatar_chat'),
    ))
    .orderBy(desc(conversations.updatedAt));

  if (convs.length === 0) {
    return NextResponse.json({ visitors: [] });
  }

  // 查每条对话的最近一条消息
  const convIds = convs.map(c => c.id);
  const lastMsgs = await db.select({
    conversationId: messages.conversationId,
    content: messages.content,
    role: messages.role,
    createdAt: messages.createdAt,
  }).from(messages)
    .where(inArray(messages.conversationId, convIds))
    .orderBy(desc(messages.createdAt));

  // 按 conversationId 找最近一条
  const lastMsgMap = new Map<string, { content: string; role: string; createdAt: Date }>();
  for (const m of lastMsgs) {
    if (!lastMsgMap.has(m.conversationId)) {
      lastMsgMap.set(m.conversationId, { content: m.content, role: m.role, createdAt: m.createdAt });
    }
  }

  // 按 visitorSessionId 分组
  const visitorMap = new Map<string, {
    visitorSessionId: string;
    conversations: typeof convs;
    lastMessageAt: Date | null;
  }>();

  for (const c of convs) {
    const vid = c.visitorSessionId || 'unknown';
    if (!visitorMap.has(vid)) {
      visitorMap.set(vid, { visitorSessionId: vid, conversations: [], lastMessageAt: null });
    }
    const v = visitorMap.get(vid)!;
    v.conversations.push(c);
    const lm = lastMsgMap.get(c.id);
    if (lm && (!v.lastMessageAt || lm.createdAt > v.lastMessageAt)) {
      v.lastMessageAt = lm.createdAt;
    }
  }

  const visitors = Array.from(visitorMap.values())
    .sort((a, b) => {
      const ta = a.lastMessageAt?.getTime() || 0;
      const tb = b.lastMessageAt?.getTime() || 0;
      return tb - ta;
    })
    .map((v, i) => {
      const mostRecent = v.conversations[0];
      const lm = mostRecent ? lastMsgMap.get(mostRecent.id) : null;
      return {
        id: v.visitorSessionId,
        index: i + 1,
        label: `访客 #${i + 1}`,
        conversationCount: v.conversations.length,
        latestConversationId: mostRecent?.id,
        isOwnerInControl: mostRecent?.isOwnerInControl || false,
        lastMessage: lm ? { content: lm.content, role: lm.role, at: lm.createdAt } : null,
        lastMessageAt: v.lastMessageAt,
      };
    });

  return NextResponse.json({ visitors });
}
