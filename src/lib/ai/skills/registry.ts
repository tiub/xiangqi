/**
 * 技能（Skill）注册表 — 把能力规则从系统提示词模板里拆出来，分门别类独立维护。
 *
 * 设计原则：
 * - 每个技能一个独立文件（如 sticker.ts），改规则只动那一个文件
 * - 运行时由 assembleSkills() 拼装进系统提示词（always 装载，模型总能看到）
 * - 加新技能：建 skills/xxx.ts 导出 Skill，在下方 skills 数组注册即可
 *
 * 注意：曾尝试 on-demand（getSkill 工具按需取 body），但实测该模型在多轮聊天里
 * 不可靠地原生调工具（会被历史污染带成"文本演工具"），故回退为 always 装载。
 * 将来若出现超大技能不适合常驻，再考虑向量检索或重新引入工具按需加载。
 */
export interface Skill {
  /** 唯一 id，如 'sticker' */
  name: string;
  /** 1-2 行简介，随技能 body 一起进系统提示词，告诉模型这个技能做什么 */
  description: string;
  /** 完整使用规则，拼进系统提示词 */
  body: string;
}

import { stickerSkill } from './sticker';

export const skills: Skill[] = [
  stickerSkill,
];

/** 把所有技能拼装成一段，注入系统提示词 */
export function assembleSkills(): string {
  return skills
    .map(s => `--- 技能：${s.name}（${s.description}）---\n${s.body}`)
    .join('\n\n');
}
