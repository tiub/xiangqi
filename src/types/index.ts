// ====== 用户与认证 ======

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  themeId: string;
  customThemeConfig?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ====== 画像 (Profile) ======

export interface Profile {
  id: string;
  userId: string;
  data: ProfileData;
  vector?: number[] | null;
  evolutionLog: EvolutionEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfileData {
  personality?: PersonalityLayer;
  values?: ValuesLayer;
  aesthetics?: AestheticsLayer;
  communication?: CommunicationLayer;
  relationship?: RelationshipLayer;
  contradictions?: ContradictionLayer[];
  expression?: ExpressionLayer;
}

export interface PersonalityLayer {
  openness?: number;
  conscientiousness?: number;
  extraversion?: number;
  agreeableness?: number;
  emotionalStability?: number;
  attachmentStyle?: 'secure' | 'anxious' | 'avoidant' | 'disorganized';
  notes?: string;
}

export interface ValuesLayer {
  coreValues?: string[];
  priorities?: Record<string, number>;
  moralIntuition?: string;
  worldviewAssumptions?: string[];
}

export interface AestheticsLayer {
  sensoryPreferences?: string;
  aestheticCategories?: string[];
  experienceMode?: 'emotional' | 'analytical';
  culturalAesthetic?: string;
}

export interface CommunicationLayer {
  loveLanguages?: string[];
  conflictStyle?: 'competing' | 'collaborating' | 'compromising' | 'avoiding' | 'accommodating';
  socialEnergySource?: string;
  socialEnergyDrain?: string;
}

export interface RelationshipLayer {
  strangerPresentation?: string;
  acquaintancePresentation?: string;
  friendPresentation?: string;
  closeFriendPresentation?: string;
}

export interface ContradictionLayer {
  area: string;
  description: string;
  confidence: number;
}

export interface ExpressionLayer {
  languageHabits?: string;
  humorStyle?: string;
  emotionalExpression?: string;
  silenceMeaning?: string;
}

// 画像演化日志
export interface EvolutionEntry {
  timestamp: Date;
  changeType: 'add' | 'update' | 'contradiction_found';
  field: string;
  description: string;
  sourceMessageIds: string[];
  previousValue?: unknown;
  newValue?: unknown;
}

// ====== 对话 ======

export type ConversationType = 'self_talk' | 'avatar_chat';

export interface Conversation {
  id: string;
  userId: string;
  type: ConversationType;
  visitorId?: string | null;
  visitorSessionId?: string | null;
  isActive: boolean;
  isOwnerInControl: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system' | 'avatar' | 'owner_override';
  content: string;
  // 主人预览窗口: pending (主人后台可见，访客暂不可见) / visible (访客可见) / cancelled (主人取消，访客不显)
  status: 'visible' | 'pending' | 'cancelled';
  // pending → visible 的预期时间（毫秒时间戳）。主人预览窗口用。
  revealAt?: Date | null;
  metadata?: MessageMetadata;
  createdAt: Date;
}

export interface MessageMetadata {
  isDraft?: boolean;
  profileUpdatesTriggered?: string[];
  // kind === 'sticker' 时表示这条消息是表情包气泡（独立气泡，无文字气泡容器）
  //   stickerId: 引用 stickers 表 id（用于后续查询/删除/审计）
  //   src:       渲染时用的资源（emoji 字符或图片 URL）— 冗余存一份避免每次发消息都查表
  //   alt:       无法渲染时的回退文本
  //   label:     短标签，用于右键菜单"复制"等场景的可读描述
  kind?: 'sticker';
  stickerId?: string;
  src?: string;
  alt?: string;
  label?: string;
}

// 引用预览 — 右键"引用"后输入框上方显示的引用块
export interface QuoteRef {
  id: string;
  content: string;
  speakerLabel: string;
}

// ====== 主题 ======

export interface ThemeDefinition {
  id: string;
  name: string;
  nameZh: string;
  description: string;
  preview: ThemePreview;
  tokens: ThemeTokens;
  fonts: ThemeFonts;
  radii: ThemeRadii;
  shadows: ThemeShadows;
  motion: ThemeMotion;
  components: ThemeComponentTokens;
  AmbientBackground?: React.ComponentType;
}

export interface ThemePreview {
  gradient: string;
  accentDot: string;
}

export interface ThemeTokens {
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  surfaceOverlay: string;
  primary: string;
  primaryMuted: string;
  primaryGlow: string;
  text: string;
  textMuted: string;
  textInverse: string;
  border: string;
  borderSubtle: string;
  danger: string;
  success: string;
}

export interface ThemeFonts {
  heading: string;
  body: string;
  mono: string;
}

export interface ThemeRadii {
  sm: string;
  md: string;
  lg: string;
  xl: string;
  full: string;
}

export interface ThemeShadows {
  sm: string;
  md: string;
  lg: string;
  glow: string;
  inset: string;
}

export type EasingTuple = [number, number, number, number];

export interface ThemeMotion {
  fast: string;
  normal: string;
  slow: string;
  spring: string;
  easing: {
    default: EasingTuple;
    entrance: EasingTuple;
    exit: EasingTuple;
    bounce: EasingTuple;
  };
}

export interface ThemeComponentTokens {
  message: MessageThemeTokens;
  input: InputThemeTokens;
  button: ButtonThemeTokens;
  sidebar: SidebarThemeTokens;
}

export interface MessageThemeTokens {
  user: MessageVariantTokens;
  ai: MessageVariantTokens;
  owner: MessageVariantTokens;
  system: MessageVariantTokens;
  radius: string;
  maxWidth: string;
}

export interface MessageVariantTokens {
  background: string;
  text: string;
  border?: string;
  shadow?: string;
}

export interface InputThemeTokens {
  background: string;
  border: string;
  borderFocus: string;
  text: string;
  placeholder: string;
  radius: string;
}

export interface ButtonThemeTokens {
  primary: ButtonVariantTokens;
  secondary: ButtonVariantTokens;
  ghost: ButtonVariantTokens;
  radius: string;
}

export interface ButtonVariantTokens {
  background: string;
  text: string;
  border?: string;
  shadow?: string;
  hoverBackground: string;
}

export interface SidebarThemeTokens {
  background: string;
  border: string;
  itemHover: string;
  itemActive: string;
  text: string;
  textMuted: string;
}

// ====== 表情包 ======

export type StickerKind = 'emoji' | 'image';

export interface Sticker {
  id: string;
  ownerUserId: string | null; // null = 系统预设（全局共享）
  label: string;
  description: string;
  tags: string[];
  kind: StickerKind;
  src: string; // emoji 字符 或 图片 URL
  sortOrder: number;
  createdAt: Date;
}

// ====== 表情包压缩包（导入/导出清单） ======
// 一个 zip = manifest.json + images/<file>。manifest 自描述每张图对应什么元数据。

export interface StickerPackEntry {
  kind: StickerKind;
  /** image: zip 内相对路径（如 images/abc.png）；emoji: 不用 */
  file?: string;
  /** emoji: emoji 字符（如 😊）；image: 不用 */
  src?: string;
  label: string;
  description: string;
  tags: string[];
}

export interface StickerPackManifest {
  version: number;
  exportedAt?: string;
  stickers: StickerPackEntry[];
}
