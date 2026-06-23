import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';

// GET: 获取对话详情和消息历史
// - 主人(session): 自己的 self_talk / avatar_chat 都可看
// - 访客(无 session, avatar_chat): 通过 ?visitorSessionId 验证匿名凭证
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getOwnerSession();
  const visitorSessionId = request.nextUrl.searchParams.get('visitorSessionId');

  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .limit(1);

  if (convList.length === 0) {
    return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  }
  const conv = convList[0];

  // 授权检查
  if (session && session.id === conv.userId) {
    // 主人：放行
  } else if (conv.type === 'avatar_chat' && visitorSessionId && visitorSessionId === conv.visitorSessionId) {
    // 访客：匿名凭证匹配
  } else {
    return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  }

  // ORDER BY createdAt 后追加 rowid 兜底 — schema 当前是秒精度，<msg> 拆出来的多条
  // 写库时可能同秒，rowid 单调递增保证顺序稳定。
  const msgList = await db.all<typeof messages.$inferSelect>(sql`
    SELECT * FROM messages
    WHERE conversation_id = ${id}
    ORDER BY created_at ASC, rowid ASC
  `);

  return NextResponse.json({
    conversation: conv,
    messages: msgList,
  });
}
