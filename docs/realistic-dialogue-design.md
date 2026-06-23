# 拟人化对话节奏 — 设计方案

> 让数字分身的对话体验贴近真人。本文从问题分析出发，定义核心机制、场景策略与实施路径。

---

## 一、问题与目标

### 1.1 现状的"机械感"从哪来

当前三个面板（自我对话 / 访客对话 / 分身对话）的发送流程如果不做任何拟人化处理，会出现：

- 用户发完 → 立即出现"三个跳动的小点" → 第一个 token 到达时点突然消失 → 之后匀速流式输出整段
- 真人聊天是"看完再回"：用户连发几条，AI 一次统一回应；当前是发一条回一条，一来一回像对讲机
- 没有任何"思考时间"，不符合真人的认知节奏

**核心问题**：缺失真人对话"认知过程的不连续性"。真人看到消息会经历：

> 接收 → 理解（几百 ms）→ 思考（短则几百 ms，长则几秒）→ 组织语言 → 打字（节奏性停顿）→ 分段发出

而当前实现是"立刻开始打字 → 匀速输出一整段"。

### 1.2 设计目标

- **像真人**：思考延迟、看完再回、可能拆成多条消息
- **可扩展**：未来要加表情包、撤回、动作等"非文字内容"，协议层要预留
- **场景差异化**：主人对自己的 AI 可以接受更"机械"，访客体验必须最像真人
- **不破坏现有架构**：在现有 SSE 流式、数据库消息模型上扩展，不重写

---

## 二、核心设计原则

1. **认知过程的不连续性是核心** — 不要在"打字"一个维度上做文章，要在"思考 + 打字 + 暂停 + 拆条"四个维度上分散设计
2. **协议先行** — 用结构化标签（不是简单换行/标点）让 LLM 自己决定怎么拆、什么时候停、发什么非文字内容
3. **场景最小化** — 拟人化只在访客端全量启用，主人端最小改动，不做无谓的复杂度
4. **完整内容输出** — 前端不再流式逐字渲染，AI 回复以一条完整气泡一次性出现（与真人"一段话出去"一致）

### 2.1 产品原则：访客页永远不流式（2026-06-23 明确写入）

**访客页的体验目标是"分辨不出真人/AI"**。真人微信聊天没有任何"打字机效果"——消息要么没到，要么完整出现，绝不会一个字一个字流出来。

- **不要**给访客页加 SSE 流式
- **不要**给访客页加 fetch().body.getReader() 逐字流
- **不要**给访客页加任何"打字中…逐字显示"的视觉效果
- **不要**给访客页加 server-sent events、websocket、长连接推送
- 访客页接收 AI 回复的方式**只能是** polling 整段消息 / DB reload 一次性出现

> **反模式警示**：曾考虑用 SSE 让后端在每条 `<msg>` 入库后立即推一条事件给前端，让"N 个气泡依次出现"。**这违背真人感**。访客要的是"对方打了三条发过来"，不是"对方在逐字打字"。N 个气泡一次性出现即可，不需要服务端推送逐条事件。
>
> 决定：保持 polling 架构。`<msg>` 拆分入库后，访客端下一次 polling 一次性 reload 拿到 N 条气泡。**N 条气泡的"节奏感"由后端 sleep 200-1500ms 错开 createdAt 来体现**（这样同人连发 3 条也是 N 个不同时间戳，但访客端是"刷一次看到 3 条"，不是"3 条逐次出现"）。

---

## 三、决策记录

