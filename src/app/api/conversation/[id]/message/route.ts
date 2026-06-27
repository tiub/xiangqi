import { NextRequest, NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { conversations, messages, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { streamChat, chatCompleteWithTools, type ChatMessage, type ToolDefinition } from '@/lib/ai/llm';
import { buildSelfChatMessages, type SelfChatContext } from '@/lib/ai/prompts/self-chat';
import { buildAvatarChatMessages, type AvatarChatContext } from '@/lib/ai/prompts/avatar-chat';
import { getUserProfile, extractAndUpdateProfile } from '@/lib/ai/profile-engine';
import { parseMessageSegments, type ParsedSegment } from '@/lib/ai/message-protocol';
import { searchStickers, getStickerById } from '@/lib/ai/sticker-store';
import { getRealisticDelay } from '@/lib/utils';
import type { MessageMetadata } from '@/types';

// ===== 会话级 debounce timer =====
// 访客连发 N 条消息 → 每次 clear 旧 timer 起新 timer → 最后一条之后等 800-4000ms 调 LLM
// 这样：DB 每条独立存（无"3 变 1"），AI 看到完整 history 一次性回复
const replyTimers = new Map<string, NodeJS.Timeout>();

// ===== 主人预览窗口 =====
// 每条 avatar 回复都先以 pending 入库，给主人 6-8s 决策窗口：
//   - 期间主人可点气泡取消 → status=cancelled（访客永不可见）
//   - 到期未被取消 → 自动翻转为 visible（访客轮询可见）
// 6-8s 是主人轮询(2s)+阅读+决策+点击的合理反应时长；过短则取消形同虚设。
const REVEAL_WINDOW_MS = 6000;
const REVEAL_JITTER_MS = 2000;

// 启动某条 pending 消息的 reveal 定时器（到期 pending → visible）
// where status='pending' 兜底：若期间已被取消，不翻转
function scheduleReveal(msgId: string, revealDelay: number) {
  setTimeout(() => {
    db.update(messages)
      .set({ status: 'visible' })
      .where(and(eq(messages.id, msgId), eq(messages.status, 'pending')))
      .catch(err => console.error('Reveal timer error:', err));
  }, revealDelay);
}

async function createPendingAvatarMessage(
  conversationId: string,
  content: string,
  metadata?: MessageMetadata,
) {
  const revealDelay = REVEAL_WINDOW_MS + Math.floor(Math.random() * REVEAL_JITTER_MS);
  const revealAt = new Date(Date.now() + revealDelay);
  const msgId = crypto.randomUUID();
  await db.insert(messages).values({
    id: msgId,
    conversationId,
    role: 'avatar',
    content,
    status: 'pending',
    revealAt,
    metadata: metadata ?? null,
  });
  scheduleReveal(msgId, revealDelay);
}

// 清除会话级 debounce timer（访客连发时 clear 旧 timer 起新 timer）
function clearReplyTimer(conversationId: string) {
  const t = replyTimers.get(conversationId);
  if (t) clearTimeout(t);
  replyTimers.delete(conversationId);
}

// ===== AI 表情包工具定义 =====
// searchStickers: 让 LLM 在不知道有哪些表情可用时主动查询，避免凭空编造 sticker id
const stickerTools: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'searchStickers',
      description:
        '搜索可用的表情包。当回复想配一个表情（如笑、感动、安慰、惊讶等）但不确定有哪些表情可用时调用。返回候选列表，从中选一个 id 用于 <sticker id="..."/> 输出。',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: '想表达的情绪或场景关键词，如"开心"、"打招呼"、"安慰对方"、"惊讶"',
          },
        },
        required: ['query'],
      },
    },
  },
];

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

  // AI 历史只看 visible 消息：
  // - cancelled（主人取消）对 AI 不存在 — 否则 AI 会把已取消的回复当历史，
  //   导致重新发送时 AI 说"你重复发送了"
  // - pending（主人预览中）也不算已发生 — 避免 AI 把自己还没发出的回复当历史
  const history = await db.select({ id: messages.id, role: messages.role, content: messages.content })
    .from(messages)
    .where(and(
      eq(messages.conversationId, conversationId),
      eq(messages.status, 'visible'),
    ))
    .orderBy(messages.createdAt)
    .then(rows => rows.slice(-40));

  // 找最近一条 user 消息作为本轮 user input
  const lastUserMsg = [...history].reverse().find(m => m.role === 'user');
  if (!lastUserMsg) return;

  // recentMessages 必须排除 lastUserMsg：
  // buildAvatarChatMessages 的契约是 recentMessages=历史 + visitorMessage=本轮输入，
  // 若 recentMessages 含 lastUserMsg，会与末尾 push 的 visitorMessage 重复，
  // LLM 看到两条相同的 user 消息 → 误以为访客复读
  const recentMessages = history.filter(m => m.id !== lastUserMsg.id);

  const avatarContext: AvatarChatContext = {
    profile,
    ownerName,
    intimacyLevel: 0.3,
    recentMessages,
  };
  const promptMessages = buildAvatarChatMessages(avatarContext, lastUserMsg.content);

  // avatar_chat 走非流式 + tool calling：LLM 可能先调 searchStickers 拿候选，
  // 然后输出最终回复（含 <msg>...</msg> 和 <sticker id="..."/> 标签）。
  // tool handler 在此闭包内引用 conv.userId —— 主人私域表情才能被搜到。
  const ownerId = conv.userId;
  const chatMessages: ChatMessage[] = promptMessages.map(m => ({
    role: m.role as ChatMessage['role'],
    content: m.content,
  }));

  const fullContent = await chatCompleteWithTools(
    chatMessages,
    stickerTools,
    async (name, argsJson) => {
      if (name !== 'searchStickers') return JSON.stringify({ error: 'unknown tool' });
      let query = '';
      try {
        const args = JSON.parse(argsJson);
        query = typeof args.query === 'string' ? args.query : '';
      } catch {
        return JSON.stringify({ error: 'invalid args' });
      }
      const hits = await searchStickers(query, ownerId);
      // 只回必要字段，避免 token 浪费
      return JSON.stringify({
        count: hits.length,
        stickers: hits.map(h => ({
          id: h.id,
          label: h.label,
          description: h.description,
          tags: h.tags,
          kind: h.kind,
        })),
      });
    },
  );

  // ===== 节奏协议 Phase 2: <msg> 拆分 + Phase 3: <sticker> 表情 =====
  // parseMessageSegments 同时识别 <msg> 文字段和 <sticker id="..."/> 自闭合段。
  //   - 有任何标签 → 按段产出多条 pending avatar 消息（文字 / 表情分别独立气泡）
  //   - 没有任何标签 → 整段作为一条 pending avatar 消息（LLM 偶尔漏标签的兜底）
  // 顺序稳定性：写入顺序就是 rowid 顺序，与 createdAt 一起 ORDER BY 兜底。
  const parsed = parseMessageSegments(fullContent);
  const segments: ParsedSegment[] = parsed ?? [{ type: 'text', text: fullContent }];

  for (let i = 0; i < segments.length; i++) {
    // 后端随机 sleep 200-1500ms，模拟真人连发的时间间隔
    if (i > 0) {
      const pause = 200 + Math.random() * 1300; // 200-1500ms
      await new Promise(resolve => setTimeout(resolve, pause));
    }
    const seg = segments[i];
    if (seg.type === 'text') {
      const text = seg.text.trim();
      if (!text) continue;
      await createPendingAvatarMessage(conversationId, text);
    } else {
      // sticker 段 — 查 stickers 表拿到 src/kind/label，存为 metadata.kind='sticker'
      const sticker = await getStickerById(seg.stickerId, ownerId);
      if (!sticker) {
        // sticker 不存在或非该主人私域 — 当无效，跳过（不发空气泡）
        // 但 LLM 主动输出过 sticker，说明它想发——记录一条回退文本避免完全无响应
        await createPendingAvatarMessage(conversationId, `[表情：未知（${seg.stickerId}）]`);
        continue;
      }
      const metadata: MessageMetadata = {
        kind: 'sticker',
        stickerId: sticker.id,
        src: sticker.src,
        alt: sticker.label,
        label: sticker.label,
      };
      // content 存可读文本作回退（DB 检索 / 历史回放 / 复制场景用）
      const fallbackContent = `[表情：${sticker.label}]`;
      await createPendingAvatarMessage(conversationId, fallbackContent, metadata);
    }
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
  const { content, role: requestedRole = 'user', metadata: rawMetadata } = body;

  if (!content) return NextResponse.json({ error: '缺少消息内容' }, { status: 400 });

  const incomingRole = requestedRole === 'owner_override' ? 'owner_override' : 'user';

  // 校验 metadata — 只接受合法 sticker 形状，其余忽略
  // sticker 消息 content 必须是可读回退文本（前端构造，如 "[表情：得意]"）
  let incomingMetadata: MessageMetadata | null = null;
  if (
    rawMetadata &&
    typeof rawMetadata === 'object' &&
    rawMetadata.kind === 'sticker' &&
    typeof rawMetadata.stickerId === 'string' &&
    typeof rawMetadata.src === 'string' &&
    typeof rawMetadata.label === 'string'
  ) {
    incomingMetadata = {
      kind: 'sticker',
      stickerId: rawMetadata.stickerId,
      src: rawMetadata.src,
      alt: typeof rawMetadata.alt === 'string' ? rawMetadata.alt : rawMetadata.label,
      label: rawMetadata.label,
    };
  }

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
    const userMsgId = crypto.randomUUID();
    await db.insert(messages).values({
      id: userMsgId,
      conversationId,
      role: incomingRole,
      content,
      metadata: incomingMetadata,
    });

    // 获取画像和对话历史
    const profileResult = await getUserProfile(conv.userId);
    const profile = profileResult?.profile ?? {};
    // 排除刚写入的 userMsgId：
    // buildSelfChatMessages 的契约是 recentMessages=历史 + userMessage=本轮输入，
    // 若 history 含本轮 user 消息，会与末尾 push 的 userMessage 重复（与 avatar_chat 同款 bug）
    const history = await db.select({ id: messages.id, role: messages.role, content: messages.content })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt)
      .then(rows => rows.filter(r => r.id !== userMsgId).slice(-40));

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
      metadata: incomingMetadata,
    });

    // 2) 主人接管中 → 不调 AI，等主人输入
    if (conv.isOwnerInControl) {
      return NextResponse.json({ status: 'waiting_for_owner' });
    }

    // 3) 会话级 debounce：clear 旧 timer，按最新一条长度起新 timer
    //    访客连发 N 条 → 每条都重置 → 真正停手后 800-4000ms 调 LLM 一次性回复
    //    sticker 消息也要触发 debounce —— 真人发完表情对方也可能继续回话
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
