// Life OS Mobile — Accessible Empty State Primitive
// Standards: NFR-A11Y-002, apple-design

import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  icon = '📋',
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bg.surface,
          borderColor: colors.border.subtle,
          borderRadius: radii.lg,
          padding: spacing[6],
        },
        style,
      ]}
      accessibilityRole="text"
    >
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.title, { color: colors.text.primary, marginTop: spacing[2] }]}>
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            styles.description,
            { color: colors.text.secondary, marginTop: spacing[1], marginBottom: spacing[4] },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button variant="secondary" size="sm" onPress={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  icon: {
    fontSize: 32,
    textAlign: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
  },
});
