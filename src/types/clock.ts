export type SyncMode = 'minute' | 'hour' | 'day' | 'custom';

export type MaterialThemeId =
  | 'victorian-brass'
  | 'parlor-ivory'
  | 'edwardian-silver'
  | 'emerald-bronze';

export type VesselStyle = 'framed' | 'floating';

export type GlassQuality = 'clear' | 'frosted' | 'antique';

export type GrainSize = 'fine' | 'medium' | 'coarse';

export type SandColorId =
  | 'desert-gold'
  | 'volcanic-black'
  | 'crushed-pearl'
  | 'rose-garnet'
  | 'celadon-jade';

export interface SandMineral {
  id: SandColorId;
  name: string;
  sandPrimary: string;
  sandSecondary: string;
  sandHighlight: string;
  sandFleck: string;
}

export const SAND_MINERALS: Record<SandColorId, SandMineral> = {
  'desert-gold': {
    id: 'desert-gold',
    name: 'Desert Gold',
    sandPrimary: '#DFB36B',
    sandSecondary: '#9D6E2E',
    sandHighlight: '#FCE4B5',
    sandFleck: '#6A471B',
  },
  'volcanic-black': {
    id: 'volcanic-black',
    name: 'Volcanic Black',
    sandPrimary: '#3D3937',
    sandSecondary: '#1C1A19',
    sandHighlight: '#8D8680',
    sandFleck: '#0A0909',
  },
  'crushed-pearl': {
    id: 'crushed-pearl',
    name: 'Crushed Pearl',
    sandPrimary: '#E3DFD7',
    sandSecondary: '#A49D92',
    sandHighlight: '#FFFFFF',
    sandFleck: '#6D675E',
  },
  'rose-garnet': {
    id: 'rose-garnet',
    name: 'Rose Garnet',
    sandPrimary: '#BF6367',
    sandSecondary: '#7B3438',
    sandHighlight: '#EEB0B3',
    sandFleck: '#491A1D',
  },
  'celadon-jade': {
    id: 'celadon-jade',
    name: 'Celadon Jade',
    sandPrimary: '#94C9AC',
    sandSecondary: '#52856A',
    sandHighlight: '#D4F2E2',
    sandFleck: '#2A4E3C',
  },
};

export interface MaterialTheme {
  id: MaterialThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  canvasBg: string;
  oledBg: string;
  surfaceBg: string;
  borderSubtle: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentContrast: string;
  sandPrimary: string;
  sandSecondary: string;
  sandHighlight: string;
  sandFleck: string;
  glassStroke: string;
  glassFillTop: string;
  glassFillBottom: string;
  frameColor: string;
  frameHighlight: string;
  frameDark: string;
  woodLight: string;
  woodDark: string;
}

