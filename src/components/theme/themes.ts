import type { ThemeDefinition, ThemeMotion } from '@/types';
import {
  MorningLightBackground,
  MidnightBackground,
  InkWashBackground,
} from './AmbientBackgrounds';

// Shared motion defaults.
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
  'morning-light': {
    id: 'morning-light',
    name: 'Morning Light',
    nameZh: '晨光',
    description: '温暖、明亮、亲切',
    preview: {
      gradient: 'linear-gradient(135deg, #FDF8F3 0%, #F5E6D0 50%, #EDD4B8 100%)',
      accentDot: '#D4813A',
    },
    tokens: {
      background: '#FDF8F3',
      backgroundSecondary: '#F5E6D0',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfaceOverlay: 'rgba(255, 255, 255, 0.92)',
      primary: '#D4813A',
      primaryMuted: 'rgba(212, 129, 58, 0.10)',
      primaryGlow: 'rgba(212, 129, 58, 0.22)',
      text: '#2D241C',
      textMuted: '#8C7B66',
      textInverse: '#FFFDF9',
      border: '#E6D8C8',
      borderSubtle: '#F0E5D8',
      danger: '#C94440',
      success: '#4E9A52',
    },
    fonts: {
      heading: "'Inter', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif",
      body: "'Inter', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif",
      mono: "'Geist Mono', 'SF Mono', 'Noto Sans SC', monospace",
    },
    radii: { sm: '8px', md: '14px', lg: '20px', xl: '28px', full: '9999px' },
    shadows: {
      sm: '0 1px 3px rgba(45, 36, 28, 0.06), 0 1px 2px rgba(45, 36, 28, 0.04)',
      md: '0 4px 20px rgba(45, 36, 28, 0.08), 0 2px 6px rgba(45, 36, 28, 0.04)',
      lg: '0 16px 48px rgba(45, 36, 28, 0.12), 0 4px 12px rgba(45, 36, 28, 0.06)',
      glow: '0 0 32px rgba(212, 129, 58, 0.20)',
      inset: 'inset 0 1px 3px rgba(45, 36, 28, 0.06)',
    },
    motion,
    components: {
      message: {
        user: {
          background: 'linear-gradient(135deg, #D4813A 0%, #C06E2A 100%)',
          text: '#FFFDF9',
          shadow: '0 4px 16px rgba(212, 129, 58, 0.28), 0 1px 3px rgba(212, 129, 58, 0.15)',
        },
        ai: {
          background: '#FFFFFF',
          text: '#2D241C',
          border: '1px solid #E6D8C8',
          shadow: '0 2px 8px rgba(45, 36, 28, 0.06)',
        },
        owner: {
          background: 'linear-gradient(135deg, #D4813A 0%, #C06E2A 100%)',
          text: '#FFFDF9',
          shadow: '0 4px 16px rgba(212, 129, 58, 0.28), 0 1px 3px rgba(212, 129, 58, 0.15)',
        },
        system: {
          background: 'transparent',
          text: '#8C7B66',
        },
        radius: '20px 20px 6px 20px',
        maxWidth: '72%',
      },
      input: {
        background: '#FFFFFF',
        border: '#E6D8C8',
        borderFocus: '#D4813A',
        text: '#2D241C',
        placeholder: '#B8A898',
        radius: '16px',
      },
      button: {
        primary: {
          background: 'linear-gradient(135deg, #D4813A 0%, #C06E2A 100%)',
          text: '#FFFDF9',
          hoverBackground: 'linear-gradient(135deg, #C06E2A 0%, #A85D22 100%)',
          shadow: '0 2px 8px rgba(212, 129, 58, 0.30)',
        },
        secondary: {
          background: '#F5E6D0',
          text: '#2D241C',
          hoverBackground: '#EDD4B8',
        },
        ghost: {
          background: 'transparent',
          text: '#8C7B66',
          hoverBackground: 'rgba(140, 123, 102, 0.08)',
        },
        radius: '12px',
      },
      sidebar: {
        background: '#FFFFFF',
        border: '#E6D8C8',
        itemHover: '#FBF3EB',
        itemActive: '#F5E6D0',
        text: '#2D241C',
        textMuted: '#8C7B66',
      },
    },
    AmbientBackground: MorningLightBackground,
  },

  midnight: {
    id: 'midnight',
    name: 'Midnight',
    nameZh: '深夜',
    description: '安静、深邃、思考感',
    preview: {
      gradient: 'linear-gradient(135deg, #0B1120 0%, #162032 50%, #1E2D44 100%)',
      accentDot: '#6B9BD2',
    },
    tokens: {
      background: '#0B1120',
      backgroundSecondary: '#111A2E',
      surface: '#15202E',
      surfaceElevated: '#1A2840',
      surfaceOverlay: 'rgba(21, 32, 46, 0.94)',
      primary: '#6B9BD2',
      primaryMuted: 'rgba(107, 155, 210, 0.12)',
      primaryGlow: 'rgba(107, 155, 210, 0.28)',
      text: '#D0DAE6',
      textMuted: '#5C7088',
      textInverse: '#0B1120',
      border: '#1E3050',
      borderSubtle: '#15202E',
      danger: '#E85454',
      success: '#4DB86A',
    },
    fonts: {
      heading: "'Geist', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif",
      body: "'Geist', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif",
      mono: "'Geist Mono', 'SF Mono', 'Noto Sans SC', monospace",
    },
    radii: { sm: '6px', md: '10px', lg: '14px', xl: '18px', full: '9999px' },
    shadows: {
      sm: '0 1px 3px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.25)',
      md: '0 4px 20px rgba(0, 0, 0, 0.40), 0 2px 6px rgba(0, 0, 0, 0.30)',
      lg: '0 16px 48px rgba(0, 0, 0, 0.50), 0 4px 12px rgba(0, 0, 0, 0.35)',
      glow: '0 0 32px rgba(107, 155, 210, 0.20)',
      inset: 'inset 0 1px 3px rgba(0, 0, 0, 0.35)',
    },
    motion,
    components: {
      message: {
        user: {
          background: 'linear-gradient(135deg, #6B9BD2 0%, #5588C0 100%)',
          text: '#0B1120',
          shadow: '0 4px 20px rgba(107, 155, 210, 0.25), 0 1px 3px rgba(107, 155, 210, 0.12)',
        },
        ai: {
          background: '#1A2840',
          text: '#D0DAE6',
          border: '1px solid #2A3D58',
          shadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
        },
        owner: {
          background: 'linear-gradient(135deg, #6B9BD2 0%, #5588C0 100%)',
          text: '#0B1120',
          shadow: '0 4px 20px rgba(107, 155, 210, 0.25), 0 1px 3px rgba(107, 155, 210, 0.12)',
        },
        system: {
          background: 'transparent',
          text: '#5C7088',
        },
        radius: '14px 14px 4px 14px',
        maxWidth: '72%',
      },
      input: {
        background: '#111A2E',
        border: '#1E3050',
        borderFocus: '#6B9BD2',
        text: '#D0DAE6',
        placeholder: '#3E5570',
        radius: '12px',
      },
      button: {
        primary: {
          background: 'linear-gradient(135deg, #6B9BD2 0%, #5588C0 100%)',
          text: '#0B1120',
          hoverBackground: 'linear-gradient(135deg, #7CAAD8 0%, #6B9BD2 100%)',
          shadow: '0 2px 10px rgba(107, 155, 210, 0.30)',
        },
        secondary: {
          background: '#15202E',
          text: '#D0DAE6',
          border: '1px solid #1E3050',
          hoverBackground: '#1A2840',
        },
        ghost: {
          background: 'transparent',
          text: '#5C7088',
          hoverBackground: 'rgba(92, 112, 136, 0.12)',
        },
        radius: '10px',
      },
      sidebar: {
        background: '#111A2E',
        border: '#1E3050',
        itemHover: '#162032',
        itemActive: '#1A2840',
        text: '#D0DAE6',
        textMuted: '#5C7088',
      },
    },
    AmbientBackground: MidnightBackground,
  },

  'ink-wash': {
    id: 'ink-wash',
    name: 'Ink Wash',
    nameZh: '水墨',
    description: '东方意境、留白、文化感',
    preview: {
      gradient: 'linear-gradient(135deg, #F7F4EE 0%, #EDE5D8 50%, #E0D5C4 100%)',
      accentDot: '#A03232',
    },
    tokens: {
      background: '#F7F4EE',
      backgroundSecondary: '#EDE5D8',
      surface: '#FCFAF6',
      surfaceElevated: '#FFFFFF',
      surfaceOverlay: 'rgba(252, 250, 246, 0.94)',
      primary: '#A03232',
      primaryMuted: 'rgba(160, 50, 50, 0.08)',
      primaryGlow: 'rgba(160, 50, 50, 0.16)',
      text: '#241E14',
      textMuted: '#706454',
      textInverse: '#FCFAF6',
      border: '#D4CAB8',
      borderSubtle: '#E2D9CC',
      danger: '#A03232',
      success: '#3D6E48',
    },
    fonts: {
      heading: "'LXGW WenKai', 'Noto Serif SC', 'Songti SC', 'PingFang SC', serif",
      body: "'LXGW WenKai', 'Noto Serif SC', 'Songti SC', 'PingFang SC', serif",
      mono: "'LXGW WenKai Mono', 'Noto Sans SC', monospace",
    },
    radii: { sm: '4px', md: '6px', lg: '10px', xl: '14px', full: '9999px' },
    shadows: {
      sm: '0 1px 3px rgba(36, 30, 20, 0.06), 0 1px 2px rgba(36, 30, 20, 0.04)',
      md: '0 4px 20px rgba(36, 30, 20, 0.08), 0 2px 6px rgba(36, 30, 20, 0.04)',
      lg: '0 16px 48px rgba(36, 30, 20, 0.10), 0 4px 12px rgba(36, 30, 20, 0.06)',
      glow: '0 0 32px rgba(160, 50, 50, 0.12)',
      inset: 'inset 0 1px 3px rgba(36, 30, 20, 0.06)',
    },
    motion,
    components: {
      message: {
        user: {
          background: 'linear-gradient(135deg, #A03232 0%, #8A2828 100%)',
          text: '#FCFAF6',
          shadow: '0 4px 16px rgba(160, 50, 50, 0.20), 0 1px 3px rgba(160, 50, 50, 0.10)',
        },
        ai: {
          background: '#FCFAF6',
          text: '#241E14',
          border: '1px solid #D4CAB8',
          shadow: '0 2px 8px rgba(36, 30, 20, 0.05)',
        },
        owner: {
          background: 'linear-gradient(135deg, #A03232 0%, #8A2828 100%)',
          text: '#FCFAF6',
          shadow: '0 4px 16px rgba(160, 50, 50, 0.20), 0 1px 3px rgba(160, 50, 50, 0.10)',
        },
        system: {
          background: 'transparent',
          text: '#706454',
        },
        radius: '6px',
        maxWidth: '72%',
      },
      input: {
        background: '#FCFAF6',
        border: '#D4CAB8',
        borderFocus: '#A03232',
        text: '#241E14',
        placeholder: '#A09480',
        radius: '6px',
      },
      button: {
        primary: {
          background: 'linear-gradient(135deg, #A03232 0%, #8A2828 100%)',
          text: '#FCFAF6',
          hoverBackground: 'linear-gradient(135deg, #8A2828 0%, #741E1E 100%)',
          shadow: '0 2px 8px rgba(160, 50, 50, 0.28)',
        },
        secondary: {
          background: '#EDE5D8',
          text: '#241E14',
          hoverBackground: '#E0D5C4',
        },
        ghost: {
          background: 'transparent',
          text: '#706454',
          hoverBackground: 'rgba(112, 100, 84, 0.06)',
        },
        radius: '6px',
      },
      sidebar: {
        background: '#FCFAF6',
        border: '#D4CAB8',
        itemHover: '#F7F4EE',
        itemActive: '#EDE5D8',
        text: '#241E14',
        textMuted: '#706454',
      },
    },
    AmbientBackground: InkWashBackground,
  },
};

export function getTheme(id: string): ThemeDefinition {
  return themes[id] ?? themes['morning-light'];
}

export const themeIds = Object.keys(themes);
