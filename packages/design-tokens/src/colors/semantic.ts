// Life OS — Semantic Color Tokens
// Defined for Light and Dark modes, strictly satisfying WCAG 2.1 Level AA contrast.

import { palette } from './palette';

export interface SemanticColors {
  readonly bg: {
    readonly canvas: string;
    readonly surface: string;
    readonly surfaceElevated: string;
    readonly surfaceInset: string;
    readonly overlay: string;
  };
  readonly text: {
    readonly primary: string;
    readonly secondary: string;
    readonly tertiary: string;
    readonly muted: string;
    readonly inverse: string;
  };
  readonly border: {
    readonly subtle: string;
    readonly default: string;
    readonly strong: string;
    readonly focus: string;
  };
  readonly action: {
    readonly primaryBg: string;
    readonly primaryHover: string;
    readonly primaryActive: string;
    readonly primaryText: string;
    readonly secondaryBg: string;
    readonly secondaryHover: string;
    readonly secondaryActive: string;
    readonly secondaryText: string;
    readonly secondaryBorder: string;
  };
  readonly status: {
    readonly success: {
      readonly text: string;
      readonly bgSubtle: string;
      readonly border: string;
      readonly solid: string;
    };
    readonly warning: {
      readonly text: string;
      readonly bgSubtle: string;
      readonly border: string;
      readonly solid: string;
    };
    readonly danger: {
      readonly text: string;
      readonly bgSubtle: string;
      readonly border: string;
      readonly solid: string;
    };
    readonly info: {
      readonly text: string;
      readonly bgSubtle: string;
      readonly border: string;
      readonly solid: string;
    };
  };
  readonly interactive: {
    readonly hover: string;
    readonly active: string;
    readonly disabled: string;
    readonly disabledText: string;
  };
  /**
   * Direction A ("the day as a receipt"): a paper slip on a dark ground.
   * Their own group because the receipt is a physical object with its own ink,
   * rules and stamp, not a surface of the app chrome.
   */
  readonly receipt: {
    /** The ground the receipt lies on. */
    readonly ground: string;
    readonly groundText: string;
    readonly groundMuted: string;
    /** The paper itself and its bottom edge. */
    readonly paper: string;
    readonly paperEdge: string;
    /** Ink on the paper. */
    readonly ink: string;
    readonly inkMuted: string;
    /** The heavy rule above and below the line items. */
    readonly rule: string;
    /** The dashed rule between line items. */
    readonly ruleDashed: string;
    /** Amber highlight: the closed count and the primary stamp action. */
    readonly accent: string;
    readonly accentText: string;
    /** The red closing stamp. */
    readonly stamp: string;
    readonly stampInk: string;
    /** Tally colours read on the dark ground. */
    readonly done: string;
    readonly late: string;
    /** The same two, dark enough to read on paper. */
    readonly doneInk: string;
    readonly lateInk: string;
    /** Row highlight for a project that stopped moving. */
    readonly stalledBg: string;
  };
}

const lightCore = {
  bg: {
    canvas: palette.slate[50], // #F8F9FA
    surface: palette.pure.white, // #FFFFFF
    surfaceElevated: palette.pure.white, // #FFFFFF with shadow
    surfaceInset: palette.slate[100], // #F1F3F5
    overlay: 'rgba(15, 23, 42, 0.45)', // 45% black overlay
  },
  text: {
    primary: palette.slate[900], // #111827 (~16.6:1 against white)
    secondary: palette.slate[600], // #4B5563 (~7.1:1 against white)
    tertiary: palette.slate[500], // #5E6C84 (~5.2:1 against white, >4.5:1 WCAG AA)
    muted: palette.slate[500], // #5E6C84
    inverse: palette.pure.white, // #FFFFFF
  },
  border: {
    subtle: palette.slate[200], // #E5E7EB
    default: palette.slate[300], // #D1D5DB
    strong: palette.slate[400], // #9CA3AF
    focus: palette.sky[600], // #0284C7
  },
  action: {
    // The reference's one blue, not the old near-black pill: screens that have
    // not been rebuilt still draw their primary action from here, and a black
    // button beside the new blue ones is what made the app read as two designs.
    primaryBg: '#2563EB',
    primaryHover: '#1D4ED8',
    primaryActive: '#1E40AF',
    primaryText: palette.pure.white, // #FFFFFF (5.17:1 against #2563EB)
    secondaryBg: palette.pure.white, // #FFFFFF
    secondaryHover: palette.slate[100], // #F1F3F5
    secondaryActive: palette.slate[200], // #E5E7EB
    secondaryText: palette.slate[900], // #111827
    secondaryBorder: palette.slate[300], // #D1D5DB
  },
  status: {
    success: {
      text: palette.green[700], // #15803D (4.88:1 against white)
      bgSubtle: palette.green[100], // #DCFCE7
      border: palette.green[300], // #86EFAC
      solid: palette.green[600], // #16A34A
    },
    warning: {
      text: palette.amber[700], // #B45309 (4.60:1 against white)
      bgSubtle: palette.amber[100], // #FEF3C7
      border: palette.amber[300], // #FCD34D
      solid: palette.amber[500], // #F59E0B
    },
    danger: {
      text: palette.red[700], // #B91C1C (6.73:1 against white)
      bgSubtle: palette.red[100], // #FEE2E2
      border: palette.red[300], // #FCA5A5
      solid: palette.red[600], // #DC2626
    },
    info: {
      text: palette.sky[700], // #0369A1 (5.90:1 against white)
      bgSubtle: palette.sky[100], // #E0F2FE
      border: palette.sky[300], // #7DD3FC
      solid: palette.sky[600], // #0284C7
    },
  },
  interactive: {
    hover: 'rgba(17, 24, 39, 0.04)',
    active: 'rgba(17, 24, 39, 0.08)',
    disabled: palette.slate[200], // #E5E7EB
    disabledText: palette.slate[400], // #9CA3AF
  },
} as const;

