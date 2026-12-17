// Life OS Mobile — Accessible Segmented Control
// Standards: NFR-A11Y-005, FR-I18N-004

import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { useRtlScrollStart } from './useRtlScrollStart';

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
  const { rowDirection, isRTL } = useTranslation();
  const { ref: scrollRef, onContentSizeChange } = useRtlScrollStart(isRTL);

  return (
    <ScrollView
      ref={scrollRef}
      onContentSizeChange={onContentSizeChange}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[
        styles.container,
        {
          // Inset rather than raised: the selected segment is a surface pill, and
          // raised and surface are the same white in the light theme, so a pill
          // on a raised track had no edge at all. Inset is darker than surface in
          // both themes, which is what makes the selected segment read as raised.
          backgroundColor: colors.bg.surfaceInset,
          borderRadius: radii.md,
        },
        style,
      ]}
      contentContainerStyle={{
        flexDirection: rowDirection,
        alignItems: 'center',
        // Fill the track when the segments fit, so a row of short labels never
        // scrolls at all: a scrolled row starts at an offset that is not the
        // reading start, which cut the first chip in Arabic. A row that really
        // is too wide still scrolls.
        flexGrow: 1,
        padding: 3,
      }}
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
            // Both spellings: accessibilityState is the React Native one, and
            // aria-selected is what a web build actually puts in the DOM - with
            // only the first, every segment rendered without a selected state,
            // so a screen reader could not say which filter was active.
            accessibilityState={{ selected: isSelected }}
            aria-selected={isSelected}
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
    // A fixed height, not a minimum: inside a column that hands out free space
    // the horizontal ScrollView stretched to fill it, which turned this control
    // into a tall empty panel with its labels floating mid-height. 44 is the
    // WCAG AA touch target, and the segment inside it is 38 with the 3px track
    // padding above and below.
    height: 44,
    flexGrow: 0,
    flexShrink: 0,
  },
  segment: {
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // The track around it is already a 44px target; a taller segment would
    // overflow the 3px padding that gives the control its inset.
    minHeight: 38,
  },
  label: {
    fontSize: 14,
    textAlign: 'center',
  },
});
