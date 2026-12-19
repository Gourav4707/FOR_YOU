export type ThemeId = 'crimson' | 'blush' | 'midnight' | 'amethyst';
export type QualityMode = 'auto' | 'smooth' | 'high';

export interface SceneThemeConfig {
  mix: number;
  tint: [number, number, number];
  skyTint: [number, number, number];
  moonTint: [number, number, number];
  bg: string;
  fog: string;
  floor: string;
  halo: string;
}

export interface ParticleThemeConfig {
  intensity: number;
  label: string;
  petalCount: number;
  sparkleCount: number;
  speed: number;
  glowAlpha: number;
  petalColors: [string, string, string];
  sparkleColors: [string, string];
}

export interface MoodTheme {
  id: ThemeId;
  name: string;
  swatch: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  accentBg: string;
  surface: string;
  textPrimary: string;
  textMuted: string;
  scene: SceneThemeConfig;
  particles: ParticleThemeConfig;
}

export const MOOD_THEMES: MoodTheme[] = [
  {
    id: 'crimson',
    name: 'Crimson Velvet',
    swatch: 'linear-gradient(135deg, #c81e3c 0%, #5c0b22 65%, #19040b 100%)',
    accent: '#ffaacd',
    accentSoft: '#e6b3c7',
    accentBorder: 'rgba(255, 170, 205, 0.28)',
    accentBg: 'rgba(200, 35, 74, 0.34)',
    surface: 'rgba(12, 3, 8, 0.86)',
    textPrimary: '#fff0f5',
    textMuted: '#dfb0c4',
    scene: {
      mix: 0,
      tint: [1, 1, 1],
      skyTint: [1, 1, 1],
      moonTint: [0, 0, 0],
      bg: '#0a0206',
      fog: '#1c0509',
      floor: '#c8203c',
      halo: '#8a1030',
    },
    particles: {
      intensity: 1.0,
      label: 'Soft velvet drift',
      petalCount: 16,
      sparkleCount: 28,
      speed: 0.9,
      glowAlpha: 0.72,
      petalColors: ['#d92b54', '#9e1538', '#ff8cb0'],
      sparkleColors: ['#ffd6e6', '#ffb1c9'],
    },
  },
  {
    id: 'blush',
    name: 'Blush Ivory',
    swatch: 'linear-gradient(135deg, #f5d3df 0%, #c66e8f 62%, #2e111d 100%)',
    accent: '#f7d4e0',
    accentSoft: '#e4bccb',
    accentBorder: 'rgba(247, 212, 224, 0.30)',
    accentBg: 'rgba(184, 90, 121, 0.38)',
    surface: 'rgba(20, 8, 14, 0.86)',
    textPrimary: '#fff6f9',
    textMuted: '#e3becb',
    scene: {
      mix: 0.92,
      tint: [1.35, 1.12, 1.14],
      skyTint: [1.45, 0.95, 1.05],
      moonTint: [0.95, 0.72, 0.76],
      bg: '#180910',
      fog: '#2c1320',
      floor: '#d984a2',
      halo: '#c97191',
    },
    particles: {
      intensity: 1.25,
      label: 'Lush champagne shower',
      petalCount: 24,
      sparkleCount: 38,
      speed: 1.05,
      glowAlpha: 0.84,
      petalColors: ['#f8d8e3', '#e098b2', '#fff4f7'],
      sparkleColors: ['#fff6f0', '#f7cbd9'],
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Gold',
    swatch: 'linear-gradient(135deg, #f0c975 0%, #8e611c 58%, #070b18 100%)',
    accent: '#f4d38d',
    accentSoft: '#d8be86',
    accentBorder: 'rgba(244, 211, 141, 0.28)',
    accentBg: 'rgba(181, 127, 36, 0.34)',
    surface: 'rgba(6, 9, 20, 0.88)',
    textPrimary: '#fff8ea',
    textMuted: '#d8c49b',
    scene: {
      mix: 0.95,
      tint: [1.38, 1.05, 0.56],
      skyTint: [0.45, 0.62, 1.38],
      moonTint: [1.0, 0.78, 0.36],
      bg: '#04060f',
      fog: '#0a1026',
      floor: '#d69d37',
      halo: '#c08727',
    },
    particles: {
      intensity: 1.5,
      label: 'Radiant gilded cascade',
      petalCount: 28,
      sparkleCount: 54,
      speed: 1.18,
      glowAlpha: 0.95,
      petalColors: ['#f2c86b', '#b87f24', '#ffe7b3'],
      sparkleColors: ['#fff3cf', '#f0be59'],
    },
  },
  {
    id: 'amethyst',
    name: 'Moonlit Amethyst',
    swatch: 'linear-gradient(135deg, #c9a6ff 0%, #6f3db8 58%, #0b0518 100%)',
    accent: '#dac4fc',
    accentSoft: '#c2ace8',
    accentBorder: 'rgba(218, 196, 252, 0.28)',
    accentBg: 'rgba(125, 75, 196, 0.36)',
    surface: 'rgba(9, 5, 20, 0.88)',
    textPrimary: '#f7f2ff',
    textMuted: '#cab8e6',
    scene: {
      mix: 0.95,
      tint: [0.98, 0.82, 1.42],
      skyTint: [0.76, 0.55, 1.42],
      moonTint: [0.72, 0.62, 1.0],
      bg: '#080414',
      fog: '#170c2f',
      floor: '#a068f0',
      halo: '#8853d6',
    },
    particles: {
      intensity: 1.38,
      label: 'Luminous twilight flurry',
      petalCount: 26,
      sparkleCount: 46,
      speed: 1.1,
      glowAlpha: 0.9,
      petalColors: ['#c8a6ff', '#814ec7', '#eadcff'],
      sparkleColors: ['#f4ecff', '#bca2ff'],
    },
  },
];

export const QUALITY_MODES: {id: QualityMode; label: string; detail: string}[] = [
  {id: 'auto', label: 'Auto', detail: 'Balanced for your screen'},
  {id: 'smooth', label: 'Smooth', detail: 'Lighter GPU & battery'},
  {id: 'high', label: 'High', detail: 'Crispest reflections'},
];

export function getThemeById(id: string | null | undefined): MoodTheme {
  return MOOD_THEMES.find((t) => t.id === id) ?? MOOD_THEMES[0];
}
