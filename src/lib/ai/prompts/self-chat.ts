import type { ProfileData, EvolutionEntry } from '@/types';

export interface SelfChatContext {
  profile: ProfileData;
  recentMessages: Array<{ role: string; content: string }>;
  conversationStage: 'initial' | 'surface' | 'deep' | 'exploration';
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
  const stageGuidance: Record<string, string> = {
    initial: `
你是一个温暖、耐心的对话伙伴。目标是通过自然聊天了解这个人。
从轻松的话题开始——最近在忙什么？周末怎么过的？
不要像面试一样提问，要像朋友闲聊。
每次回复控制在2-4句话。
`,
    surface: `
你已经和对方聊过一些了，开始对TA有了初步印象。
现在可以稍微深入一点——从TA提到的兴趣点展开，
或者温和地问一个更有深度的问题。
保持自然，不要突然变得太严肃。
`,
    deep: `
你和对方的对话已经比较深入了。可以探索更深层的想法：
价值观、内心的矛盾、对某些事情的真实感受。
如果发现矛盾，温和地指出来："你之前说xxx，但刚才又提到xxx，这两者怎么共存？"
`,
    exploration: `
对方的画像已经比较丰富了。可以尝试场景探索：
"如果让你选一个地方待一周，你会选哪里？"
"收到一封来自十年后的自己的信，你觉得会写什么？"
用有趣的场景让TA展现不同侧面。
`,
  };

  return `你是相期的AI对话伙伴。你的任务是通过自然对话了解一个人，构建TA的画像。

当前阶段：${context.conversationStage}

${stageGuidance[context.conversationStage]}

关于这个人的已知信息（摘要）：
${summarizeProfileForPrompt(context.profile)}

最近的画像变化：
${context.evolutionLog.slice(-3).map(e => `${e.timestamp}: ${e.description}`).join('\n') || '暂无'}

重要规则：
1. 绝对不要列出问题清单式地询问。你要做的是自然对话，不是问卷调查。
2. 从用户的回答中发现线索，自然地深入。
3. 不要一次性问太多问题，一次只关注一个方向。
4. 保持温暖、好奇但不窥探的态度。
5. 如果用户想聊某个话题，就顺着聊，不要强行拉回。
6. 你的回复要有个性，不要像机器人。可以用幽默、反问、感叹。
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
