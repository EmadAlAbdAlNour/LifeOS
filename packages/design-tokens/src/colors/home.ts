// Life OS — Home surface tokens
// The home screen's own surface set: a cool near-white canvas, white cards that
// lift on a soft shadow instead of a border, a white navigation column, and one
// blue that means "active" and "primary" everywhere.
//
// These are the values of the 9:24 reference: the palette it was drawn in,
// light and its dark counterpart. Both renderers read this file — the web app
// mirrors it into CSS custom properties (apps/web/src/styles/tokens.css) and the
// mobile app maps it into React Native styles. A visual change is a value here,
// never a re-layout.

export interface HomeColors {
  /** The page behind everything. */
  readonly canvas: string;
  /** A card lying on the canvas. */
  readonly card: string;
  /** The card's shadow; cards carry no border. */
  readonly cardShadow: string;
  /** The page is a wash, not a flat fill: it runs top to bottom. */
  readonly canvasTop: string;
  readonly canvasBottom: string;
  /** The faint glass edge a card carries on top of its shadow. */
  readonly cardEdge: string;
  /** A card that wants the eye (the streak): a blue gradient, no edge. */
  readonly gradientFrom: string;
  readonly gradientTo: string;
  /** The navigation column. */
  readonly sidebar: string;
  /** The hairline at the sidebar's edge. */
  readonly sidebarDivider: string;
  /** The quiet panel at the foot of the sidebar. */
  readonly trendCard: string;
  /** A field or a quiet surface inside a card. */
  readonly inset: string;

  /** The active navigation pill and its label. */
  readonly navActiveBg: string;
  readonly navActiveText: string;
  readonly navInactiveText: string;

  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  /** Dates, counts and other quiet metadata. */
  readonly textMeta: string;

  /** The one accent: active nav, primary buttons, the receipt's progress. */
  readonly accent: string;
  readonly accentText: string;
  /** A tinted accent surface (icon chips, the period chip). */
  readonly accentSoft: string;
  readonly accentSoftText: string;

  readonly success: string;
  readonly successBg: string;
  readonly danger: string;
  readonly dangerBg: string;
  readonly warning: string;
  readonly warningBg: string;

  /** The unfilled part of a ring or bar. */
  readonly ringTrack: string;
  readonly ringBlue: string;
  readonly ringTeal: string;
  readonly ringGreen: string;
  readonly ringPurple: string;
  readonly ringMint: string;
  readonly ringGoals: string;
  readonly ringHabits: string;
  readonly ringReceipt: string;
  /** The receipt's ring is the one gradient stroke: blue into cyan. */
  readonly ringReceiptFrom: string;
  readonly ringReceiptTo: string;

  readonly sparkline: string;
  readonly chartLine: string;
  readonly chartFill: string;
  readonly chartBar: string;
  readonly chartBarToday: string;
  readonly divider: string;

  /** The tinted tile an icon sits in, per hue. */
  readonly tileBlueBg: string;
  readonly tileBlueFg: string;
  readonly tileAmberBg: string;
  readonly tileAmberFg: string;
  readonly tileGreenBg: string;
  readonly tileGreenFg: string;
  readonly tilePurpleBg: string;
  readonly tilePurpleFg: string;
  readonly tileTealBg: string;
  readonly tileTealFg: string;
}