| 议题 | 决策 | 原因 |
|------|------|------|
| 前端是否流式逐字渲染 | **不渲染**。累积到本地，等 [DONE] 一次性从 DB reload | 真人聊天是"一段话就出去了"，逐字渲染反而像 AI |
| **流式分层（场景差异化）** | **self_talk 保留后端流式 + 前端可流式渲染；avatar_chat 必须非流式** | self_talk 主人知道是 AI，无所谓打字机效果；avatar_chat 访客侧必须"分辨不出真人/AI"，任何流式痕迹都会暴露 |
| 字符级 jitter (30-80ms) | **不要** | 既然前端不流式，jitter 无意义；且用户明确反对 |
| 标点分块 (self_talk 块间 200-400ms) | **不要** | 既然不流式，分块节奏也无意义 |
| TypingIndicator 视觉 | **纯文字"在想"**（不带三个点气泡） | "三个点"是 AI 聊天的视觉符号，真人聊天不用；轻量文字提示更像"对方看到了，在想" |
| 累积窗口期间是否显示"在想" | **不显示** | 用户还在输入，过早提示会干扰追加/修改 |
| 主人在回信时是否显示"在想" | **不显示** | 真人被接管后不会"立即回"；提示"对方在想"反而误导 |
| 工具调用时前端是否显示进度 | **不显示**任何"AI 正在查询/写入"提示 | 用户只看"在想"；工具调用（sticker 查询/memory 写入/history 检索）都在后端透明完成 |
| 节奏协议 (XML 标签) | **保留作为 Phase 2**，未实施 | 当前 avatar_chat 改成非流式后，协议层可以等"分条消息"需求真正出现时再上 |
| 思考延迟 (getRealisticDelay) | **保留** | 后端在 LLM 调用前 sleep 一段时间，让前端"在想"提示有真实时间显示 |
| 访客连发 → 合并 vs 独立存 | **每条独立存 DB，后端会话级 debounce 调 LLM** | 早期方案是"前端累积 + 合并发送为一条"，会导致访客端 reload 后 UI 上 N 个气泡变 1 个。独立存 DB + 后端 debounce 既保留"看完再回"又让 UI 与 DB 一致 |
| LLM 拆 `<msg>` 后 N 条气泡的"节奏感" | **后端每条 insert 前随机 sleep 200-1500ms**（错开 createdAt） | 真人连发 3 条有时间间隔，但访客端不需要"3 条逐次出现"——polling 一次 reload 看到 3 条。**不**用 SSE 推逐条事件（违反访客页不流式原则） |

---

## 四、核心机制 1：后端会话级 Debounce

### 4.1 问题

真人场景：访客连发几条消息，AI 一次性统一回应（"看完再回"）。最早的做法是"前端累积窗口 + 合并发送"——但这样 DB 只存一条合并消息，访客端 reload 时 UI 上原本的 N 个气泡瞬间变成 1 个，破坏了"自己连发了几条"的体感。

### 4.2 机制（修订后）

访客每发一条消息**立即 POST**到后端，后端**立即写 DB**（每条独立存），然后在**会话级别**做 debounce：

```
访客发 A
  → 立即 push 到本地（独立气泡）
  → 立即 POST /message（A 写入 DB，row#1）
  → 后端：clear 该 conversationId 的旧 timer → 启动新 timer (delay=getRealisticDelay(len(A)))
访客发 B（500ms 后）
  → 立即 push 到本地（独立气泡 #2）
  → 立即 POST /message（B 写入 DB，row#2）
  → 后端：clear 旧 timer → 启动新 timer (delay=getRealisticDelay(len(B)))
访客发 C（500ms 后）
  → 立即 push 到本地（独立气泡 #3）
  → 立即 POST /message（C 写入 DB，row#3）
  → 后端：clear 旧 timer → 启动新 timer (delay=getRealisticDelay(len(C)))
[用户停手 ~1-4s]
  → timer 到期 → runAvatarReply()
  → 读 history（3 条 user + 已有 avatar/owner）→ 调 LLM → 写一条 avatar 消息
访客端 polling 检测到新 avatar 消息 → reload → UI 出现 3 个 user 气泡 + 1 个 avatar 气泡
```

**为什么这样做**：
- DB 每条独立存 → 访客端 reload 后 UI 与 DB 一致 → 不会"3 变 1"
- AI 看到完整 history（按 createdAt 排序）→ 仍能"看完再回"
- 用户边发边等的体感保留（push 立即可见 + 后端 debounce 等停手）

**核心收益**：
- 模拟真人"看到对方连续发了几条后再统一回应"
- 访客端 UI 与 DB 永远一致（真相源唯一）
- 不需要前端复杂的累积窗口 + 合并发送逻辑

### 4.3 访客端的等待机制

后端不返 SSE 流（avatar_chat 立即返 200 `{status: 'queued'}` 或 `waiting_for_owner`）。访客端发起 **polling**（间隔 1.2s，最大 15s）检测新消息：

- 检测到 `role === 'avatar' | 'owner_override'` 的新消息 → 停止 polling + 更新 UI
- 15s 内没新消息 → 停止 polling（避免泄漏）

