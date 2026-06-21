import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, desc, and } from 'drizzle-orm';

// GET: 列出指定访客的所有对话
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ visitorId: string }> }
) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { visitorId } = await params;
  const convs = await db.select({
    id: conversations.id,
    isOwnerInControl: conversations.isOwnerInControl,
    createdAt: conversations.createdAt,
    updatedAt: conversations.updatedAt,
  }).from(conversations)
    .where(and(
      eq(conversations.userId, session.id),
      eq(conversations.type, 'avatar_chat'),
      eq(conversations.visitorSessionId, visitorId),
    ))
    .orderBy(desc(conversations.updatedAt));

  return NextResponse.json({ conversations: convs });
}
