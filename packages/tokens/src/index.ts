export type ColorScheme = 'light' | 'dark';
export type Density = 'comfortable' | 'compact';

export interface ColorTokens {
  bg: string;
  surface: string;
  surfaceAlt: string;
  textPrimary: string;
  textSecondary: string;
  textMeta: string;
  accent: string;
  accentText: string;
  /** Brand colour for text and icons on normal surfaces, where the fill would be
   *  unreadable. Same hue, darkened in light mode. */
  accentInk: string;
  border: string;
  controlBorder: string;
  overlay: string;
  star: string;
  starEmpty: string;
  danger: string;
  success: string;
}

const light: ColorTokens = {
  bg: '#FBFAF8',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EFEA',
  textPrimary: '#1F1B16',
  textSecondary: '#5E574E',
  textMeta: '#736B61',
  accent: '#F5C518',
  accentText: '#3D2F00',
  accentInk: '#8A6A00',
  border: '#ECE7E0',
  controlBorder: '#A58E6D',
  overlay: 'rgba(0,0,0,0.45)',
  star: '#E8A33D',
  starEmpty: '#D9D3CA',
  danger: '#B14F39',
  success: '#26824B',
};

const dark: ColorTokens = {
  bg: '#141210',
  surface: '#1E1B18',
  surfaceAlt: '#282420',
  textPrimary: '#F5F1EB',
  textSecondary: '#B8B0A6',
  textMeta: '#928A80',
  accent: '#F5C518',
  accentText: '#3D2F00',
  accentInk: '#F5C518',
  border: '#332E29',
  controlBorder: '#70655A',
  overlay: 'rgba(0,0,0,0.6)',
  star: '#F0B44E',
  starEmpty: '#4A443D',
  danger: '#E0765C',
  success: '#5FD08A',
};

export const colorTokens: Record<ColorScheme, ColorTokens> = { light, dark };

export interface StatusColor {
  bg: string;
  fg: string;
}

export type StatusKey = 'plan_to_watch' | 'watching' | 'completed' | 'dropped';

export const statusColors: Record<ColorScheme, Record<StatusKey, StatusColor>> = {
  light: {
    plan_to_watch: { bg: '#E2EAF4', fg: '#3D6491' },
    watching: { bg: '#DDF0E6', fg: '#2D774E' },
    completed: { bg: '#F1E7DA', fg: '#81633A' },
    dropped: { bg: '#ECE9E5', fg: '#6B645C' },
  },
  dark: {
    plan_to_watch: { bg: '#24303F', fg: '#93B7DC' },
    watching: { bg: '#1F3A2C', fg: '#7FD1A0' },
    completed: { bg: '#3A3122', fg: '#D6B888' },
    dropped: { bg: '#2E2A26', fg: '#B3AAA0' },
  },
};

export interface Spacing {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  rowGap: number;
  cardPadding: number;
  screenPadding: number;
  posterRadius: number;
  radius: number;
}

const comfortable: Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
  rowGap: 16,
  cardPadding: 16,
  screenPadding: 20,
  posterRadius: 12,
  radius: 16,
};

const compact: Spacing = {
  xs: 2,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 18,
  rowGap: 8,
  cardPadding: 10,
  screenPadding: 14,
  posterRadius: 8,
  radius: 12,
};

export const spacingByDensity: Record<Density, Spacing> = { comfortable, compact };

export const typography = {
  screenTitle: { fontSize: 26, fontWeight: '700' as const, letterSpacing: -0.4 },
  sectionTitle: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.3 },
  body: { fontSize: 16, fontWeight: '500' as const },
  bodyStrong: { fontSize: 16, fontWeight: '700' as const },
  meta: { fontSize: 13, fontWeight: '500' as const },
};

export interface WebColorTokens {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  primaryEdge: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  border: string;
  input: string;
  ring: string;
  link: string;
  aubergine: string;
  aubergineDeep: string;
  raspberry: string;
  fadeOut: string;
  fadeMid: string;
  fadeIn: string;
  star: string;
  starEmpty: string;
  success: string;
  overlay: string;
}

const aubergine = '#2B1433';
const aubergineDeep = '#1A0B20';
const cream = '#FBFAF8';
const yellow = '#F5C518';
const amber = '#FEA121';
const pink = '#F9318D';
const raspberry = '#E0457B';

const webLight: WebColorTokens = {
  background: cream,
  foreground: aubergine,
  card: '#FFFFFF',
  cardForeground: aubergine,
  popover: '#FFFFFF',
  popoverForeground: aubergine,
  primary: yellow,
  primaryForeground: aubergine,
  primaryEdge: aubergine,
  secondary: '#F2EBF3',
  secondaryForeground: aubergine,
  muted: '#F2EBF3',
  mutedForeground: '#5E4A66',
  accent: '#F2EBF3',
  accentForeground: aubergine,
  destructive: '#A81F52',
  border: '#E2DEE0',
  input: '#857089',
  ring: aubergine,
  link: aubergine,
  aubergine,
  aubergineDeep,
  raspberry,
  fadeOut: '#C86A00',
  fadeMid: '#EE6420',
  fadeIn: pink,
  star: raspberry,
  starEmpty: '#857089',
  success: '#26824B',
  overlay: 'rgba(43,20,51,0.5)',
};

const webDark: WebColorTokens = {
  background: aubergine,
  foreground: cream,
  card: aubergineDeep,
  cardForeground: cream,
  popover: aubergineDeep,
  popoverForeground: cream,
  primary: yellow,
  primaryForeground: aubergine,
  primaryEdge: yellow,
  secondary: '#3A1F45',
  secondaryForeground: cream,
  muted: '#3A1F45',
  mutedForeground: '#CDBDD3',
  accent: '#3A1F45',
  accentForeground: cream,
  destructive: '#FFB0CC',
  border: '#48344F',
  input: '#9A7FA5',
  ring: yellow,
  link: yellow,
  aubergine,
  aubergineDeep,
  raspberry,
  fadeOut: yellow,
  fadeMid: amber,
  fadeIn: pink,
  star: raspberry,
  starEmpty: '#9A7FA5',
  success: '#5FD08A',
  overlay: 'rgba(0,0,0,0.6)',
};

export const webColorTokens: Record<ColorScheme, WebColorTokens> = {
  light: webLight,
  dark: webDark,
};

export interface WebStatusColor {
  bg: string;
  fg: string;
  edge: string;
}

export const webStatusColors: Record<ColorScheme, Record<StatusKey, WebStatusColor>> = {
  light: {
    plan_to_watch: { bg: yellow, fg: aubergine, edge: aubergine },
    watching: { bg: amber, fg: aubergine, edge: aubergine },
    completed: { bg: pink, fg: aubergine, edge: aubergine },
    dropped: { bg: aubergine, fg: cream, edge: aubergine },
  },
  dark: {
    plan_to_watch: { bg: yellow, fg: aubergine, edge: yellow },
    watching: { bg: amber, fg: aubergine, edge: amber },
    completed: { bg: pink, fg: aubergine, edge: pink },
    dropped: { bg: '#4A2A57', fg: cream, edge: '#9A7FA5' },
  },
};
