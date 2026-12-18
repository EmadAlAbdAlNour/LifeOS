// Life OS Mobile — the note editor's formatting bar
// Standards: FR-NOTE-001..006, NFR-A11Y-002, apple-design
//
// Six controls, one row, sitting directly above the keyboard while the body is
// being written. Each one writes markdown: the same text the web client stores
// and renders. Nothing here changes what a note is, only how it is typed.

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { Icon, type IconName } from '../ui/Icon';
import type { InlineFormat, LineFormat } from '../../lib/markdown-format';

export type NoteFormatAction = InlineFormat | LineFormat;

interface ToolbarControl {
  readonly key: NoteFormatAction;
  readonly icon: IconName;
  readonly labelKey: string;
}

const CONTROLS: readonly ToolbarControl[] = [
  { key: 'bold', icon: 'bold', labelKey: 'notes.formatBold' },
  { key: 'italic', icon: 'italic', labelKey: 'notes.formatItalic' },
  { key: 'heading', icon: 'heading', labelKey: 'notes.formatHeading' },
  { key: 'bullet', icon: 'bulletList', labelKey: 'notes.formatBullet' },
  { key: 'numbered', icon: 'numberedList', labelKey: 'notes.formatNumbered' },
  { key: 'checklist', icon: 'checklist', labelKey: 'notes.formatChecklist' },
];

export interface FormatToolbarProps {
  readonly onFormat: (action: NoteFormatAction) => void;
  /** Bottom padding, so the bar clears the navigation bar when the keyboard is away. */
  readonly bottomInset?: number;
}

export function FormatToolbar({ onFormat, bottomInset = 0 }: FormatToolbarProps) {
  const { colors, spacing, radii } = useTheme();
  const { t, rowDirection } = useTranslation();

  return (
    <View
      style={[
        styles.bar,
        {
          flexDirection: rowDirection,
          backgroundColor: colors.bg.surface,
          borderTopColor: colors.border.subtle,
          paddingHorizontal: spacing[2],
          paddingBottom: spacing[1] + bottomInset,
          paddingTop: spacing[1],
        },
      ]}
    >
      {CONTROLS.map((control) => (
        <Pressable
          key={control.key}
          onPress={() => onFormat(control.key)}
          accessibilityRole="button"
          accessibilityLabel={t(control.labelKey)}
          hitSlop={4}
          style={({ pressed }) => [
            styles.control,
            {
              borderRadius: radii.md,
              backgroundColor: pressed ? colors.bg.surfaceRaised : 'transparent',
            },
          ]}
        >
          <Icon name={control.icon} size={20} color={colors.text.secondary} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  control: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
