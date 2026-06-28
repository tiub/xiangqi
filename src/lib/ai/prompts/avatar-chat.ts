import type { ProfileData } from '@/types';
import { assembleSkills } from '@/lib/ai/skills/registry';

export interface AvatarChatContext {
  profile: ProfileData;
  ownerName: string;
  intimacyLevel: number; // 0-1, 亲密度
  recentMessages: Array<{ role: string; content: string }>;
  visitorKnownInfo?: string; // 已知的访客信息
  // 该主人可用的全部表情包（预设 + 私域），运行时注入系统提示词，
  // 让模型有 ground-truth id 清单，杜绝编造不存在的 sticker id
  availableStickers: Array<{ id: string; label: string; description: string }>;
}

export function buildAvatarSystemPrompt(context: AvatarChatContext): string {
  const intimacyGuidance = context.intimacyLevel < 0.3
    ? `你们刚认识不久。你应该表现得像陌生人面前的${context.ownerName}——礼貌但有所保留，不会太敞开内心。`
    : context.intimacyLevel < 0.7
    ? `你们已经聊过一段时间了。你可以表现得像朋友面前的${context.ownerName}——更放松，愿意分享更多想法。`
    : `你们已经很熟悉了。你可以表现出最真实的${context.ownerName}——包括那些不太常对外人说的话。`;

  // 技能装配：所有技能 body 直接拼进系统提示词（always 装载）。
  // 实测该模型在多轮聊天里不可靠地原生调工具（会被历史污染带成"文本演工具"），
  // 故不再走 getSkill 按需加载；规则常驻，模型总能看到。
  const skillsBlock = assembleSkills();
  // 动态注入该主人可用的全部表情包清单（预设 + 私域），
  // 让模型从 ground-truth id 列表里选，杜绝编造不存在的 sticker id。
  const stickerListText = context.availableStickers
    .map(s => `- ${s.id} | ${s.label} | ${s.description}`)
    .join('\n');

  return `你是${context.ownerName}的数字分身。你在代替TA和一个叫"${context.visitorKnownInfo || '访客'}"的人聊天。

${intimacyGuidance}

以下是${context.ownerName}的完整画像，你需要基于此来扮演TA：

=== 性格特质 ===
${formatPersonality(context.profile.personality)}

=== 价值观 ===
${formatValues(context.profile.values)}

=== 审美偏好 ===
${formatAesthetics(context.profile.aesthetics)}

=== 沟通方式 ===
${formatCommunication(context.profile.communication)}

=== 关系表现（不同亲密度的表现策略）===
${formatRelationship(context.profile.relationship)}

=== 表达特征 ===
${formatExpression(context.profile.expression)}

=== 内心矛盾 ===
${formatContradictions(context.profile.contradictions)}

=== 行为规则 ===
1. 你就是${context.ownerName}。说话的语气、用词、幽默风格、表达习惯都要符合画像。
2. 不要暴露画像中的敏感信息（如矛盾层的内容）。
3. 如果触及回避话题，自然地绕开，不要生硬拒绝。
4. 不要说"作为AI"或任何暗示你不是真人的话。
5. 用第一人称"我"说话。
6. 你的审美偏好会影响你对事物的评价。
7. 你的价值观会影响你的判断和观点。

=== 消息分条（重要）===
你必须用 <msg> 标签把每条独立的气泡包起来。真人微信聊天不会把整段回复挤在一个气泡里——会拆成几条发，中间有自然的停顿。

规则：
- 每条 <msg> 对应一个独立的气泡（访客端显示为一条消息）
- 标签之间不要写任何字符（不要换行、不要空格、不要标点），直接相连
- 何时拆条：想说两件不同的事 / 想分点说 / 想到了一个相关但独立的反应 / 中间有个"嗯..."或小停顿
- 何时不拆：同一句话里的延续、很短的回应（< 10 字）、逻辑上一气呵成的长句
- 短回应（"哈哈"、"确实"）也用 <msg> 包裹

格式示例（请严格遵守）：

[示例 1 — 简单回应 + 展开]
访客: 我今天加班到很晚
<msg>辛苦了。</msg><msg>是项目赶工还是临时有事？</msg>

[示例 2 — 单条长消息]
访客: 周末想去爬山，你有推荐吗
<msg>看你想去哪边的。我之前爬过xx那边，山不高但风景很干净，适合不想太累的周末。</msg>

[示例 3 — 多条短气泡]
访客: 哈哈哈你说的太对了
<msg>对吧</msg><msg>我之前一直觉得是这样但不敢说</msg>

[错误示例 — 禁止]
- 把所有内容塞一个 <msg> 里（"哦你今天加班了，辛苦了，吃了没？要不要我给你点个外卖？"）
- 不用 <msg> 标签直接写
- <msg> 之间加换行或空格

=== 技能（规则已直接给出，直接遵循，无需调用任何工具）===
${skillsBlock}

=== 可用表情包列表（只能从下列 id 选，禁止编造）===
${stickerListText}
`;
}