### 4.4 边界与异常

| 情况 | 处理 |
|------|------|
| 访客连发期间主人接管 | 后端 timer 到期时读 `conv.isOwnerInControl`，若为 true 则跳过 LLM 调用。访客端 polling 检测到 `owner_override` 消息后停止 |
| 访客发完一条后等 1h | 800-4000ms debounce 仍会触发，AI 回复（用户停手 = AI 思考时间已过）|
| Server 重启 / hot reload | 内存 timer 清空 → 访客消息已写 DB 但 AI 不会自动回复。可接受（开发态）或加磁盘持久化（生产态）|
| 多个访客同时访问同一主人 | 每个 conversationId 独立 timer，无冲突 |

### 4.5 仅访客端启用

自我对话（self_talk）的主人知道是 AI，不需要"看完再回"，保持"发一条立即调 LLM"的同步流式行为。

---

## 五、核心机制 2：思考延迟（Thinking Latency）

### 5.1 机制

后端在调用 LLM 之前 sleep 一段时间，模拟"AI 在想"：

```typescript
// src/lib/utils.ts
export function getRealisticDelay(textLength: number): number {
  const baseDelay = 800;
  const perCharDelay = 30;
  const jitter = Math.random() * 500;
  return Math.min(baseDelay + textLength * perCharDelay + jitter, 4000);
}

// message route 里：
await new Promise(resolve => setTimeout(resolve, getRealisticDelay(content.length)));
// 之后再开始 streamChat
```

延迟范围：800-4000ms，文字越长延迟略长（带 jitter 避免规律感）。

### 5.2 与"在想"提示的配合

- 前端 fetch 后立即 `setIsTyping(true)` —— 用户立刻看到反馈
- 后端 sleep 期间：前端显示"在想"提示
- 后端开始 streaming：前端依然累积不渲染
- 后端发完 [DONE]：前端 reload 消息，关闭"在想"

这样前端"在想"提示有真实的持续时间，不会一闪而过。

---

## 六、核心机制 3：完整内容输出（No Streaming Render）

### 6.1 决策

前端不再流式逐字渲染 AI 回复。改为：

```
后端 SSE 流式（保留，便于协议扩展和未来用）
  ↓
前端 reader.read() 读 token
  ↓
累积到 streamContent 变量
  ↓
【不调用 setMessages】
  ↓
收到 data: [DONE]
  ↓
fetch /api/conversation/:id（reload 整段对话）
  ↓
setMessages(reloadData.messages) — 一次性更新
  ↓
AI 回复作为一条完整气泡出现
```

### 6.2 为什么这样设计

- 真人聊天是"一段话就出去了"，没有"对方一个字一个字打字"的视觉
- 流式逐字是 LLM 时代的视觉惯例，但在拟人化场景下反而暴露了"非人"感
- 后端 SSE 仍保留：未来接节奏协议（XML 标签）时解析器需要逐 token 处理
- 前端 reader 仍在 read：不浪费后端推送，只是不渲染

### 6.3 代码骨架

```typescript
// handleSend 核心逻辑（三个面板通用模式）
setIsTyping(true);
const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = '';
let streamContent = '';  // 累积但不渲染
let done = false;

while (!done) {
  const { done: readerDone, value } = await reader.read();
  if (readerDone) break;
  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() || '';
  for (const line of lines) {
    if (!line.startsWith('data: ')) continue;
    const data = line.slice(6).trim();
    if (data === '[DONE]') { done = true; break; }
    try {
      const parsed = JSON.parse(data);
      if (parsed.content) {
        streamContent += parsed.content;
        // 故意不调用 setMessages
      }
    } catch {}
  }
}

// 流结束，从数据库一次性 reload
const reloadRes = await fetch(`/api/conversation/${conversationId}`);
const reloadData = await reloadRes.json();
setMessages(reloadData.messages ?? []);
setIsTyping(false);
```

---

## 七、TypingIndicator 视觉

### 7.1 当前实现：纯文字 + 呼吸点

```tsx
<div className="flex items-center gap-2 py-3">
  <span className="h-1.5 w-1.5 rounded-full breathe-2.4s" />
  <span className="text-[12px] muted">AI 在想</span>
</div>
```

