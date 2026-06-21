import { db } from '@/lib/db';
import { profiles } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { chatComplete } from './llm';
import {
  buildProfileExtractPrompt,
  parseProfileExtractResponse,
  type ProfileExtractContext,
} from './prompts/profile-extract';
import type { ProfileData, EvolutionEntry } from '@/types';

/**
 * 从对话消息中提取画像更新并写入数据库
 */
export async function extractAndUpdateProfile(
  userId: string,
  currentProfile: ProfileData,
  currentEvolutionLog: EvolutionEntry[],
  newMessages: Array<{ role: string; content: string }>
): Promise<{
  updatedProfile: ProfileData;
  newEvolutionEntries: EvolutionEntry[];
  stage: string;
}> {
  if (newMessages.length === 0) {
    return { updatedProfile: currentProfile, newEvolutionEntries: [], stage: 'surface' };
  }

  const context: ProfileExtractContext = {
    currentProfile,
    newMessages,
  };

  const prompt = buildProfileExtractPrompt(context);
  const rawResponse = await chatComplete({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
  });

  const parsed = parseProfileExtractResponse(rawResponse);
  let updatedProfile = { ...currentProfile };
  const newEntries: EvolutionEntry[] = [];

  // 处理画像更新
  for (const update of parsed.updates) {
    const pathParts = update.path.split('.');
    updatedProfile = applyUpdateAtPath(updatedProfile, pathParts, update);

    const entry: EvolutionEntry = {
      timestamp: new Date(),
      changeType: 'update',
      field: update.path,
      description: update.description,
      sourceMessageIds: newMessages.map((_, i) => `msg_${Date.now()}_${i}`),
      newValue: update.value,
    };
    newEntries.push(entry);
  }

  // 处理矛盾
  for (const contradiction of parsed.contradictions) {
    if (!updatedProfile.contradictions) {
      updatedProfile.contradictions = [];
    }
    updatedProfile.contradictions.push({
      area: contradiction.area,
      description: contradiction.description,
      confidence: contradiction.confidence,
    });

    newEntries.push({
      timestamp: new Date(),
      changeType: 'contradiction_found',
      field: 'contradictions',
      description: `发现矛盾：${contradiction.area}`,
      sourceMessageIds: newMessages.map((_, i) => `msg_${Date.now()}_${i}`),
    });
  }

  // 写入数据库
  const combinedLog = [...currentEvolutionLog, ...newEntries];
  await db.update(profiles)
    .set({
      data: updatedProfile as any,
      evolutionLog: combinedLog as any,
      updatedAt: new Date(),
    })
    .where(eq(profiles.userId, userId));

  return {
    updatedProfile,
    newEvolutionEntries: newEntries,
    stage: parsed.stage,
  };
}

/**
 * 根据路径更新嵌套对象
 */
function applyUpdateAtPath(
  obj: any,
  pathParts: string[],
  update: { operation: string; value: unknown; confidence: number }
): any {
  if (pathParts.length === 0) return obj;

  const [first, ...rest] = pathParts;
  if (rest.length === 0) {
    // 叶子节点
    if (update.operation === 'append' && typeof obj[first] === 'string') {
      return { ...obj, [first]: `${obj[first]}; ${update.value}` };
    }
    if (update.operation === 'append' && Array.isArray(obj[first])) {
      return { ...obj, [first]: [...obj[first], update.value] };
    }
    return { ...obj, [first]: update.value };
  }

  // 递归处理嵌套
  if (obj[first] && typeof obj[first] === 'object') {
    return { ...obj, [first]: applyUpdateAtPath(obj[first], rest, update) };
  }

  // 路径不存在，创建嵌套结构
  const newObj: any = {};
  newObj[first] = applyUpdateAtPath({}, rest, update);
  return { ...obj, ...newObj };
}

/**
 * 获取用户的画像
 */
export async function getUserProfile(userId: string): Promise<{
  profile: ProfileData;
  evolutionLog: EvolutionEntry[];
} | null> {
  const result = await db.select({
    data: profiles.data,
    evolutionLog: profiles.evolutionLog,
  }).from(profiles).where(eq(profiles.userId, userId)).limit(1);

  if (result.length === 0) return null;
  return {
    profile: result[0].data as ProfileData,
    evolutionLog: (result[0].evolutionLog as EvolutionEntry[]) ?? [],
  };
}

/**
 * 确保用户有画像记录（没有则创建空的）
 */
export async function ensureProfileExists(userId: string): Promise<void> {
  const existing = await db.select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(profiles).values({
      id: crypto.randomUUID(),
      userId,
      data: {},
      evolutionLog: [],
    });
  }
}
