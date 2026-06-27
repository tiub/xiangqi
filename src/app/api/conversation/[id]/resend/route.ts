import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

// POST: 主人重新发送一条"被取消的 avatar 回复"
// Body: { messageId: string }  — 被取消的那条 avatar 消息 id
//
// 语义：用原消息内容创建一条新消息，直接 visible（不经过 pending 预览窗口），
// 出现在对话最新位置（新 createdAt）。
//   - 不调 LLM（用原内容，不重新生成）
//   - 不恢复原 cancelled 消息（保留 cancelled 作为主人端历史记录，AI 和访客不可见）
//   - 直接 visible，访客立即可见
//
// 权限：仅主人
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { id: conversationId } = await params;
  const body = await request.json();
  const { messageId } = body;
  if (!messageId) {
    return NextResponse.json({ error: '缺少 messageId' }, { status: 400 });
  }

  // 验证对话归属
  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);
  if (convList.length === 0) return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  const conv = convList[0];
  if (conv.userId !== session.id) return NextResponse.json({ error: '无权操作' }, { status: 403 });
  if (conv.type !== 'avatar_chat') {
    return NextResponse.json({ error: '只对访客对话有效' }, { status: 400 });
  }

  // 校验目标消息确实是被取消的 avatar 消息
  const msgList = await db.select()
    .from(messages)
    .where(and(
      eq(messages.id, messageId),
      eq(messages.conversationId, conversationId),
    ))
    .limit(1);
  if (msgList.length === 0) {
    return NextResponse.json({ error: '消息不存在' }, { status: 404 });
  }
  const msg = msgList[0];
  if (msg.role !== 'avatar') {
    return NextResponse.json({ error: '只能重发 avatar 消息' }, { status: 400 });
  }
  if (msg.status !== 'cancelled') {
    return NextResponse.json({ error: '只能重发已取消的消息' }, { status: 400 });
  }

  // 用原内容创建新消息：新 id、新 createdAt（now）、直接 visible
  // 原 cancelled 消息保持 cancelled（主人端历史可见，AI/访客不可见）
  const newMsgId = crypto.randomUUID();
  await db.insert(messages).values({
    id: newMsgId,
    conversationId,
    role: 'avatar',
    content: msg.content,
    status: 'visible',
  });

  return NextResponse.json({ ok: true, newMessageId: newMsgId });
}