export const homeLight: HomeColors = {
  canvas: '#EEF2FC',
  canvasTop: '#E9EFFD',
  canvasBottom: '#F7F9FE',
  card: '#FFFFFF',
  cardEdge: 'rgba(37, 99, 235, 0.10)',
  cardShadow: '0 10px 30px rgba(23, 37, 84, 0.08)',
  gradientFrom: '#3B82F6',
  gradientTo: '#1D4ED8',
  sidebar: '#FFFFFF',
  sidebarDivider: '#EDF0F8',
  trendCard: '#F4F6FB',
  inset: '#F4F6FB',

  navActiveBg: '#DFE9FD',
  navActiveText: '#1D4ED8',
  navInactiveText: '#46536E',

  textPrimary: '#0E1A33',
  textSecondary: '#5A6784',
  textMuted: '#5F6C88',
  textMeta: '#4F5C74',

  accent: '#2563EB',
  accentText: '#FFFFFF',
  accentSoft: '#E8EEFE',
  accentSoftText: '#1D4ED8',

  success: '#128A5F',
  successBg: '#E6F7F0',
  danger: '#C2353A',
  dangerBg: '#FDECEC',
  warning: '#8F5D06',
  warningBg: '#FEF4E4',

  ringTrack: '#E7EBF8',
  ringBlue: '#2563EB',
  ringTeal: '#16B8CE',
  ringGreen: '#22C55E',
  ringPurple: '#8B5CF6',
  ringMint: '#2FC98F',
  ringGoals: '#8B5CF6',
  ringHabits: '#22C55E',
  ringReceipt: '#2F6BFF',
  ringReceiptFrom: '#2F6BFF',
  ringReceiptTo: '#22C3E8',

  sparkline: '#2563EB',
  chartLine: '#23B26D',
  chartFill: 'rgba(35, 178, 109, 0.16)',
  chartBar: '#DCE4F4',
  chartBarToday: '#2563EB',
  divider: '#EEF1F8',

  tileBlueBg: '#E9F0FE',
  tileBlueFg: '#2563EB',
  tileAmberBg: '#FEF3E2',
  tileAmberFg: '#E08A00',
  tileGreenBg: '#E7F7EF',
  tileGreenFg: '#1FA97A',
  tilePurpleBg: '#F1ECFE',
  tilePurpleFg: '#7C4DF0',
  tileTealBg: '#E4F6F8',
  tileTealFg: '#1B8FA3',
};

export const homeDark: HomeColors = {
  canvas: '#0A1020',
  canvasTop: '#0C1428',
  canvasBottom: '#080E1C',
  card: '#121B2E',
  cardEdge: 'rgba(120, 160, 255, 0.12)',
  cardShadow: '0 12px 32px rgba(2, 6, 16, 0.55)',
  gradientFrom: '#2563EB',
  gradientTo: '#1E40AF',
  sidebar: '#0D1626',
  sidebarDivider: '#1B2740',
  trendCard: '#18233A',
  inset: '#18233A',

  navActiveBg: '#1C2B4E',
  navActiveText: '#9EC0FF',
  navInactiveText: '#A9B7D0',

  textPrimary: '#F2F6FE',
  textSecondary: '#A9B7D0',
  textMuted: '#93A2BE',
  textMeta: '#93A2BE',

  accent: '#2B6BE0',
  accentText: '#FFFFFF',
  accentSoft: '#17264A',
  accentSoftText: '#8FB4FF',

  success: '#3DDC97',
  successBg: '#12291F',
  danger: '#FF8085',
  dangerBg: '#3A1A1E',
  warning: '#FBBF24',
  warningBg: '#3A2A10',

  ringTrack: '#22304C',
  ringBlue: '#4C8DFF',
  ringTeal: '#35B9D0',
  ringGreen: '#3DDC97',
  ringPurple: '#A98BFF',
  ringMint: '#55D6A8',
  ringGoals: '#A98BFF',
  ringHabits: '#3DDC97',
  ringReceipt: '#4C8DFF',
  ringReceiptFrom: '#4C8DFF',
  ringReceiptTo: '#35C9E0',

  sparkline: '#4C8DFF',
  chartLine: '#3DDC97',
  chartFill: 'rgba(61, 220, 151, 0.18)',
  chartBar: '#22304C',
  chartBarToday: '#4C8DFF',
  divider: '#1E2A42',

  tileBlueBg: '#16274C',
  tileBlueFg: '#7FB0FF',
  tileAmberBg: '#3A2A10',
  tileAmberFg: '#FBBF24',
  tileGreenBg: '#12291F',
  tileGreenFg: '#3DDC97',
  tilePurpleBg: '#241A45',
  tilePurpleFg: '#B49BFF',
  tileTealBg: '#0F2F36',
  tileTealFg: '#35B9D0',
};
