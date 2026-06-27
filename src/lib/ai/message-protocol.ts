/**
 * 节奏协议 — Phase 2: <msg> 标签拆分 + Phase 3: <sticker> 表情包
 *
 * 真人聊天不会把整段回复塞进一个气泡。LLM 输出用 <msg>...</msg> 把
 * 想要"分条发"的内容包起来，后端用此解析器拆成多条独立数据库消息。
 *
 * 设计原则（来自 docs/realistic-dialogue-design.md）：
 * - 协议先行：未来要加 <pause>/<recall>/<action> 时，状态机可扩展
 * - 解析容错：标签不闭合视为普通文本、缺失标签时不强行拆
 * - DB 是真相源：每条 <msg> / <sticker> = 一条独立数据库消息（与访客端 UI 1:1 对应）
 */

export type ParsedSegment =
  | { type: 'text'; text: string }
  | { type: 'sticker'; stickerId: string };

/**
 * 从 LLM 输出中按出现顺序提取 <msg>...</msg> 段和 <sticker id="..."/> 自闭合标签。
 *
 * 行为：
 * - 顺序遍历整段 raw，按出现先后产出段
 * - <msg> 标签内的纯文本 trim 后非空才产出
 * - <sticker id="xxx"/> 标签产出一个 sticker 段（id 取引号内值，空则跳过）
 * - 标签之间允许任意空白（包括换行）
 * - 标签外的文本（包括不闭合/不配对的部分）若 trim 后非空，作为单独 text 段产出
 *
 * 边界条件（设计选择）：
 * - 不区分大小写（`<MSG>` 和 `<msg>` 等价）
 * - <sticker> 自闭合：`<sticker id="x"/>` / `<sticker id="x" />` / `<sticker id='x'/>` 都接受
 * - 缺失 id 属性的 <sticker> 视为无效，整段当普通文本
 * - 未配对的 <msg> 视为纯文本
 */
export function parseMessageSegments(raw: string): ParsedSegment[] | null {
  // 状态机：扫描 raw，遇到 <msg> 或 <sticker 标签时切换处理
  // 用 lastIndex 推进，保证顺序
  const segments: ParsedSegment[] = [];

  // 同时匹配 <msg>...</msg> 与 <sticker .../>
  // [^<]*         — 标签前的纯文本
  // <msg>([\s\S]*?)</msg>  — msg 内容（非贪婪，跨行）
  // <sticker\s+[^>]*?/>    — 自闭合 sticker
  const re = /([^<]*)<(?:msg>([\s\S]*?)<\/msg>|sticker\s+([^>]*?)\/>)/gi;

  let m: RegExpExecArray | null;
  let consumed = 0;
  let hasAnyTag = false;

  while ((m = re.exec(raw)) !== null) {
    hasAnyTag = true;
    // 1) 标签前的纯文本
    const before = m[1] ?? '';
    if (before.trim()) {
      segments.push({ type: 'text', text: before.trim() });
    }
    // 2) 标签体
    if (m[2] !== undefined) {
      // <msg>...</msg>
      const text = m[2].trim();
      if (text) segments.push({ type: 'text', text });
    } else if (m[3] !== undefined) {
      // <sticker .../>
      const attrs = m[3];
      const idMatch = attrs.match(/id\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const id = idMatch?.[1] ?? idMatch?.[2];
      if (id) {
        segments.push({ type: 'sticker', stickerId: id });
      } else {
        // 缺 id 的 sticker — 当无效，整个标签当文本
        segments.push({ type: 'text', text: `<sticker ${attrs}/>` });
      }
    }
    consumed = re.lastIndex;
  }

  if (!hasAnyTag) return null;

  // 3) 末尾剩余文本
  if (consumed < raw.length) {
    const tail = raw.slice(consumed).trim();
    if (tail) segments.push({ type: 'text', text: tail });
  }

  return segments.length === 0 ? null : segments;
}
