import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

// POST: 主人把"被 AI 取消的回复"之前的那条 user 消息复制到新记录 → 重新起 debounce timer
// Body: { sourceUserMessageId: string }
// 行为：读 sourceUserMessageId 的 content，写一条新 user 消息 (新 id)，后端会按现有 avatar_chat
// 路径走（每发一条都触发 debounce 重置 — 即不需要专门起 timer，直接复用 POST /message 流程）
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
  const { sourceUserMessageId } = body;
  if (!sourceUserMessageId) {
    return NextResponse.json({ error: '缺少 sourceUserMessageId' }, { status: 400 });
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

  // 读源 user 消息
  const srcList = await db.select()
    .from(messages)
    .where(and(
      eq(messages.id, sourceUserMessageId),
      eq(messages.conversationId, conversationId),
    ))
    .limit(1);
  if (srcList.length === 0) {
    return NextResponse.json({ error: '源消息不存在' }, { status: 404 });
  }
  const src = srcList[0];
  if (src.role !== 'user') {
    return NextResponse.json({ error: '只能重发 user 类型的消息' }, { status: 400 });
  }

  // 直接复用 avatar_chat POST 流程
  // （把写消息 + 起 debounce 集中在 message/route.ts 避免重复逻辑）
  // 这里做最简：直接 fetch 同接口 /message POST
  // 但为了不制造内部 HTTP 调用，改成 import 内部 handler
  const { POST: messagePost } = await import('../message/route');
  return messagePost(
    new NextRequest(request.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: src.content }),
    }),
    { params: Promise.resolve({ id: conversationId }) }
  );
}
