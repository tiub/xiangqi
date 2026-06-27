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

## 会话：2026-06-25

### 修复：dev server 跨源保护导致字体 403 + HMR 断连

- **状态：** complete
- **动机：** `npm run dev` 后，从局域网 IP `http://192.168.31.245:3000` 访问时，
  - `GET /__nextjs_font/geist-latin.woff2` → 403
  - `ws://.../_next/webpack-hmr` → connection failed
- **根因：** Next.js 16 默认对 dev-only 资源做跨源保护，只放行启动时声明的主机名（默认 `localhost`）。192.168.31.245 不在白名单 → 字体 403 / WebSocket 拒接。**两个错误是同一根因的两种表现。**
- **修复（v2，env 驱动）：**
  - 最初直接把 `192.168.31.245` 写死在 `next.config.ts` 里，但 IP 是个人开发环境元数据，硬编码会引入 DHCP 漂移 / 团队污染 git / 多设备维护成本。
  - 改为从 `ALLOWED_DEV_ORIGINS` 环境变量读（逗号分隔多值），保持"配置进 env / 代码只读 env"的项目约定。
  - [next.config.ts](file:///d:/agents/eme/next.config.ts)：`process.env.ALLOWED_DEV_ORIGINS` 解析后传入 `allowedDevOrigins`，未设置时退化为 Next.js 16 默认安全行为。
  - [.env.example](file:///d:/agents/eme/.env.example)：增加该变量说明。
  - 官方开关说明：[allowedDevOrigins.md](file:///d:/agents/eme/node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/allowedDevOrigins.md)。仅 dev 模式生效，不是打补丁。
- **用户侧需要做的（一次）：** 在自己的 `.env` 加一行 `ALLOWED_DEV_ORIGINS=192.168.31.245` 后重启 dev server。
- **验证：** `npm run build` 通过；route 表完整。

## 错误日志
| 时间戳 | 错误 | 尝试次数 | 解决方案 |
|--------|------|---------|---------|
| 2026-06-23 | 同秒插入的 N 条 `<msg>` 在 ORDER BY createdAt 顺序不稳定 | 1 | 改用 ORDER BY createdAt, rowid（rowid 单调递增兜底） |
| 2026-06-25 | dev server 访问局域网 IP 时字体 403 + HMR 断连 | 1 | `allowedDevOrigins: ["192.168.31.245"]` |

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
