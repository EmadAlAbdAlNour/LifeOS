// Life OS — Motion and Animation Tokens
// Guided by Emil Kowalski design engineering principles and Apple fluid interface standards.
// Strict sub-300ms motion budget. Never animate 100+/day high-frequency actions.

export const motionDurations = {
  // High-frequency actions (command palette, keyboard navigation, tab switching): 0ms
  instant: 0,
  instantMs: '0ms',
  // Micro-interactions (press, scale down, toggle feedback): 150ms
  fast: 150,
  fastMs: '150ms',
  // Standard transitions (drawers, sheets, alerts, modals): 250ms (within sub-300ms budget)
  normal: 250,
  normalMs: '250ms',
  // Deliberate / state-morph transitions: 300ms
  slow: 300,
  slowMs: '300ms',
} as const;

export type MotionDurationKey = keyof typeof motionDurations;

export const motionEasings = {
  // Apple-inspired snappy settle: starts fast, lands smoothly
  easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
  // Symmetrical motion (continuous movement or morphing on screen)
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  // Pure linear (spinners, progress sweeps)
  linear: 'linear',
} as const;

export type MotionEasingKey = keyof typeof motionEasings;

// Bezier coordinate arrays for Reanimated, Web Animations API, or native bridges
export const motionBezierCoordinates = {
  easeOut: [0.16, 1, 0.3, 1] as const,
  easeInOut: [0.65, 0, 0.35, 1] as const,
};

// Press feedback scale transform (buttons feel responsive on pointerdown)
export const pressFeedback = {
  scale: 0.97,
  activeTransform: 'scale(0.97)',
} as const;
