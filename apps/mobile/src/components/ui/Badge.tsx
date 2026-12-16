// Life OS Mobile — Accessible Badge Primitive
// Standards: FR-TASK-002, FR-TASK-003, FR-HOME-003

import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'urgent';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Badge({ label, variant = 'default', style, testID }: BadgeProps) {
  const { colors, radii, spacing, isDark } = useTheme();

  let backgroundColor = colors.bg.surfaceRaised;
  let textColor = colors.text.secondary;

  switch (variant) {
    case 'success':
      backgroundColor = isDark ? 'rgba(34, 197, 94, 0.15)' : 'rgba(34, 197, 94, 0.12)';
      textColor = colors.feedback.success;
      break;
    case 'warning':
      backgroundColor = isDark ? 'rgba(234, 179, 8, 0.15)' : 'rgba(234, 179, 8, 0.12)';
      textColor = colors.feedback.warning;
      break;
    case 'error':
    case 'urgent':
      backgroundColor = isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)';
      textColor = colors.feedback.error;
      break;
    case 'info':
      backgroundColor = isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(59, 130, 246, 0.12)';
      textColor = colors.feedback.info;
      break;
  }

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor,
          borderRadius: radii.full,
          paddingVertical: spacing[1],
          paddingHorizontal: spacing[2],
        },
        style,
      ]}
      testID={testID}
      accessibilityRole="text"
    >
      <Text style={[styles.text, { color: textColor }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