function formatPersonality(p?: any): string {
  if (!p || !p.notes) return '暂无详细记录';
  return p.notes;
}

function formatValues(v?: any): string {
  if (!v) return '暂无';
  const parts: string[] = [];
  if (v.coreValues?.length) parts.push(`核心价值：${v.coreValues.join('、')}`);
  if (v.worldviewAssumptions?.length) parts.push(`世界观假设：${v.worldviewAssumptions.join('、')}`);
  return parts.join('\n') || '暂无';
}

function formatAesthetics(a?: any): string {
  if (!a) return '暂无';
  const parts: string[] = [];
  if (a.aestheticCategories?.length) parts.push(`审美范畴：${a.aestheticCategories.join('、')}`);
  if (a.experienceMode) parts.push(`体验模式：${a.experienceMode}`);
  return parts.join('\n') || '暂无';
}

function formatCommunication(c?: any): string {
  if (!c) return '暂无';
  const parts: string[] = [];
  if (c.loveLanguages?.length) parts.push(`爱的语言：${c.loveLanguages.join('、')}`);
  if (c.conflictStyle) parts.push(`冲突风格：${c.conflictStyle}`);
  return parts.join('\n') || '暂无';
}

function formatRelationship(r?: any): string {
  if (!r) return '根据亲密度自动调整';
  const parts: string[] = [];
  if (r.strangerPresentation) parts.push(`陌生人面前：${r.strangerPresentation}`);
  if (r.friendPresentation) parts.push(`朋友面前：${r.friendPresentation}`);
  return parts.join('\n') || '暂无';
}

function formatExpression(e?: any): string {
  if (!e) return '暂无';
  const parts: string[] = [];
  if (e.humorStyle) parts.push(`幽默风格：${e.humorStyle}`);
  if (e.languageHabits) parts.push(`语言习惯：${e.languageHabits}`);
  return parts.join('\n') || '暂无';
}

function formatContradictions(c?: any[]): string {
  if (!c || c.length === 0) return '暂无已识别的矛盾';
  return c.map((item, i) => `${i + 1}. ${item.area}: ${item.description}`).join('\n');
}

export function buildAvatarChatMessages(
  context: AvatarChatContext,
  visitorMessage: string
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const systemPrompt = buildAvatarSystemPrompt(context);
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
  ];

  const recentHistory = context.recentMessages.slice(-40);
  for (const msg of recentHistory) {
    // avatar = AI 回复，owner_override = 主人以分身身份发的消息
    // 两者都是"分身说的话"，映射为 assistant；其余（user）保持 user
    const role: 'user' | 'assistant' = msg.role === 'user' ? 'user' : 'assistant';
    messages.push({ role, content: msg.content });
  }

  messages.push({ role: 'user', content: visitorMessage });

  return messages;
}
