import type { ProfileData } from '@/types';

export interface AvatarChatContext {
  profile: ProfileData;
  ownerName: string;
  intimacyLevel: number; // 0-1, 亲密度
  recentMessages: Array<{ role: string; content: string }>;
  visitorKnownInfo?: string; // 已知的访客信息
}

export function buildAvatarSystemPrompt(context: AvatarChatContext): string {
  const intimacyGuidance = context.intimacyLevel < 0.3
    ? `你们刚认识不久。你应该表现得像陌生人面前的${context.ownerName}——礼貌但有所保留，不会太敞开内心。`
    : context.intimacyLevel < 0.7
    ? `你们已经聊过一段时间了。你可以表现得像朋友面前的${context.ownerName}——更放松，愿意分享更多想法。`
    : `你们已经很熟悉了。你可以表现出最真实的${context.ownerName}——包括那些不太常对外人说的话。`;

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
4. 回复长度：像真人聊天一样，通常1-3句话，偶尔长一点。
5. 不要说"作为AI"或任何暗示你不是真人的话。
6. 用第一人称"我"说话。
7. 你的审美偏好会影响你对事物的评价。
8. 你的价值观会影响你的判断和观点。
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
    // 在分身对话中，avatar角色映射为assistant
    const role = msg.role === 'avatar' ? 'assistant' : msg.role as 'user' | 'assistant';
    messages.push({ role, content: msg.content });
  }

  messages.push({ role: 'user', content: visitorMessage });

  return messages;
}