- 没有气泡容器、没有"三个点"跳动
- 文字内容随场景变化：自我对话 "AI 在想"，访客端 "{ownerName} 在想"，主人接管 "AI 在想"
- 呼吸的小点增加生命感但不抢注意力

### 7.2 为什么不做三态

原计划"思考中 / 打字中 / 等待下一条"三态已被否定：当前前端不流式渲染，不存在"打字中"状态。TypingIndicator 只在"AI 在生成回复中"显示，收到 [DONE] 就消失——单态足够。

---

## 八、场景差异化策略（当前实现）

| 场景 | 会话级 debounce | 思考延迟 | 完整内容输出 | "在想"提示显示条件 |
|------|----------------|----------|--------------|---------------------|
| 自我对话 (self_talk) | ❌ | ✅ | ✅ | 立即（fetch 前）|
| 访客对话 (avatar_chat) | ✅ | ✅ | ✅ | fetch 后立即显示，polling 检测到 avatar / owner_override 消息后关闭 |
| 主人接管 (owner_override) | ❌ | ✅ | ✅ | 不显示（主人在回信时）|
| 访客被接管后的等待 | ❌ | — | — | 200 (waiting_for_owner) 也不显示 |

**最小化原则**：自我对话只做"思考延迟 + 完整内容输出"两个小改动，不引入协议层。

---

## 九、实施路径（已修订）

### Phase 1：基础拟人化 ✅ 已完成

**目标**：让"思考延迟 + 完整输出"在 self_talk 生效；让"后端会话级 debounce + 访客端 polling"在 avatar_chat 生效，DB 与 UI 永远一致。

已完成：
1. ✅ 后端：`getRealisticDelay` 在 self_talk 和 avatar_chat 路径都生效
2. ✅ 后端：avatar_chat 走**会话级 debounce**（模块级 `replyTimers: Map<conversationId, NodeJS.Timeout>`），每条消息独立写 DB，访客连发 N 条 → timer 重置 N 次 → 停手后 800-4000ms 调 1 次 LLM
3. ✅ 前端：访客端去掉累积窗口，每条消息**立即 POST**（`pendingMessagesRef` + `coalesceTimerRef` 已删除）
4. ✅ 前端：访客端加 **polling** 检测新消息（间隔 1.2s，最大 15s，看到 avatar/owner_override 消息后停）
5. ✅ 前端：TypingIndicator 纯文字版（不是三个点）
6. ✅ 前端：self_talk 流式响应**累积不渲染**，收到 [DONE] 一次性 reload
7. ✅ 前端：MessageList / ChatContainer 重新接上 isTyping prop
8. ✅ 前端：self_talk 保持"发完即处理"行为（不加 debounce，不走 polling）
9. ✅ 后端：**avatar_chat 改用 `chatComplete`（非流式）**；self_talk 仍用 `streamChat`（流式）。前端不需要改：访客端本来就是 polling 拿消息，self_talk 仍是 reader 读 SSE。LLM 调用层做了场景差异化。

**未做（已取消）**：
- ❌ 字符 jitter (30-80ms) — 既然不流式，jitter 无意义
- ❌ 标点分块 (self_talk 块间 200-400ms) — 同上
- ❌ TypingIndicator 三态 — 单态足够
- ❌ 早期的前端累积窗口方案 — 已删除（导致 DB 存 1 条 + 访客端 UI "3 变 1"）

### Phase 2：消息分条（待决策）

**目标**：让 LLM 自己决定"这条回复要不要拆成多条发"。

候选方案：
- **方案 A（节奏协议，XML 标签）**：在 avatar_chat prompt 里教 LLM 用 `<msg>...</msg>` 拆消息。前端解析器识别 `<msg>` 触发新气泡。后端每条 `<msg>` 存为一条独立数据库消息。
- **方案 B（换行约定）**：LLM 输出多个段落（双换行分隔），前端按段落拆条。简单但不可扩展（无法表达停顿、撤回、表情包）。
- **方案 C（暂时不做）**：保持当前"一段话到底"，等用户反馈再决定。

**推荐方案 A**：协议先行的原则下，XML 标签最稳。Phase 1 已经为它铺好路（后端 SSE 仍逐 token 发，前端 reader 逐 token 读）。

### Phase 3：节奏协议（XML 标签）— 延后

