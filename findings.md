# 发现与决策

## 需求
- 从专业艺术审美角度全面提升「相期」前端视觉品质
- 10 个优化维度：深度层次、微交互、品牌感、排版节奏、环境背景、Profile可视化、空状态、列表视觉、全局留白

## 研究发现
- 项目使用 Next.js 16 + React 19 + Tailwind CSS 4 + framer-motion
- 已有 ThemeProvider 系统支持 3 套主题（晨光/深夜/水墨）
- 组件大量使用 inline style 而非 Tailwind class
- 主题 token 定义在 themes.ts，组件通过 useTheme() 获取

## 技术决策
| 决策 | 理由 |
|------|------|
| 在 globals.css 添加通用 utility class | 减少组件重复代码 |
| MessageBubble 深度效果用 CSS 而非 JS | 性能更好 |
| 保持 inline style 模式 | 与现有代码风格一致 |
| 不引入 canvas/WebGL | 保持轻量，CSS 动画足够 |

## 遇到的问题
| 问题 | 解决方案 |
|------|---------|
|      |         |

## 资源
- framer-motion 已安装，可用于复杂动画
- lucide-react 图标库已安装
- Tailwind CSS 4 使用 @theme 语法

## 视觉/浏览器发现
-

## 会话 2026-06-23 新发现

### 设计决策
- **"AI 看着画像自己聊多深"是核心价值** — 用户明确反对"硬编码阶段"这种补丁式设计。这指向一个原则：AI 应有"自主判断"能力，不被系统 stage 字段束缚。在 self-chat prompt 里把"4 档"作为 AI 自由参考的语义指引，不是 hard rule。
- **节奏协议必须从"骨架"开始** — 设计文档早就规划了 `<msg>` 协议，今天才落地。先做"拆分"骨架，未来加 `<pause>`/`<recall>`/`<sticker>` 时解析器是状态机，加 case 即可。

### 技术决策
| 决策 | 理由 |
|------|------|
| `parseMsgTags` 作为独立模块 (message-protocol.ts) | 未来协议扩展（`<pause>`/`<recall>` 等）有独立归属地，不污染 utils |
| `<msg>` 之间**不**加任何字符（无空格无换行） | LLM 行为最简单稳定，few-shot 里也明确禁止 |
| 解析器容错：标签不存在 → null（让后端走"整段作为一条"分支） | LLM 偶尔不按协议输出时不能报错打断 |
| 用 `ORDER BY createdAt, rowid` 而非升级 schema 到 timestamp_ms | schema 改动影响范围大（迁移/所有读端），rowid 兜底零成本；后续真需要 `<pause ms>` 精度再考虑升级 |
| 不引入前端解析器 | 当前访客端是 polling + 一次性 reload，N 条消息自然出现 N 个气泡。"按节奏逐条显示"是 Phase 3 的事 |

### 风险/边界
- LLM 遵从性：依赖 prompt 中的 few-shot。如发现 LLM 不按协议输出频次高，需要补 few-shot 或后端正则后处理（如强制加 `<msg>` 包裹）
- 同秒排序：用 rowid 兜底后稳定。但若未来 N 特别大或长会话中 rowid 持续增长，潜在 I/O 性能问题——目前规模无问题
- 未做：`<pause ms="...">` 显式停顿标签。前端不做"逐条间隔渲染"会导致 N 条气泡一次性出现，对真人感略有损失（但访客端"在想"提示 → 一次性出现 3 条气泡也合理）
