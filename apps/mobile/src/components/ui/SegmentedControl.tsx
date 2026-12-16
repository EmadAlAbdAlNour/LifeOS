// Life OS Mobile — Accessible Segmented Control
// Standards: NFR-A11Y-005, FR-I18N-004

import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
  testID,
}: SegmentedControlProps<T>) {
  const { colors, radii, spacing } = useTheme();
  const { rowDirection } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[
        styles.container,
        {
          backgroundColor: colors.bg.surfaceRaised,
          borderRadius: radii.md,
        },
        style,
      ]}
      contentContainerStyle={{ flexDirection: rowDirection, padding: 3 }}
      accessibilityRole="tablist"
      testID={testID}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              {
                backgroundColor: isSelected ? colors.bg.surface : 'transparent',
                borderRadius: radii.sm,
                paddingVertical: spacing[2],
                paddingHorizontal: spacing[3],
              },
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={option.label}
          >
            <Text
              style={[
                styles.label,
                {
                  color: isSelected ? colors.text.primary : colors.text.secondary,
                  fontWeight: isSelected ? '600' : '400',
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    minHeight: 44, // WCAG AA minimum touch target
  },
  segment: {
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
  },
  label: {
    fontSize: 14,
    textAlign: 'center',
  },
});
