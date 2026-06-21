import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

// GET: 获取对话详情和消息历史
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { id } = await params;

  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .limit(1);

  if (convList.length === 0 || convList[0].userId !== session.id) {
    return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  }

  const msgList = await db.select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(messages.createdAt);

  return NextResponse.json({
    conversation: convList[0],
    messages: msgList,
  });
}
