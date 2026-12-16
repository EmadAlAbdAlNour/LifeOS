// Life OS — Theme Types

import type { SemanticColors } from '../colors/semantic';
import type { SpacingScale, SpacingKey, LayoutSpacing } from '../spacing';
import type { TypographyScale, fontFamilies, fontWeights } from '../typography';
import type { radii, RadiusKey } from '../radius';
import type { shadowsWeb, shadowsNative } from '../shadows';
import type {
  motionDurations,
  motionEasings,
  motionBezierCoordinates,
  pressFeedback,
} from '../motion';

export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM';

export interface Theme {
  readonly mode: 'LIGHT' | 'DARK';
  readonly colors: SemanticColors;
  readonly spacing: SpacingScale;
  readonly spacingPx: Record<SpacingKey, string>;
  readonly layout: LayoutSpacing;
  readonly typography: TypographyScale;
  readonly fontFamilies: typeof fontFamilies;
  readonly fontWeights: typeof fontWeights;
  readonly radii: typeof radii;
  readonly radiiPx: Record<RadiusKey, string>;
  readonly shadowsWeb: typeof shadowsWeb;
  readonly shadowsNative: typeof shadowsNative;
  readonly motion: {
    readonly durations: typeof motionDurations;
    readonly easings: typeof motionEasings;
    readonly bezier: typeof motionBezierCoordinates;
    readonly press: typeof pressFeedback;
  };
}
