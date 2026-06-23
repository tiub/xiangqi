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
  const isOwner = session && session.id === conv.userId;
  const isVisitor = conv.type === 'avatar_chat' && visitorSessionId && visitorSessionId === conv.visitorSessionId;
  if (!isOwner && !isVisitor) {
    return NextResponse.json({ error: '对话不存在' }, { status: 404 });
  }

  // 消息可见性策略：
  // - 访客：只看 status='visible' (pending 在主人预览窗口内不可见；cancelled 完全不可见)
  // - 主人：看全部 (visible + pending + cancelled) — pending 需展示倒计时
  //   （cancelled 暂时只给后端做"重发"使用，主人 UI 看 visible+pending 即可，cancelled
  //    通过独立接口拿到以便做"重发"按钮）
  //   这里为简化：主人也看到 cancelled（主人需知道"刚才那条被取消了"）
  //
  // ORDER BY createdAt 后追加 rowid 兜底 — schema 当前是秒精度，<msg> 拆出来的多条
  // 写库时可能同秒，rowid 单调递增保证顺序稳定。
  const statusFilter = isOwner
    ? sql``
    : sql`AND status = 'visible'`;
  const msgList = await db.all<typeof messages.$inferSelect>(sql`
    SELECT * FROM messages
    WHERE conversation_id = ${id} ${statusFilter}
    ORDER BY created_at ASC, rowid ASC
  `);

  return NextResponse.json({
    conversation: conv,
    messages: msgList,
  });
}
