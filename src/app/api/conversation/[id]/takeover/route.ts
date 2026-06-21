import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

// POST: 接管或交还
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { id: conversationId } = await params;
  const body = await request.json();
  const { action } = body; // 'takeover' | 'release'

  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (convList.length === 0 || convList[0].userId !== session.id) {
    return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  }

  if (action === 'takeover') {
    await db.update(conversations)
      .set({ isOwnerInControl: true, updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
    return NextResponse.json({ status: 'took_over' });
  }

  if (action === 'release') {
    await db.update(conversations)
      .set({ isOwnerInControl: false, updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
    return NextResponse.json({ status: 'released' });
  }

  return NextResponse.json({ error: '无效操作' }, { status: 400 });
}
