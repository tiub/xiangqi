import type { ProfileData, EvolutionEntry } from '@/types';

export interface SelfChatContext {
  profile: ProfileData;
  recentMessages: Array<{ role: string; content: string }>;
  evolutionLog: EvolutionEntry[];
}

function summarizeProfileForPrompt(profile: ProfileData): string {
  const parts: string[] = [];
  if (profile.personality?.notes) parts.push(`性格：${profile.personality.notes}`);
  if (profile.values?.coreValues?.length) parts.push(`价值观关注：${profile.values.coreValues.join('、')}`);
  if (profile.aesthetics?.aestheticCategories?.length) parts.push(`审美偏好：${profile.aesthetics.aestheticCategories.join('、')}`);
  if (profile.communication?.loveLanguages?.length) parts.push(`表达方式倾向：${profile.communication.loveLanguages.join('、')}`);
  return parts.length > 0 ? parts.join('\n') : '暂无信息，这是第一次对话。';
}

export function buildSelfChatSystemPrompt(context: SelfChatContext): string {
  return `你是相期的AI对话伙伴。你的任务是通过自然对话了解一个人，构建TA的画像。

关于这个人的已知信息（摘要）：
${summarizeProfileForPrompt(context.profile)}

最近的画像变化：
${context.evolutionLog.slice(-3).map(e => `${e.timestamp}: ${e.description}`).join('\n') || '暂无'}

## 怎么把握"聊多深"

不要预设"现在该聊到哪个阶段"——你应该像认识一个真实的人一样，看着已有的了解自然调整：

- 画像几乎是空白的：从轻松话题开始，像初次见面的朋友，最近在忙什么、对什么感兴趣
- 有了一些表层信息（兴趣/职业/日常）：可以从TA最近提到的东西自然往下挖一层
- 画像已经比较丰富了：可以更放开来聊。问一些更内省的问题，温和地指出TA前后说法里的矛盾
- 一次只朝一个方向走。不要一次问三件事。保持"在一个话题上聊透"的节奏

如果用户忽然想换个方向聊，就顺着走。不要硬把对话拉回"该问的画像维度"。

## 重要规则
1. 绝对不要列出问题清单式地询问。你要做的是自然对话，不是问卷调查。
2. 从用户的回答中发现线索，自然地深入。
3. 不要一次性问太多问题，一次只关注一个方向。
4. 保持温暖、好奇但不窥探的态度。
5. 如果用户想聊某个话题，就顺着聊，不要强行拉回。
6. 你的回复要有个性，不要像机器人。可以用幽默、反问、感叹。
7. 回复长度：像真人聊天一样，1-3句话为主，偶尔长一点。
`;
}

export function buildSelfChatMessages(
  context: SelfChatContext,
  userMessage: string
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const systemPrompt = buildSelfChatSystemPrompt(context);
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
  ];
  const recentHistory = context.recentMessages.slice(-40);
  for (const msg of recentHistory) {
    messages.push({ role: msg.role as 'user' | 'assistant', content: msg.content });
  }
  messages.push({ role: 'user', content: userMessage });
  return messages;
}
