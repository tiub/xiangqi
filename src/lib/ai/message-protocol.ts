/**
 * 节奏协议 — Phase 2: <msg> 标签拆分
 *
 * 真人聊天不会把整段回复塞进一个气泡。LLM 输出用 <msg>...</msg> 把
 * 想要"分条发"的内容包起来，后端用此解析器拆成多条独立数据库消息。
 *
 * 设计原则（来自 docs/realistic-dialogue-design.md）：
 * - 协议先行：未来要加 <pause>/<recall>/<sticker>/<action> 时，状态机可扩展
 * - 解析容错：标签不闭合视为普通文本、缺失标签时不强行拆
 * - DB 是真相源：每条 <msg> = 一条独立数据库消息（与访客端 UI 1:1 对应）
 */

export interface ParsedMessage {
  /** 标签之间的纯文本（trim 后） */
  text: string;
}

/**
 * 从 LLM 输出中提取 <msg> 标签之间的内容。
 *
 * 行为：
 * - 找到所有 <msg>...</msg> 段，按出现顺序返回
 * - 解析后无内容（没有 <msg> 标签）→ 返回 null，调用方应回退到"整段作为一条"
 * - 未配对的 <msg> 视为纯文本
 *
 * 边界条件（设计选择）：
 * - 不区分大小写（`<MSG>` 和 `<msg>` 等价）
 * - 标签之间允许任意空白（包括换行）
 * - 内容 trim 后的空字符串会被丢弃
 */
export function parseMsgTags(raw: string): ParsedMessage[] | null {
  // 全局匹配：非贪婪、支持多行
  const re = /<msg>([\s\S]*?)<\/msg>/gi;
  const matches: ParsedMessage[] = [];
  let m: RegExpExecArray | null;

  while ((m = re.exec(raw)) !== null) {
    const text = m[1].trim();
    if (text) {
      matches.push({ text });
    }
  }

  if (matches.length === 0) return null;
  return matches;
}
