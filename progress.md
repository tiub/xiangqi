# 进度日志

## 会话：2026-06-21
（历史会话：阶段 1-10 视觉优化 + Phase 1 MVP 实施）

## 会话：2026-06-23

### 方向 C：self_talk 阶段硬编码清理
- **状态：** complete
- **动机：** message/route.ts 把 `conversationStage: 'surface'` 硬编码传给 prompt，违反了"AI 自己决定聊多深"的原则
- **完成时间：** 2026-06-23
- **执行的操作：**
  - [self-chat.ts](file:///d:/agents/eme/src/lib/ai/prompts/self-chat.ts)：删除 `SelfChatContext.conversationStage` 字段及 stageGuidance 分支
  - prompt 改为"看画像自己决定聊多深"——4 档（空白/表层/丰富/丰满）作为 AI 自由参考的语义指引，没有硬编码阶段值
  - [message/route.ts](file:///d:/agents/eme/src/app/api/conversation/%5Bid%5D/message/route.ts) self_talk 分支：移除 `conversationStage` 字段传入
- **创建/修改的文件：**
  - src/lib/ai/prompts/self-chat.ts
  - src/app/api/conversation/[id]/message/route.ts

### 方向 A：拟人化 Phase 2 — 节奏协议 (XML `<msg>` 拆分)
- **状态：** complete
- **动机：** 真人聊天不会把整段回复塞进一个气泡。docs/realistic-dialogue-design.md 早就规划了 `<msg>` 协议，Phase 1 没落地。
- **完成时间：** 2026-06-23
- **执行的操作：**
  - 新建 [message-protocol.ts](file:///d:/agents/eme/src/lib/ai/message-protocol.ts)：`parseMsgTags()` 解析器，7 个边界用例通过（基本拆分/单条/无标签/未配对/空内容/大小写/跨行）
  - [avatar-chat.ts](file:///d:/agents/eme/src/lib/ai/prompts/avatar-chat.ts)：prompt 加 `<msg>` 协议规则 + 3 个 few-shot 示例 + 错误示例
  - [message/route.ts](file:///d:/agents/eme/src/app/api/conversation/%5Bid%5D/message/route.ts) `runAvatarReply`：
    - LLM 输出用 `parseMsgTags` 拆成 N 条独立入库（无标签时整段作为一条，向后兼容）
    - 移除了之前的"占位 → update"两段式
  - [conversation/[id]/route.ts](file:///d:/agents/eme/src/app/api/conversation/%5Bid%5D/route.ts)：`ORDER BY created_at, rowid` 保证同秒插入的多条 `<msg>` 按写入顺序稳定返回
  - 清理：移除 message/route.ts 中未使用的 `chatComplete` import
- **创建/修改的文件：**
  - src/lib/ai/message-protocol.ts (新建)
  - src/lib/ai/prompts/avatar-chat.ts
  - src/app/api/conversation/[id]/message/route.ts
  - src/app/api/conversation/[id]/route.ts

### 验证
- ✅ `npm run build` 通过
- ✅ `parseMsgTags` 7 个边界用例手测通过
- ✅ TODO 标记 0 个
- ⚠️ 未做（已记录为后续）：前端"按节奏协议逐条显示"（设计文档 Phase 3 的 `<pause ms>` 标签）

## 错误日志
| 时间戳 | 错误 | 尝试次数 | 解决方案 |
|--------|------|---------|---------|
| 2026-06-23 | 同秒插入的 N 条 `<msg>` 在 ORDER BY createdAt 顺序不稳定 | 1 | 改用 ORDER BY createdAt, rowid（rowid 单调递增兜底） |

## 五问重启检查
| 问题 | 答案 |
|------|------|
| 我在哪里？ | A 方向 + C 方向都完成，验证通过 |
| 我要去哪里？ | 用户给的下一步指令 |
| 目标是什么？ | 拟人化 + 清理硬编码，让数字分身更像真人 |
| 我学到了什么？ | 见 findings.md |
| 我做了什么？ | 节奏协议 `<msg>` 拆分 + self_talk 阶段清理 |

---
*每个阶段完成后或遇到错误时更新此文件*
