// Life OS Mobile — Accessible Empty State Primitive
// Standards: NFR-A11Y-002, apple-design

import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';
import { Button } from './Button';
import { Icon, IconName } from './Icon';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  iconName?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  icon,
  iconName = 'tasks',
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const { colors, radii, spacing, isDark } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bg.surface,
          borderColor: colors.border.subtle,
          borderRadius: radii.xl,
          padding: spacing[5],
        },
        style,
      ]}
      accessibilityRole="text"
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
            borderColor: isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.2)',
          },
        ]}
      >
        {icon ? (
          typeof icon === 'string' ? (
            <Text style={styles.fallbackIcon}>{icon}</Text>
          ) : (
            icon
          )
        ) : (
          <Icon name={iconName} size={26} color={colors.action.primary} />
        )}
      </View>
      <Text style={[styles.title, { color: colors.text.primary, marginTop: spacing[3] }]}>
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            styles.description,
            { color: colors.text.secondary, marginTop: spacing[1], marginBottom: spacing[3] },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button variant="secondary" size="sm" onPress={onAction} style={{ marginTop: spacing[1] }}>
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
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackIcon: {
    fontSize: 24,
    textAlign: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 280,
  },
});
