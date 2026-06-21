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
