// Life OS — Dark Theme Object

import { darkSemanticColors } from '../colors/semantic';
import { spacing, spacingPx, layoutSpacing } from '../spacing';
import { typography, fontFamilies, fontWeights } from '../typography';
import { radii, radiiPx } from '../radius';
import { shadowsWeb, shadowsNative } from '../shadows';
import {
  motionDurations,
  motionEasings,
  motionBezierCoordinates,
  pressFeedback,
} from '../motion';
import type { Theme } from './types';

export const darkTheme: Theme = {
  mode: 'DARK',
  colors: darkSemanticColors,
  spacing,
  spacingPx,
  layout: layoutSpacing,
  typography,
  fontFamilies,
  fontWeights,
  radii,
  radiiPx,
  shadowsWeb,
  shadowsNative,
  motion: {
    durations: motionDurations,
    easings: motionEasings,
    bezier: motionBezierCoordinates,
    press: pressFeedback,
  },
};
