import type { ProfileData, EvolutionEntry } from '@/types';

export interface ProfileExtractContext {
  currentProfile: ProfileData;
  newMessages: Array<{ role: string; content: string }>;
}

/**
 * 调用LLM从新对话中提取画像更新
 * 返回JSON格式的画像更新指令
 */
export function buildProfileExtractPrompt(context: ProfileExtractContext): string {
  return `你是一个心理画像分析师。请分析以下对话片段，从中提取关于说话者的新信息或修正已有信息。

当前的画像数据：
${JSON.stringify(context.currentProfile, null, 2)}

新的对话消息：
${context.newMessages.map(m => `[${m.role}]: ${m.content}`).join('\n')}

请返回一个JSON对象，格式如下：
{
  "updates": [
    {
      "path": "personality.notes",  // 要更新的字段路径
      "value": "...",               // 新值（如果是追加类型，提供追加内容）
      "operation": "set|append|refine", // 操作类型
      "confidence": 0.7,            // 置信度 0-1
      "description": "描述这次更新的原因"
    }
  ],
  "contradictions": [
    {
      "area": "领域",
      "description": "发现的矛盾描述",
      "confidence": 0.5
    }
  ],
  "stage": "initial|surface|deep|exploration", // 当前对话所处的阶段评估
  "summary": "这段对话揭示了关于这个人的什么"
}

重要：
- 只在有足够证据时才更新，不要过度解读。
- confidence 反映你对这次判断的确信程度。
- 如果没有值得更新的信息，updates 数组可以为空。
- 返回纯JSON，不要有其他文字。
`;
}

export function parseProfileExtractResponse(response: string): {
  updates: Array<{
    path: string;
    value: unknown;
    operation: 'set' | 'append' | 'refine';
    confidence: number;
    description: string;
  }>;
  contradictions: Array<{
    area: string;
    description: string;
    confidence: number;
  }>;
  stage: string;
  summary: string;
} {
  try {
    // 尝试提取JSON（可能被包裹在markdown代码块中）
    const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/) ||
                      response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON found in response');
    return JSON.parse(jsonMatch[1] || jsonMatch[0]);
  } catch {
    console.error('Failed to parse profile extract response:', response);
    return { updates: [], contradictions: [], stage: 'surface', summary: '' };
  }
}
