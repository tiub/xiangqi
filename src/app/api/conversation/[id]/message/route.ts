import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages, users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { streamChat } from '@/lib/ai/llm';
import { buildSelfChatMessages, type SelfChatContext } from '@/lib/ai/prompts/self-chat';
import { buildAvatarChatMessages, type AvatarChatContext } from '@/lib/ai/prompts/avatar-chat';
import { getUserProfile, extractAndUpdateProfile } from '@/lib/ai/profile-engine';
import { parseMsgTags } from '@/lib/ai/message-protocol';
import { getRealisticDelay } from '@/lib/utils';

// ===== 会话级 debounce timer =====
// 访客连发 N 条消息 → 每次 clear 旧 timer 起新 timer → 最后一条之后等 800-4000ms 调 LLM
// 这样：DB 每条独立存（无"3 变 1"），AI 看到完整 history 一次性回复
const replyTimers = new Map<string, NodeJS.Timeout>();

async function runAvatarReply(conversationId: string) {
  replyTimers.delete(conversationId);

  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);
  if (convList.length === 0) return;
  const conv = convList[0];

  // 主人接管中，不调 LLM（让访客端拿不到 200 流，自然 polling 检测不到新消息）
  if (conv.isOwnerInControl) return;

  const profileResult = await getUserProfile(conv.userId);
  const profile = profileResult?.profile ?? {};

  const ownerResult = await db.select({ username: users.username })
    .from(users)
    .where(eq(users.id, conv.userId))
    .limit(1);
  const ownerName = ownerResult.length > 0 ? ownerResult[0].username : conv.userId;

  const history = await db.select({ role: messages.role, content: messages.content })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(messages.createdAt)
    .then(rows => rows.slice(-40));

  // 找最近一条 user 消息作为本轮 user input
  const lastUserMsg = [...history].reverse().find(m => m.role === 'user');
  if (!lastUserMsg) return;

  const avatarContext: AvatarChatContext = {
    profile,
    ownerName,
    intimacyLevel: 0.3,
    recentMessages: history,
  };
  const promptMessages = buildAvatarChatMessages(avatarContext, lastUserMsg.content);

  // 流式累积（不向前端推流，avatar_chat 完全不流式渲染 — 等 [DONE] 一次性 reload）
  let fullContent = '';
  for await (const chunk of streamChat({ messages: promptMessages })) {
    fullContent += chunk;
  }

  // ===== 节奏协议 Phase 2: <msg> 拆分 =====
  // 真人聊天会拆成几条独立气泡。LLM 用 <msg> 标签包装，后端按标签拆成多条入库。
  // - 有 <msg> 标签：每段写一条独立 avatar 消息，每条之间随机 sleep 200-1500ms
  // - 没有 <msg> 标签：整段作为一条（向后兼容 + LLM 没遵守协议时的容错）
  //
  // 顺序稳定性：SQLite 整数时间戳是秒精度，同一次 LLM 调用的 N 条 <msg> 几乎同时
  // 写入，createdAt 相同。读端用 ORDER BY createdAt, rowid 兜底（rowid 单调递增），
  // 保证 N 条 <msg> 按 LLM 输出顺序稳定返回。
  const parsed = parseMsgTags(fullContent);
  if (parsed && parsed.length > 0) {
    for (let i = 0; i < parsed.length; i++) {
      // 后端随机 sleep 200-1500ms，模拟真人连发的时间间隔
      // 访客端 polling 1.2s → 可能一次 poll 拿到 0-2 条，也可能一次拿全部
      // 这恰好是真人感：真人发 3 条也是"刷一次看到几条"的节奏
      if (i > 0) {
        const pause = 200 + Math.random() * 1300; // 200-1500ms
        await new Promise(resolve => setTimeout(resolve, pause));
      }
      await db.insert(messages).values({
        id: crypto.randomUUID(),
        conversationId,
        role: 'avatar',
        content: parsed[i].text,
      });
    }
  } else {
    // 容错：LLM 没按协议输出（漏了标签），整段作为一条
    await db.insert(messages).values({
      id: crypto.randomUUID(),
      conversationId,
      role: 'avatar',
      content: fullContent,
    });
  }
}

