// Life OS — Spacing Scale
// Direction-neutral spacing scale. No left/right directional naming.

export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  12: 48,
  14: 56,
  16: 64,
  20: 80,
  24: 96,
} as const;

export type SpacingScale = typeof spacing;
export type SpacingKey = keyof SpacingScale;

// String pixel representations for CSS / Web styling
export const spacingPx: Record<SpacingKey, string> = {
  0: '0px',
  0.5: '2px',
  1: '4px',
  1.5: '6px',
  2: '8px',
  2.5: '10px',
  3: '12px',
  3.5: '14px',
  4: '16px',
  5: '20px',
  6: '24px',
  7: '28px',
  8: '32px',
  9: '36px',
  10: '40px',
  12: '48px',
  14: '56px',
  16: '64px',
  20: '80px',
  24: '96px',
};

// Semantic layout spacing tokens (direction-neutral)
export const layoutSpacing = {
  touchTargetMin: 44, // Minimum 44x44 pt/px touch target (NFR-A11Y-005)
  touchTargetMinPx: '44px',
  containerPaddingInline: spacing[4], // 16px
  cardPadding: spacing[4], // 16px
  cardGap: spacing[3], // 12px
  sectionGap: spacing[6], // 24px
  screenGutter: spacing[4], // 16px
  headerHeight: 56,
  headerHeightPx: '56px',
  bottomTabBarHeight: 64,
  bottomTabBarHeightPx: '64px',
} as const;

export type LayoutSpacing = typeof layoutSpacing;
