// Life OS Mobile — Accessible Progress Bar Primitive
// Standards: FR-PROJ-005, FR-GOAL-003, FR-FIN-006

import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';

export interface ProgressBarProps {
  progress: number; // 0 to 100
  color?: string;
  isBudget?: boolean; // When true, highlights 80% (warning) and >= 100% (critical error)
  style?: StyleProp<ViewStyle>;
  height?: number;
}

export function ProgressBar({ progress, color, isBudget = false, style, height = 8 }: ProgressBarProps) {
  const { colors, radii } = useTheme();

  const clamped = Math.min(100, Math.max(0, progress));

  let fillColor = color || colors.action.primary;
  if (isBudget) {
    if (progress >= 100) {
      fillColor = colors.feedback.error;
    } else if (progress >= 80) {
      fillColor = colors.feedback.warning;
    } else {
      fillColor = colors.feedback.success;
    }
  }

  return (
    <View
      style={[
        styles.track,
        {
          height,
          backgroundColor: colors.bg.surfaceRaised,
          borderRadius: radii.full,
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${clamped}%`,
            backgroundColor: fillColor,
            borderRadius: radii.full,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
