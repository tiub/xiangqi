import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, desc, and, inArray } from 'drizzle-orm';

// GET: 列出当前主人所有访客对话 (按 visitorSessionId 分组)
//
// 返回字段语义：
//   conversationCount — 该访客发过的消息往返次数（按 role='user' 的消息数计）
//                       不再用 conversations.length（同 visitorSessionId 永远复用同一条对话，
//                       旧实现永远返回 1，与实际"聊过几次"的直觉相悖）
//   unreadCount        — 该访客在主人上次查看之后新增的可见消息数
//                       主人端通过 header `x-owner-seen` 传 JSON { visitorId: ts }
//                       未传或该 visitorId 未记录过 → 全部 visible 视为未读
//                       排除 role='owner_override'（主人自己发的）
export async function GET(request: NextRequest) {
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

  // 查所有相关消息（按 createdAt desc，rowid 兜底已在 GET /conversation/[id] 处理过；这里只用作统计+取最近一条）
  const convIds = convs.map(c => c.id);
  const allMsgs = await db.select({
    conversationId: messages.conversationId,
    content: messages.content,
    role: messages.role,
    status: messages.status,
    createdAt: messages.createdAt,
  }).from(messages)
    .where(inArray(messages.conversationId, convIds))
    .orderBy(desc(messages.createdAt));

  // 按 conversationId 分组（保持 desc 顺序，[0] 即最近一条）
  const msgByConv = new Map<string, typeof allMsgs>();
  for (const m of allMsgs) {
    let arr = msgByConv.get(m.conversationId);
    if (!arr) {
      arr = [];
      msgByConv.set(m.conversationId, arr);
    }
    arr.push(m);
  }

  // 解析主人端 seen map: { visitorId: lastSeenTimestampMs }
  let seenMap: Record<string, number> = {};
  try {
    const seenHeader = request.headers.get('x-owner-seen');
    if (seenHeader) seenMap = JSON.parse(seenHeader);
  } catch {}

  // 按 visitorSessionId 分组
  const visitorMap = new Map<string, {
    visitorSessionId: string;
    conversations: typeof convs;
    lastMessageAt: Date | null;
    userMessageCount: number;
    unreadCount: number;
    lastMessage: { content: string; role: string; createdAt: Date } | null;
  }>();

  for (const c of convs) {
    const vid = c.visitorSessionId || 'unknown';
    if (!visitorMap.has(vid)) {
      visitorMap.set(vid, {
        visitorSessionId: vid,
        conversations: [],
        lastMessageAt: null,
        userMessageCount: 0,
        unreadCount: 0,
        lastMessage: null,
      });
    }
    const v = visitorMap.get(vid)!;
    v.conversations.push(c);

    const convMsgs = msgByConv.get(c.id) ?? [];
    if (convMsgs.length > 0) {
      // 最近一条 — 全局跨对话比较
      const lm = convMsgs[0];
      if (!v.lastMessageAt || lm.createdAt > v.lastMessageAt) {
        v.lastMessageAt = lm.createdAt;
        v.lastMessage = { content: lm.content, role: lm.role, createdAt: lm.createdAt };
      }
    }

    // user 消息数（每条算一次往返）
    for (const m of convMsgs) {
      if (m.role === 'user') v.userMessageCount++;
    }

    // 未读数：since 之后的 visible 消息，排除主人自己发的
    const seenTs = seenMap[vid] || 0;
    for (const m of convMsgs) {
      if (m.status !== 'visible') continue;
      if (m.role === 'owner_override') continue;
      const mTs = new Date(m.createdAt).getTime();
      if (seenTs === 0 || mTs > seenTs) v.unreadCount++;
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
      return {
        id: v.visitorSessionId,
        index: i + 1,
        label: `访客 #${i + 1}`,
        conversationCount: v.userMessageCount,
        unreadCount: v.unreadCount,
        latestConversationId: mostRecent?.id,
        isOwnerInControl: mostRecent?.isOwnerInControl || false,
        lastMessage: v.lastMessage,
        lastMessageAt: v.lastMessageAt,
      };
    });

  return NextResponse.json({ visitors });
}