// POST: 发送消息并获取AI流式回复
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getOwnerSession();

  const { id: conversationId } = await params;
  const body = await request.json();
  const { content, role: requestedRole = 'user' } = body;

  if (!content) return NextResponse.json({ error: '缺少消息内容' }, { status: 400 });

  const incomingRole = requestedRole === 'owner_override' ? 'owner_override' : 'user';

  // 验证对话归属
  const convList = await db.select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (convList.length === 0) return NextResponse.json({ error: '对话不存在' }, { status: 404 });

  const conv = convList[0];

  // 主人页的自我对话
  if (conv.type === 'self_talk') {
    if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

    // 保存用户消息
    await db.insert(messages).values({
      id: crypto.randomUUID(),
      conversationId,
      role: incomingRole,
      content,
    });

    // 获取画像和对话历史
    const profileResult = await getUserProfile(conv.userId);
    const profile = profileResult?.profile ?? {};
    const history = await db.select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt)
      .then(rows => rows.slice(-40));

    // 构建prompt
    const context: SelfChatContext = {
      profile,
      recentMessages: history,
      evolutionLog: profileResult?.evolutionLog ?? [],
    };

    const promptMessages = buildSelfChatMessages(context, content);

    // 创建ReadableStream用于SSE
    const encoder = new TextEncoder();
    let closed = false;
    const stream = new ReadableStream({
      async start(controller) {
        let fullContent = '';
        try {
          // 先保存一条空的AI消息占位
          const aiMsgId = crypto.randomUUID();
          await db.insert(messages).values({
            id: aiMsgId,
            conversationId,
            role: 'assistant',
            content: '',
          });

          // 模拟真人节奏的延迟
          await new Promise(resolve => setTimeout(resolve, getRealisticDelay(content.length)));

          for await (const chunk of streamChat({ messages: promptMessages })) {
            if (closed) break;
            fullContent += chunk;
            try {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: chunk })}\n\n`));
            } catch {
              closed = true;
              break;
            }
          }

          // 更新完整的AI消息
          await db.update(messages)
            .set({ content: fullContent })
            .where(eq(messages.id, aiMsgId));

          // 异步提取画像更新（不阻塞响应）
          extractAndUpdateProfile(
            conv.userId,
            profile,
            profileResult?.evolutionLog ?? [],
            [{ role: 'user', content }, { role: 'assistant', content: fullContent }]
          ).catch(err => console.error('Profile extraction error:', err));

          if (!closed) {
            try {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
            } catch {
              closed = true;
            }
          }
        } catch (error) {
          console.error('Streaming error:', error);
          if (!closed) {
            try {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: '生成失败' })}\n\n`));
              controller.close();
            } catch {}
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  }

  // 访客页的分身对话（不需要登录）
  if (conv.type === 'avatar_chat') {
    // 1) 立即写 DB — 每条独立存，访客端 reload 后仍然是 N 条
    await db.insert(messages).values({
      id: crypto.randomUUID(),
      conversationId,
      role: incomingRole,
      content,
    });

    // 2) 主人接管中 → 不调 AI，等主人输入
    if (conv.isOwnerInControl) {
      return NextResponse.json({ status: 'waiting_for_owner' });
    }

    // 3) 会话级 debounce：clear 旧 timer，按最新一条长度起新 timer
    //    访客连发 N 条 → 每条都重置 → 真正停手后 800-4000ms 调 LLM 一次性回复
    const oldTimer = replyTimers.get(conversationId);
    if (oldTimer) clearTimeout(oldTimer);

    const delay = getRealisticDelay(content.length);
    const timer = setTimeout(() => {
      runAvatarReply(conversationId).catch(err => {
        console.error('Avatar reply error:', err);
        replyTimers.delete(conversationId);
      });
    }, delay);
    replyTimers.set(conversationId, timer);

    // 4) 立即返 200（无流）— 前端轮询 /api/conversation/:id 检测 AI 回复
    return NextResponse.json({ status: 'queued' });
  }

  return NextResponse.json({ error: '未知对话类型' }, { status: 400 });
}