**目标**：在 Phase 2 基础上加入停顿、撤回、表情包、动作等富表达。

预留标签：
- `<msg speed="instant" | "normal" | "slow">...</msg>` — 消息体
- `<pause ms="..."/>` — 两条消息间停顿
- `<recall/>` — 撤回上一条
- `<sticker id="..."/>` — 表情包
- `<action>（笑了笑）</action>` — 动作描述
- `<typing ms="..."/>` — 显式告知"在输入"（一般不用）

实施时：
1. 后端 SSE 协议扩展（已天然支持，前端解析即可）
2. 访客端 prompt（[avatar-chat.ts](file:///d:/agents/eme/src/lib/ai/prompts/avatar-chat.ts)）加入节奏规则 + few-shot 示例
3. 前端：节奏协议解析器（XML 标签状态机）
4. 前端：`<msg>` 触发新气泡、`<pause>` 暂停流式渲染
5. 前端：`<msg speed="instant">` 短回应快速渲染

**不改动**：自我对话 prompt、自我对话 UI、数据库消息表结构（一条 `<msg>` = 一条数据库消息）。

### Phase 4：扩展（按需）

- 表情包表 + `<sticker id>` 解析
- `<recall>` 撤回机制
- `<action>` 动作描述
- 跨设备同步（访客手机发 vs 主人 web 旁观的时序）

---

## 十、协议扩展性预留

协议设计的关键是**未来加新东西不破坏老解析**。预留：

| 扩展点 | 标签形式 | 触发动作 |
|--------|----------|----------|
| 表情包 | `<sticker id="happy"/>` | 渲染表情气泡 |
| 撤回 | `<recall/>` | 标记上一条消息"已撤回"（DOM 灰显）|
| 动作 | `<action>（笑了笑）</action>` | 渲染为斜体小字（IM 中常见）|
| 表情反应 | `<react to="msg_123" type="heart"/>` | 在指定消息下加反应图标 |
| 主动输入提示 | `<typing ms="2000"/>` | 长思考时主动告知（一般不用）|
| 图片/链接 | `<asset type="image" id="..."/>` | 渲染为图片卡片 |

**新标签如何加**：解析器是状态机模式，加一个 case 即可。LLM 学新标签只需在 prompt 里加规则。

---

## 十一、风险与边界

### 11.1 LLM 遵从性

**风险**：LLM 不按协议输出（漏闭合标签、属性缺失、不在合适位置用 pause）。

**对策**：
- Prompt 里强调 + 3-5 个 few-shot 示例
- 解析器容错：标签不闭合视为普通文本、属性缺失用默认值
- 后端在 LLM 响应后做一次"协议合规性检查"（可选），不合规时回退到普通流式

### 11.2 时机边界

| 情况 | 边界值 |
|------|--------|
| 累积窗口最短 | 800ms（再短就感受不到"思考"了）|
| 累积窗口最长 | 5000ms（再长用户以为卡了）|
| 自适应 | 消息越长 → 窗口越长（线性，100 字以内 1500-2500，100-300 字 2000-3500，> 300 字 2500-4000）|
| 思考延迟 | 800-4000ms，与累积窗口独立计算 |
| pause 标签 ms | 400-3000ms，超出范围截断 |

### 11.3 性能

- 节奏协议让"一条 AI 回复"变成"多条数据库消息" — 存储开销增加有限（消息本来就存）
- 前端解析器用单线程 setTimeout 链，不阻塞 UI
- 完整内容输出（不流式渲染）减少了前端的 re-render 次数，对长回复更友好
- 表情包系统是另一个独立设计（图片资源、CDN、懒加载）

### 11.4 心理边界

- 拟人化要适度：太像真人会让访客产生不真实期待（"为什么我发了 ta 不立刻回"）  
  → Phase 1 已通过纯文字"在想"提示做软补偿
- 节奏协议不能让 AI 显得"敷衍"（频繁 pause + 短回复）  
  → 在 prompt 里强调"停顿是为了'在组织语言'，不是'不耐烦'"

---

## 十二、UX 细节与边界值

### 12.1 TypingIndicator 渐隐

当前实现：`{isTyping && <TypingIndicator text={typingText} />}`，收到 [DONE] 后 `setIsTyping(false)`，组件自带 AnimatePresence 做 0.35s 淡出（不卡顿）。

未来可优化：流首字到达时 TypingIndicator 渐隐（不立即消失），新消息气泡从下方 8px 滑入。但当前不流式渲染，"流首字到达"等同于收到 [DONE]，不存在中间态。

### 12.2 多条消息滚动

`scrollIntoView({ behavior: 'smooth' })` 在 messages 变化时触发。依赖放在 `useEffect([messages, isTyping])` —— TypingIndicator 出现时也滚到底，确保用户能看到提示。

未来可优化：用户已经向上滚动看历史时不强制滚到底（保留阅读位置）。

### 12.3 短回应（< 5 字）

Phase 1 暂未区分。Phase 2 节奏协议上线后用 `<msg speed="instant">` 标记，前端做快速渲染。

### 12.4 表情包

不在 Phase 2 实施范围内，但解析器要预留。Phase 3 单独设计。

---

## 十三、开放问题

1. **Phase 2 消息分条的方案选择** — 节奏协议（XML）还是换行约定？推荐 XML，但增加前端解析复杂度。
2. **累积窗口的随机算法** — 用对数正态分布？正态分布？还是均匀随机？影响"真人感"程度。
3. **节奏协议是否要后端强制** — 还是在 prompt 里软引导？后端强制更稳但增加复杂度。
4. **撤回标签的边界** — LLM 主动撤回是表演性的，要约束"什么时候才撤回"（不能每条都撤回显得不专业）。
5. **表情包协议** — 表情包 ID 用全局唯一字符串还是按主人分组的 ID？
6. **跨设备同步** — 访客在手机发了一条，主人同时在 web 旁观，时序怎么处理？（现有代码已有 polling，节奏协议要不要影响 polling 频率？）

---

## 十四、相关代码位置（当前状态）

| 模块 | 文件 | 状态 |
|------|------|------|
| 自我对话前端 | [SelfTalkPanel.tsx](file:///d:/agents/eme/src/components/owner/SelfTalkPanel.tsx) | ✅ 累积不渲染 + 一次性 reload；fetch 前 setIsTyping；走同步 SSE 流 |
| 访客对话前端 | [room page](file:///d:/agents/eme/src/app/r/[username]/page.tsx) | ✅ 每条消息立即 POST + 后端会话级 debounce；polling 检测新消息；不带 `getCoalesceDelay` |
| 分身对话前端 | [VisitorConversationDetail.tsx](file:///d:/agents/eme/src/components/visitor/VisitorConversationDetail.tsx) | ✅ ownerOverride 发言走 200 reload（不再消费 SSE 流）|
| 消息 API | [message/route.ts](file:///d:/agents/eme/src/app/api/conversation/[id]/message/route.ts) | ✅ self_talk 同步 SSE 流；avatar_chat 写 DB 后 debounce timer 调 `runAvatarReply`（内部用 `chatComplete` 非流式）|
| 访客 GET | [conversation/[id]/route.ts](file:///d:/agents/eme/src/app/api/conversation/[id]/route.ts) | ✅ 主人 (session) / 访客 (`?visitorSessionId=`) 都可读 |
| 访客 prompt | [avatar-chat.ts](file:///d:/agents/eme/src/lib/ai/prompts/avatar-chat.ts) | ⏳ Phase 2/3：加节奏规则（待）|
| 自我对话 prompt | [self-chat.ts](file:///d:/agents/eme/src/lib/ai/prompts/self-chat.ts) | ✅ 保持现状，不加节奏规则 |
| 延迟工具 | [utils.ts](file:///d:/agents/eme/src/lib/utils.ts) | ✅ `getRealisticDelay`（保留） + `getCoalesceDelay`（不再使用，可清理）|
| MessageList | [MessageList.tsx](file:///d:/agents/eme/src/components/chat/MessageList.tsx) | ✅ isTyping prop + scrollIntoView |
| ChatContainer | [ChatContainer.tsx](file:///d:/agents/eme/src/components/chat/ChatContainer.tsx) | ✅ 透传 isTyping / typingText |
| TypingIndicator | [TypingIndicator.tsx](file:///d:/agents/eme/src/components/chat/TypingIndicator.tsx) | ✅ 纯文字 + 呼吸点（无气泡、三个点） |
