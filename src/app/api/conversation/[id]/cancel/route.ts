import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

// POST: 主人取消某条 pending 的 avatar 消息
// Body: { messageId: string }
// 权限: 仅主人对 ownerUserId == session.id 的对话有权限
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { id: conversationId } = await params;
  const body = await request.json();
  const { messageId } = body;
  if (!messageId) return NextResponse.json({ error: '缺少 messageId' }, { status: 400 });

  // 验证对话归属
  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);
  if (convList.length === 0) return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  const conv = convList[0];
  if (conv.userId !== session.id) return NextResponse.json({ error: '无权操作' }, { status: 403 });

  // 只有 pending 状态的 avatar 消息可被取消
  // (visible 已是访客可见的；cancelled 重复取消无意义)
  const result = await db.update(messages)
    .set({ status: 'cancelled' })
    .where(and(
      eq(messages.id, messageId),
      eq(messages.conversationId, conversationId),
      eq(messages.status, 'pending'),
    ))
    .returning({ id: messages.id });

  if (result.length === 0) {
    return NextResponse.json({ error: '消息不可被取消（不存在或已可见）' }, { status: 409 });
  }
  return NextResponse.json({ ok: true, cancelledId: result[0].id });
}
