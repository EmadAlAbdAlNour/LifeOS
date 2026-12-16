// Life OS — Border Radius Tokens
// Refined corner smoothing (Apple squircle-adjacent)

export const radii = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 24,
  full: 9999,
} as const;

export type RadiusKey = keyof typeof radii;

export const radiiPx: Record<RadiusKey, string> = {
  none: '0px',
  xs: '4px',
  sm: '6px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  '2xl': '24px',
  full: '9999px',
};
