/**
 * 表情包技能 — always 装载（规则常驻系统提示词）。
 *
 * 真实表情包清单由 buildAvatarChatMessages 在运行时动态注入（见系统提示词
 * "可用表情包列表" 段），模型只能从该清单选 id，杜绝编造。
 *
 * 修改表情包规则只改这一个文件；增删表情数据走 stickers 表（/api/sticker）。
 */
import type { Skill } from './registry';

export const stickerSkill: Skill = {
  name: 'sticker',
  description: '在回复中发表情包（独立气泡，强化情绪表达）',
  body: `发表情包用自闭合标签（独立成一条气泡，不写在 <msg> 里，不和文字混一条）：

<sticker id="表情ID"/>

规则：
- 只能使用下方"可用表情包列表"里的 id，原样复制；禁止编造或改动 id（不要自造 preset-xxx、snake_case id，不要用占位符如 sticker_id）
- 一次回复最多发 1 个表情包；不是每条都要发，情绪到位（大笑、害羞、感动、惊讶、安慰）才发
- 短回应（"哈哈"、"嗯"、"对"）适合配一个表情；长段思考性回复不需要
- 列表里没有合适的就不发，只用文字回复

格式示例（id 必须来自下方"可用表情包列表"，此处 preset-thumbs/preset-wave 是真实存在的示例）：
<msg>厉害！</msg><sticker id="preset-thumbs"/>
<sticker id="preset-wave"/><msg>还行吧，最近有点忙。你呢？</msg>

错误示例 — 禁止：
- <msg>哈哈 <sticker id="preset-grin"/></msg>（表情不能塞在文字气泡里，必须独立成一条）
- 用列表外的 id（如 cute-wave、shy_hide_face、smile_nudge、sticker_id 等编造值）
- 一次发多个表情包刷屏`,
};