export const MATERIAL_THEMES: Record<MaterialThemeId, MaterialTheme> = {
  'victorian-brass': {
    id: 'victorian-brass',
    name: 'Brass & Mahogany',
    subtitle: 'Burnished Victorian brass with rosewood plinths',
    isDark: true,
    canvasBg: '#0B0807',
    oledBg: '#000000',
    surfaceBg: '#15100E',
    borderSubtle: 'rgba(229, 190, 122, 0.14)',
    textPrimary: '#F5EFE4',
    textMuted: '#A19584',
    accent: '#D8A956',
    accentContrast: '#0B0807',
    sandPrimary: '#DFB36B',
    sandSecondary: '#9D6E2E',
    sandHighlight: '#FCE4B5',
    sandFleck: '#6A471B',
    glassStroke: 'rgba(245, 232, 208, 0.30)',
    glassFillTop: 'rgba(255, 245, 224, 0.05)',
    glassFillBottom: 'rgba(255, 245, 224, 0.015)',
    frameColor: '#B8893D',
    frameHighlight: '#F1D08A',
    frameDark: '#6E4C1B',
    woodLight: '#5C2F1E',
    woodDark: '#26110A',
  },
  'parlor-ivory': {
    id: 'parlor-ivory',
    name: 'Ivory & Walnut',
    subtitle: 'Warm parlor parchment with dark walnut & bronze',
    isDark: false,
    canvasBg: '#F3EFE6',
    oledBg: '#F3EFE6',
    surfaceBg: '#E7E0D3',
    borderSubtle: 'rgba(43, 27, 17, 0.12)',
    textPrimary: '#231811',
    textMuted: '#6D5E52',
    accent: '#8C5828',
    accentContrast: '#FAF7F0',
    sandPrimary: '#6E4E37',
    sandSecondary: '#412B1B',
    sandHighlight: '#A78265',
    sandFleck: '#26170D',
    glassStroke: 'rgba(43, 27, 17, 0.25)',
    glassFillTop: 'rgba(255, 255, 255, 0.55)',
    glassFillBottom: 'rgba(43, 27, 17, 0.035)',
    frameColor: '#99723B',
    frameHighlight: '#D4AE6E',
    frameDark: '#5A3F1A',
    woodLight: '#563926',
    woodDark: '#2A1A10',
  },
  'edwardian-silver': {
    id: 'edwardian-silver',
    name: 'Sterling & Ebony',
    subtitle: 'Turned sterling balusters with ebonized ash',
    isDark: true,
    canvasBg: '#080B12',
    oledBg: '#000000',
    surfaceBg: '#101521',
    borderSubtle: 'rgba(210, 220, 235, 0.12)',
    textPrimary: '#EDF2F7',
    textMuted: '#8B96AA',
    accent: '#B6C7E0',
    accentContrast: '#080B12',
    sandPrimary: '#D2DCEB',
    sandSecondary: '#8191AA',
    sandHighlight: '#FFFFFF',
    sandFleck: '#4C5A70',
    glassStroke: 'rgba(220, 232, 248, 0.28)',
    glassFillTop: 'rgba(200, 220, 250, 0.05)',
    glassFillBottom: 'rgba(200, 220, 250, 0.015)',
    frameColor: '#8B99AE',
    frameHighlight: '#DCE4F0',
    frameDark: '#475263',
    woodLight: '#282E3A',
    woodDark: '#12151C',
  },
  'emerald-bronze': {
    id: 'emerald-bronze',
    name: 'Malachite & Bronze',
    subtitle: 'Oil-rubbed bronze with pale celadon silica',
    isDark: true,
    canvasBg: '#060E0A',
    oledBg: '#000000',
    surfaceBg: '#0D1A14',
    borderSubtle: 'rgba(159, 208, 180, 0.12)',
    textPrimary: '#ECF4EF',
    textMuted: '#85A091',
    accent: '#98CEAE',
    accentContrast: '#060E0A',
    sandPrimary: '#9FD0B4',
    sandSecondary: '#588B6E',
    sandHighlight: '#D9F4E4',
    sandFleck: '#305741',
    glassStroke: 'rgba(217, 244, 228, 0.26)',
    glassFillTop: 'rgba(159, 208, 180, 0.045)',
    glassFillBottom: 'rgba(159, 208, 180, 0.015)',
    frameColor: '#917047',
    frameHighlight: '#CEAA78',
    frameDark: '#543E24',
    woodLight: '#36271C',
    woodDark: '#17100B',
  },
};

export interface ClockSettings {
  syncMode: SyncMode;
  customDurationSec: number;
  themeId: MaterialThemeId;
  vesselStyle: VesselStyle;
  glassQuality: GlassQuality;
  grainSize: GrainSize;
  sandColorId: SandColorId;
  use24Hour: boolean;
  oledBlack: boolean;
  autoFlip: boolean;
  soundEnabled: boolean;
  tiltEnabled: boolean;
  showSecondsDigital: boolean;
}

export function resolveThemeWithSand(
  theme: MaterialTheme,
  sandColorId?: SandColorId
): MaterialTheme {
  if (!sandColorId || !(sandColorId in SAND_MINERALS)) {
    return theme;
  }
  const mineral = SAND_MINERALS[sandColorId];
  return {
    ...theme,
    sandPrimary: mineral.sandPrimary,
    sandSecondary: mineral.sandSecondary,
    sandHighlight: mineral.sandHighlight,
    sandFleck: mineral.sandFleck,
  };
}
