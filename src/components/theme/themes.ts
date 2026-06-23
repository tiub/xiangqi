import type { ThemeDefinition, ThemeMotion } from '@/types';
import {
  MorningLightBackground,
  MidnightBackground,
  InkWashBackground,
  GhibliBackground,
} from './AmbientBackgrounds';

// 共享动效默认值
const motion: ThemeMotion = {
  fast: '150ms',
  normal: '250ms',
  slow: '400ms',
  spring: '600ms',
  easing: {
    default: [0.4, 0, 0.2, 1],
    entrance: [0.16, 1, 0.3, 1],
    exit: [0.4, 0, 1, 1],
    bounce: [0.34, 1.56, 0.64, 1],
  },
};

export const themes: Record<string, ThemeDefinition> = {
  // ========== 晨光 — 清新文艺风 ==========
  'morning-light': {
    id: 'morning-light',
    name: 'Morning Light',
    nameZh: '晨光',
    description: '温暖、明亮、亲切',
    preview: {
      gradient: 'linear-gradient(135deg, #FAF6F0 0%, #F5E6D0 50%, #EDD4B8 100%)',
      accentDot: '#C97B5E',
    },
    tokens: {
      background: '#FAF6F0',
      backgroundSecondary: '#F2EAE0',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfaceOverlay: 'rgba(255, 255, 255, 0.85)',
      primary: '#C97B5E',
      primaryMuted: 'rgba(201, 123, 94, 0.10)',
      primaryGlow: 'rgba(201, 123, 94, 0.20)',
      text: '#2D2520',
      textMuted: '#8A7B6E',
      textInverse: '#FFFBF5',
      border: '#E8DFD3',
      borderSubtle: '#F0E8DC',
      danger: '#C94440',
      success: '#4E9A52',
    },
    fonts: {
      heading: "'LXGW WenKai', 'Noto Serif SC', 'Songti SC', serif",
      body: "'LXGW WenKai', 'Noto Sans SC', 'PingFang SC', sans-serif",
      mono: "'Geist Mono', 'SF Mono', monospace",
    },
    radii: { sm: '8px', md: '14px', lg: '20px', xl: '28px', full: '9999px' },
    shadows: {
      sm: '0 1px 2px rgba(45, 37, 32, 0.04), 0 1px 1px rgba(45, 37, 32, 0.03)',
      md: '0 4px 16px rgba(45, 37, 32, 0.06), 0 2px 4px rgba(45, 37, 32, 0.03)',
      lg: '0 16px 48px rgba(45, 37, 32, 0.10), 0 4px 12px rgba(45, 37, 32, 0.05)',
      glow: '0 0 32px rgba(201, 123, 94, 0.18)',
      inset: 'inset 0 1px 2px rgba(45, 37, 32, 0.04)',
    },
    motion,
    components: {
      message: {
        user: {
          background: '#C97B5E',
          text: '#FFFBF5',
          shadow: '0 2px 8px rgba(201, 123, 94, 0.20)',
        },
        ai: {
          background: '#FFFFFF',
          text: '#2D2520',
          border: '1px solid #E8DFD3',
          shadow: '0 1px 4px rgba(45, 37, 32, 0.04)',
        },
        owner: {
          background: '#C97B5E',
          text: '#FFFBF5',
          shadow: '0 2px 8px rgba(201, 123, 94, 0.20)',
        },
        system: {
          background: 'transparent',
          text: '#8A7B6E',
        },
        radius: '18px 18px 4px 18px',
        maxWidth: '70%',
      },
      input: {
        background: '#FFFFFF',
        border: '#E8DFD3',
        borderFocus: '#C97B5E',
        text: '#2D2520',
        placeholder: '#B8A898',
        radius: '16px',
      },
      button: {
        primary: {
          background: '#C97B5E',
          text: '#FFFBF5',
          hoverBackground: '#B86A4D',
          shadow: '0 2px 8px rgba(201, 123, 94, 0.25)',
        },
        secondary: {
          background: '#F2EAE0',
          text: '#2D2520',
          hoverBackground: '#E8DFD3',
        },
        ghost: {
          background: 'transparent',
          text: '#8A7B6E',
          hoverBackground: 'rgba(138, 123, 110, 0.08)',
        },
        radius: '12px',
      },
      sidebar: {
        background: '#FFFFFF',
        border: '#E8DFD3',
        itemHover: '#FAF6F0',
        itemActive: '#F2EAE0',
        text: '#2D2520',
        textMuted: '#8A7B6E',
      },
    },
    AmbientBackground: MorningLightBackground,
  },

  // ========== 深夜 — 赛博科技风 ==========
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    nameZh: '深夜',
    description: '安静、深邃、思考感',
    preview: {
      gradient: 'linear-gradient(135deg, #0A0E1A 0%, #131826 50%, #1F2937 100%)',
      accentDot: '#00E5FF',
    },
    tokens: {
      background: '#0A0E1A',
      backgroundSecondary: '#131826',
      surface: '#131826',
      surfaceElevated: '#1A2032',
      surfaceOverlay: 'rgba(19, 24, 38, 0.85)',
      primary: '#00E5FF',
      primaryMuted: 'rgba(0, 229, 255, 0.10)',
      primaryGlow: 'rgba(0, 229, 255, 0.25)',
      text: '#E0E6ED',
      textMuted: '#6B7A90',
      textInverse: '#0A0E1A',
      border: '#1F2937',
      borderSubtle: '#161E2E',
      danger: '#FF4D6D',
      success: '#00E599',
    },
    fonts: {
      heading: "'Geist', 'Noto Sans SC', 'PingFang SC', sans-serif",
      body: "'Geist', 'Noto Sans SC', 'PingFang SC', sans-serif",
      mono: "'Geist Mono', 'SF Mono', monospace",
    },
    radii: { sm: '4px', md: '8px', lg: '12px', xl: '16px', full: '9999px' },
    shadows: {
      sm: '0 1px 2px rgba(0, 0, 0, 0.3)',
      md: '0 4px 16px rgba(0, 0, 0, 0.4), 0 0 1px rgba(0, 229, 255, 0.1)',
      lg: '0 16px 48px rgba(0, 0, 0, 0.5), 0 0 2px rgba(0, 229, 255, 0.15)',
      glow: '0 0 24px rgba(0, 229, 255, 0.30)',
      inset: 'inset 0 1px 2px rgba(0, 0, 0, 0.3)',
    },
    motion,
    components: {
      message: {
        user: {
          background: '#00E5FF',
          text: '#0A0E1A',
          shadow: '0 0 16px rgba(0, 229, 255, 0.30)',
        },
        ai: {
          background: '#131826',
          text: '#E0E6ED',
          border: '1px solid #1F2937',
          shadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
        },
        owner: {
          background: '#00E5FF',
          text: '#0A0E1A',
          shadow: '0 0 16px rgba(0, 229, 255, 0.30)',
        },
        system: {
          background: 'transparent',
          text: '#6B7A90',
        },
        radius: '4px 4px 0 4px',
        maxWidth: '70%',
      },
      input: {
        background: '#131826',
        border: '#1F2937',
        borderFocus: '#00E5FF',
        text: '#E0E6ED',
        placeholder: '#3E4A5C',
        radius: '8px',
      },
      button: {
        primary: {
          background: '#00E5FF',
          text: '#0A0E1A',
          hoverBackground: '#33EAFF',
          shadow: '0 0 16px rgba(0, 229, 255, 0.35)',
        },
        secondary: {
          background: '#1A2032',
          text: '#E0E6ED',
          border: '1px solid #1F2937',
          hoverBackground: '#242B40',
        },
        ghost: {
          background: 'transparent',
          text: '#6B7A90',
          hoverBackground: 'rgba(107, 122, 144, 0.10)',
        },
        radius: '6px',
      },
      sidebar: {
        background: '#0D121E',
        border: '#1F2937',
        itemHover: '#131826',
        itemActive: '#1A2032',
        text: '#E0E6ED',
        textMuted: '#6B7A90',
      },
    },
    AmbientBackground: MidnightBackground,
  },

  // ========== 水墨 — 东方古风 ==========
  'ink-wash': {
    id: 'ink-wash',
    name: 'Ink Wash',
    nameZh: '水墨',
    description: '东方意境、留白、文化感',
    preview: {
      gradient: 'linear-gradient(135deg, #F5F1E8 0%, #EDE5D8 50%, #E0D5C4 100%)',
      accentDot: '#8B2C2C',
    },
    tokens: {
      background: '#F5F1E8',
      backgroundSecondary: '#EDE5D8',
      surface: '#FBF8F1',
      surfaceElevated: '#FFFFFF',
      surfaceOverlay: 'rgba(251, 248, 241, 0.90)',
      primary: '#8B2C2C',
      primaryMuted: 'rgba(139, 44, 44, 0.08)',
      primaryGlow: 'rgba(139, 44, 44, 0.15)',
      text: '#1A1612',
      textMuted: '#6B5D4F',
      textInverse: '#FBF8F1',
      border: '#D4CAB8',
      borderSubtle: '#E2D9CC',
      danger: '#8B2C2C',
      success: '#3D6E48',
    },
    fonts: {
      heading: "'LXGW WenKai', 'Noto Serif SC', 'Songti SC', serif",
      body: "'LXGW WenKai', 'Noto Serif SC', 'Songti SC', serif",
      mono: "'Geist Mono', 'Noto Sans SC', monospace",
    },
    radii: { sm: '2px', md: '4px', lg: '6px', xl: '8px', full: '9999px' },
    shadows: {
      sm: '0 1px 2px rgba(26, 22, 18, 0.05)',
      md: '0 4px 16px rgba(26, 22, 18, 0.06), 0 1px 2px rgba(26, 22, 18, 0.03)',
      lg: '0 16px 48px rgba(26, 22, 18, 0.08), 0 4px 8px rgba(26, 22, 18, 0.04)',
      glow: '0 0 24px rgba(139, 44, 44, 0.12)',
      inset: 'inset 0 1px 2px rgba(26, 22, 18, 0.04)',
    },
    motion,
    components: {
      message: {
        user: {
          background: '#8B2C2C',
          text: '#FBF8F1',
          shadow: '0 2px 8px rgba(139, 44, 44, 0.18)',
        },
        ai: {
          background: '#FBF8F1',
          text: '#1A1612',
          border: '1px solid #D4CAB8',
          shadow: '0 1px 4px rgba(26, 22, 18, 0.04)',
        },
        owner: {
          background: '#8B2C2C',
          text: '#FBF8F1',
          shadow: '0 2px 8px rgba(139, 44, 44, 0.18)',
        },
        system: {
          background: 'transparent',
          text: '#6B5D4F',
        },
        radius: '2px 2px 0 2px',
        maxWidth: '72%',
      },
      input: {
        background: '#FBF8F1',
        border: '#D4CAB8',
        borderFocus: '#8B2C2C',
        text: '#1A1612',
        placeholder: '#A09480',
        radius: '2px',
      },
      button: {
        primary: {
          background: '#8B2C2C',
          text: '#FBF8F1',
          hoverBackground: '#741F1F',
          shadow: '0 2px 8px rgba(139, 44, 44, 0.25)',
        },
        secondary: {
          background: '#EDE5D8',
          text: '#1A1612',
          hoverBackground: '#E0D5C4',
        },
        ghost: {
          background: 'transparent',
          text: '#6B5D4F',
          hoverBackground: 'rgba(107, 93, 79, 0.06)',
        },
        radius: '2px',
      },
      sidebar: {
        background: '#FBF8F1',
        border: '#D4CAB8',
        itemHover: '#F5F1E8',
        itemActive: '#EDE5D8',
        text: '#1A1612',
        textMuted: '#6B5D4F',
      },
    },
    AmbientBackground: InkWashBackground,
  },

  // ========== 宫崎骏 — 治愈动漫风 ==========
  ghibli: {
    id: 'ghibli',
    name: 'Ghibli',
    nameZh: '宫崎骏',
    description: '治愈、自然、童趣',
    preview: {
      gradient: 'linear-gradient(135deg, #E8F0F5 0%, #D4E8F0 50%, #B8D8E8 100%)',
      accentDot: '#4A90B8',
    },
    tokens: {
      background: '#F0F6FA',
      backgroundSecondary: '#E0ECF2',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfaceOverlay: 'rgba(255, 255, 255, 0.88)',
      primary: '#4A90B8',
      primaryMuted: 'rgba(74, 144, 184, 0.10)',
      primaryGlow: 'rgba(74, 144, 184, 0.22)',
      text: '#2C3E50',
      textMuted: '#7B8B9E',
      textInverse: '#FFFFFF',
      border: '#C8D8E4',
      borderSubtle: '#DDE8F0',
      danger: '#E57373',
      success: '#7CB342',
    },
    fonts: {
      heading: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      body: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      mono: "'Geist Mono', 'SF Mono', monospace",
    },
    radii: { sm: '10px', md: '16px', lg: '22px', xl: '30px', full: '9999px' },
    shadows: {
      sm: '0 1px 3px rgba(74, 144, 184, 0.06), 0 1px 2px rgba(44, 62, 80, 0.04)',
      md: '0 4px 20px rgba(74, 144, 184, 0.08), 0 2px 6px rgba(44, 62, 80, 0.04)',
      lg: '0 16px 48px rgba(74, 144, 184, 0.12), 0 4px 12px rgba(44, 62, 80, 0.06)',
      glow: '0 0 32px rgba(74, 144, 184, 0.20)',
      inset: 'inset 0 1px 3px rgba(74, 144, 184, 0.06)',
    },
    motion,
    components: {
      message: {
        user: {
          background: '#4A90B8',
          text: '#FFFFFF',
          shadow: '0 2px 8px rgba(74, 144, 184, 0.22)',
        },
        ai: {
          background: '#FFFFFF',
          text: '#2C3E50',
          border: '1px solid #C8D8E4',
          shadow: '0 1px 4px rgba(74, 144, 184, 0.06)',
        },
        owner: {
          background: '#4A90B8',
          text: '#FFFFFF',
          shadow: '0 2px 8px rgba(74, 144, 184, 0.22)',
        },
        system: {
          background: 'transparent',
          text: '#7B8B9E',
        },
        radius: '22px 22px 6px 22px',
        maxWidth: '70%',
      },
      input: {
        background: '#FFFFFF',
        border: '#C8D8E4',
        borderFocus: '#4A90B8',
        text: '#2C3E50',
        placeholder: '#A0B0C0',
        radius: '22px',
      },
      button: {
        primary: {
          background: '#4A90B8',
          text: '#FFFFFF',
          hoverBackground: '#3A80A8',
          shadow: '0 2px 8px rgba(74, 144, 184, 0.28)',
        },
        secondary: {
          background: '#E0ECF2',
          text: '#2C3E50',
          hoverBackground: '#D0E0EA',
        },
        ghost: {
          background: 'transparent',
          text: '#7B8B9E',
          hoverBackground: 'rgba(123, 139, 158, 0.08)',
        },
        radius: '16px',
      },
      sidebar: {
        background: '#FFFFFF',
        border: '#C8D8E4',
        itemHover: '#F0F6FA',
        itemActive: '#E0ECF2',
        text: '#2C3E50',
        textMuted: '#7B8B9E',
      },
    },
    AmbientBackground: GhibliBackground,
  },
};

export function getTheme(id: string): ThemeDefinition {
  return themes[id] ?? themes['morning-light'];
}

export const themeIds = Object.keys(themes);
