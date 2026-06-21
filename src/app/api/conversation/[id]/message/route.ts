import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages, users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { streamChat } from '@/lib/ai/llm';
import { buildSelfChatMessages, type SelfChatContext } from '@/lib/ai/prompts/self-chat';
import { buildAvatarChatMessages, type AvatarChatContext } from '@/lib/ai/prompts/avatar-chat';
import { getUserProfile, extractAndUpdateProfile } from '@/lib/ai/profile-engine';
import { getRealisticDelay } from '@/lib/utils';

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
      conversationStage: 'surface', // TODO: 根据画像丰富度动态判断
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
    // 保存访客或主人回复消息
    await db.insert(messages).values({
      id: crypto.randomUUID(),
      conversationId,
      role: incomingRole,
      content,
    });

    // 检查主人是否正在接管
    if (conv.isOwnerInControl) {
      // 主人接管中，不生成AI回复，等待主人输入
      return NextResponse.json({ status: 'waiting_for_owner' });
    }

    // 获取主人的画像和用户名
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

    const avatarContext: AvatarChatContext = {
      profile,
      ownerName,
      intimacyLevel: 0.3,
      recentMessages: history,
    };

    const promptMessages = buildAvatarChatMessages(avatarContext, content);

    const encoder = new TextEncoder();
    let closed = false;
    const stream = new ReadableStream({
      async start(controller) {
        let fullContent = '';
        try {
          const aiMsgId = crypto.randomUUID();
          await db.insert(messages).values({
            id: aiMsgId,
            conversationId,
            role: 'avatar',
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

          await db.update(messages)
            .set({ content: fullContent })
            .where(eq(messages.id, aiMsgId));

          if (!closed) {
            try {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
            } catch {
              closed = true;
            }
          }
        } catch (error) {
          console.error('Avatar streaming error:', error);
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

  return NextResponse.json({ error: '未知对话类型' }, { status: 400 });
}
