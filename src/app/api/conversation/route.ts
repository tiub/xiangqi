import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, users } from '@/lib/db/schema';
import { eq, desc, and } from 'drizzle-orm';
import type { ConversationType } from '@/types';
import { ensureProfileExists } from '@/lib/ai/profile-engine';

// POST: 创建新对话
export async function POST(request: NextRequest) {
  const session = await getOwnerSession();
  const body = await request.json();
  const { type, ownerId, visitorSessionId: incomingVisitorSessionId } = body;

  if (!type || !['self_talk', 'avatar_chat'].includes(type)) {
    return NextResponse.json({ error: '无效的对话类型' }, { status: 400 });
  }

  let userId: string;

  // self_talk 需要登录，使用当前用户
  if (type === 'self_talk') {
    if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });
    userId = session.id;
  } else {
    // avatar_chat 可以是访客创建，需要提供 ownerId
    if (!ownerId) {
      return NextResponse.json({ error: '缺少 ownerId' }, { status: 400 });
    }
    // 验证 ownerId 是否存在
    const owner = await db.select({ id: users.id })
      .from(users)
      .where(eq(users.id, ownerId))
      .limit(1);
    if (owner.length === 0) {
      return NextResponse.json({ error: '主人不存在' }, { status: 404 });
    }
    userId = ownerId;

    // 如果传入了 visitorSessionId，尝试恢复已有对话
    if (incomingVisitorSessionId) {
      const existing = await db.select().from(conversations)
        .where(and(
          eq(conversations.userId, ownerId),
          eq(conversations.type, 'avatar_chat'),
          eq(conversations.visitorSessionId, incomingVisitorSessionId),
        ))
        .limit(1);
      if (existing.length > 0) {
        return NextResponse.json({ conversation: existing[0] });
      }
    }
  }

  // 确保用户有画像记录（没有则创建空的）
  await ensureProfileExists(userId);

  const [conv] = await db.insert(conversations).values({
    id: crypto.randomUUID(),
    userId,
    type,
    visitorSessionId: incomingVisitorSessionId || crypto.randomUUID(),
  }).returning();

  return NextResponse.json({ conversation: conv });
}

// GET: 获取所有对话列表
export async function GET(request: NextRequest) {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') as ConversationType | null;

  const where = type === 'self_talk' || type === 'avatar_chat'
    ? and(eq(conversations.userId, session.id), eq(conversations.type, type))
    : eq(conversations.userId, session.id);

  const convs = await db.select({
    id: conversations.id,
    type: conversations.type,
    isActive: conversations.isActive,
    isOwnerInControl: conversations.isOwnerInControl,
    createdAt: conversations.createdAt,
    updatedAt: conversations.updatedAt,
  }).from(conversations)
    .where(where)
    .orderBy(desc(conversations.updatedAt));

  return NextResponse.json({ conversations: convs });
}
