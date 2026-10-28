// Life OS — Typography Tokens
// High typographical clarity, optical sizing, and authentic Arabic/English font stacks.

export const fontFamilies = {
  // English / Latin primary stack (Apple San Francisco / Segoe UI / Roboto)
  sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  // Arabic primary stack (San Francisco Arabic / Segoe UI Arabic / Tahoma)
  arabic: 'system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif',
  // Monospace stack for exact financial decimals and code
  mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
} as const;

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export type FontWeight = keyof typeof fontWeights;

export interface TypographyToken {
  readonly fontSize: number; // in pixels / points (for React Native)
  readonly fontSizeRem: string; // in rem (for Web)
  readonly lineHeight: number; // in pixels / points
  readonly lineHeightUnitless: number; // ratio (for Web/RN)
  readonly letterSpacing: number; // in pixels / points (tracking)
}

export const typography = {
  xs: {
    fontSize: 12,
    fontSizeRem: '0.75rem',
    lineHeight: 16,
    lineHeightUnitless: 1.333,
    letterSpacing: 0,
  },
  sm: {
    fontSize: 14,
    fontSizeRem: '0.875rem',
    lineHeight: 20,
    lineHeightUnitless: 1.428,
    letterSpacing: -0.05,
  },
  base: {
    fontSize: 16,
    fontSizeRem: '1rem',
    lineHeight: 24,
    lineHeightUnitless: 1.5,
    letterSpacing: -0.1,
  },
  lg: {
    fontSize: 18,
    fontSizeRem: '1.125rem',
    lineHeight: 28,
    lineHeightUnitless: 1.555,
    letterSpacing: -0.15,
  },
  xl: {
    fontSize: 20,
    fontSizeRem: '1.25rem',
    lineHeight: 28,
    lineHeightUnitless: 1.4,
    letterSpacing: -0.2,
  },
  '2xl': {
    fontSize: 24,
    fontSizeRem: '1.5rem',
    lineHeight: 32,
    lineHeightUnitless: 1.333,
    letterSpacing: -0.3,
  },
  '3xl': {
    fontSize: 30,
    fontSizeRem: '1.875rem',
    lineHeight: 36,
    lineHeightUnitless: 1.2,
    letterSpacing: -0.4,
  },
  '4xl': {
    fontSize: 36,
    fontSizeRem: '2.25rem',
    lineHeight: 44,
    lineHeightUnitless: 1.222,
    letterSpacing: -0.5,
  },
} as const;

export type TypographyScale = typeof typography;
export type TypographySize = keyof TypographyScale;
