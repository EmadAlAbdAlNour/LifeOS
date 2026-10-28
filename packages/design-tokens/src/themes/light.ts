// Life OS — Light Theme Object

import { lightSemanticColors } from '../colors/semantic';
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

export const lightTheme: Theme = {
  mode: 'LIGHT',
  colors: lightSemanticColors,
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
