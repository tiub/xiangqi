# 任务计划：「相期」前端视觉优化

## 目标
从专业艺术审美角度全面提升「相期」前端视觉品质，涵盖深度层次、微交互、品牌感、排版节奏、环境背景等 10 个维度。

## 当前阶段
阶段 1

## 各阶段

### 阶段 1：基础层 — globals.css 与全局样式
- [x] 建立 8px 基线间距系统
- [x] 优化全局 transition（区分 fast/normal/slow）
- [x] 添加自定义滚动条样式
- [x] 添加全局 hover 微动效 class
- [x] 优化字体排版（letter-spacing, line-height 层次）
- **状态：** complete

### 阶段 2：消息气泡 — 深度与交互
- [x] MessageBubble 增加 glassmorphism 效果（backdrop-filter）
- [x] AI 消息增加微妙 inset shadow
- [x] 用户消息增加渐变背景（primary → lighter）
- [x] hover 微上浮 + shadow 增强
- [x] 时间戳字重降至 300，增加透明度层次
- [x] TypingIndicator 点增加颜色层次
- **状态：** complete

### 阶段 3：按钮与输入框 — 微交互
- [x] Button 增加 hover translateY(-1px) + shadow
- [x] Button 增加 active scale(0.98)
- [x] 发送按钮有内容时增加呼吸光晕
- [x] Input focus 光晕扩散动画优化
- [x] 输入框 placeholder 增加 fade 动画
- **状态：** complete

### 阶段 4：登录页 — 品牌仪式感
- [x] 标题"相期"逐字渐入动画
- [x] 背景增加主题相关动态元素
- [x] 输入框 focus 增加渐变 border + 光晕
- [x] 按钮 pressed 微缩放
- [x] 整体卡片增加更精致的阴影层次
- **状态：** complete

### 阶段 5：侧边栏与导航 — 视觉趣味
- [x] Sidebar nav hover 图标微缩放/旋转
- [x] 导航激活态 indicator 增加动画
- [x] ConversationList 增加左侧彩色指示条
- [x] VisitorList 增加首字母头像占位
- [x] 列表项 hover 增加 scale 微缩放
- **状态：** complete

### 阶段 6：环境背景 — 精致化
- [x] Morning Light：多层叠加光斑 + 粒子漂浮
- [x] Midnight：流星尾迹 + 月光渐变
- [x] Ink Wash：水墨晕染 SVG 动画 + 宣纸纹理
- [x] 背景切换过渡动画优化
- **状态：** complete

### 阶段 7：Profile Panel — 视觉叙事
- [x] 各维度改为卡片式设计 + 图标装饰
- [x] 矛盾层用对立色块视觉标记
- [x] 演化日志改为时间线 (timeline) 视觉
- [x] 增加性格特质雷达图或简单可视化
- **状态：** complete

### 阶段 8：空状态与加载 — 骨架屏
- [x] 消息列表空状态增加优雅图标/动画
- [x] 加载状态改为骨架屏 (skeleton)
- [x] 错误状态增加重试按钮
- [x] VisitorList 空状态优化
- **状态：** complete

### 阶段 9：全局打磨 — 排版与留白
- [x] 主内容区 padding 增加
- [x] 消息列表底部渐变消隐
- [x] 面板分隔优化（不同背景色 + 间隙）
- [x] 全局 shadow 层次细化
- **状态：** complete

### 阶段 10：最终验证
- [x] 构建验证 `npm run build`
- **状态：** complete

## 关键问题
1. 动画性能：backdrop-filter 在低配设备上可能卡顿，需提供降级方案
2. 水墨主题的 LXGW WenKai 字体需确保加载

## 已做决策
| 决策 | 理由 |
|------|------|
| 使用 CSS 变量 + JS 动态设置 | 项目已采用 ThemeProvider 模式，保持一致 |
| 不引入新 UI 库 | 项目已有 framer-motion + lucide-react，足够 |
| 渐进式优化 | 每个阶段独立可验证，降低风险 |

## 遇到的错误
| 错误 | 尝试次数 | 解决方案 |
|------|---------|---------|
|      |         |         |

## 备注
- 随着进度更新阶段状态：pending → in_progress → complete
- 做重大决策前重新读取此计划
- 记录所有错误，避免重复
