// Life OS Mobile — Accessible Card Primitive
// Standards: FR-THEME-005, apple-design (Direct Manipulation, Restraint)

import React from 'react';
import { View, Pressable, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';

export interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

export function Card({ children, onPress, style, accessibilityLabel, testID }: CardProps) {
  const { colors, radii, spacing, shadows } = useTheme();

  const containerStyle: ViewStyle = {
    backgroundColor: colors.bg.surface,
    borderColor: colors.border.subtle,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing[4],
    marginBottom: spacing[3],
    ...shadows.sm,
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          containerStyle,
          {
            opacity: pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[containerStyle, style]} accessibilityLabel={accessibilityLabel} testID={testID}>
      {children}
    </View>
  );
}