const darkCore = {
  bg: {
    canvas: palette.slate[950], // #0B0F17
    surface: '#161E2E', // Subtle slate elevation
    surfaceElevated: palette.slate[800], // #1E293B
    surfaceInset: '#0F1420',
    overlay: 'rgba(0, 0, 0, 0.70)',
  },
  text: {
    primary: '#F9FAFB', // (~18.3:1 against #0B0F17)
    secondary: '#94A3B8', // (~7.5:1 against #0B0F17)
    tertiary: '#8295AE', // (~6.3:1 against #0B0F17, >4.5:1 against elevated card)
    muted: '#8295AE',
    inverse: palette.slate[950],
  },
  border: {
    subtle: '#27354A',
    default: '#3B4A62',
    strong: '#5A6B85',
    focus: palette.sky[400], // #38BDF8
  },
  action: {
    // The same blue, one step lighter for a dark ground; white reads at 4.9:1.
    primaryBg: '#2B6BE0',
    primaryHover: '#2563EB',
    primaryActive: '#1D4ED8',
    primaryText: palette.pure.white,
    secondaryBg: '#161E2E',
    secondaryHover: palette.slate[800],
    secondaryActive: '#27354A',
    secondaryText: '#F9FAFB',
    secondaryBorder: '#3B4A62',
  },
  status: {
    success: {
      text: palette.green[400], // #4ADE80 (11.6:1 against #0B0F17)
      bgSubtle: palette.green[950], // #052E16
      border: palette.green[800], // #166534
      solid: palette.green[500], // #22C55E
    },
    warning: {
      text: palette.amber[400], // #FBBF24 (11.4:1 against #0B0F17)
      bgSubtle: palette.amber[950], // #451A03
      border: palette.amber[800], // #92400E
      solid: palette.amber[500], // #F59E0B
    },
    danger: {
      text: palette.red[400], // #F87171 (6.89:1 against #0B0F17)
      bgSubtle: palette.red[950], // #450A0A
      border: palette.red[800], // #991B1B
      solid: palette.red[500], // #EF4444
    },
    info: {
      text: palette.sky[400], // #38BDF8 (9.8:1 against #0B0F17)
      bgSubtle: palette.sky[950], // #082F49
      border: palette.sky[800], // #075985
      solid: palette.sky[500], // #0EA5E9
    },
  },
  interactive: {
    hover: 'rgba(249, 250, 251, 0.06)',
    active: 'rgba(249, 250, 251, 0.12)',
    disabled: '#27354A',
    disabledText: '#5A6B85',
  },
} as const;

/**
 * The receipt and review surfaces are painted from the existing palette only.
 * Nothing here is a new colour: each name points at a token that already
 * existed, so the receipt inherits his palette and both themes for free.
 *
 *   ground      -> bg.canvas             the page behind the slip
 *   paper       -> bg.surface            the slip itself, a raised card
 *   ink         -> text.primary          type on the slip
 *   inkMuted    -> text.secondary        meta, struck-through lines, durations
 *   rule        -> border.strong         the heavy rules above and below the lines
 *   ruleDashed  -> border.subtle         the dashed rules between lines
 *   accent      -> action.primaryBg      the closed count and the stamp action
 *   stamp       -> status.danger.text    the closing stamp
 *   done / late -> status.success.text / status.danger.text
 *   stalledBg   -> status.danger.bgSubtle
 */
export function receiptColorsFrom(core: Omit<SemanticColors, 'receipt'>): SemanticColors['receipt'] {
  return {
    ground: core.bg.canvas,
    groundText: core.text.primary,
    groundMuted: core.text.secondary,
    paper: core.bg.surface,
    paperEdge: core.border.subtle,
    ink: core.text.primary,
    inkMuted: core.text.secondary,
    rule: core.border.strong,
    ruleDashed: core.border.subtle,
    accent: core.action.primaryBg,
    accentText: core.action.primaryText,
    stamp: core.status.danger.text,
    stampInk: core.bg.surface,
    done: core.status.success.text,
    late: core.status.danger.text,
    doneInk: core.status.success.text,
    lateInk: core.status.danger.text,
    stalledBg: core.status.danger.bgSubtle,
  };
}

export const lightSemanticColors: SemanticColors = {
  ...lightCore,
  receipt: receiptColorsFrom(lightCore),
};

export const darkSemanticColors: SemanticColors = {
  ...darkCore,
  receipt: receiptColorsFrom(darkCore),
};
