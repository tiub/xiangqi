import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';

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
  //
  // 关键：请求带 visitorSessionId 就明确是访客视角，即使同浏览器带了主人 session cookie
  // 也必须按访客权限处理（只看 visible）—— 否则主人在同浏览器打开 /r/[username] 访客页
  // 时，session cookie 会让 isOwner=true，泄露 pending/cancelled 消息给访客端。
  const isVisitorView = !!isVisitor;
  const canSeeAll = isOwner && !isVisitorView;

  // 顺序稳定性：schema 是秒精度，<msg> 拆出来的多条可能同秒。用 rowid 兜底保证稳定。
  // 用 Drizzle typed select（不是 db.all(sql)）— 后者不应用 mode:'timestamp' 的 Date 转换，
  // 会让前端 new Date(msg.createdAt) 拿到 undefined → Invalid Date。
  const msgList = await db.select()
    .from(messages)
    .where(
      canSeeAll
        ? eq(messages.conversationId, id)
        : and(eq(messages.conversationId, id), eq(messages.status, 'visible'))
    )
    .orderBy(messages.createdAt, sql`rowid`);

  return NextResponse.json({
    conversation: conv,
    messages: msgList,
  });
}
