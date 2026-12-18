// Life OS Mobile — Shared screen header
// Standards: FR-NAV, NFR-A11Y-002, apple-design
//
// Every screen that is pushed over the tabs gets the same bar: a back control
// that returns to where the user came from, the screen's name when it wants one
// in the bar, and room for one action on the trailing side. Before this, projects
// and goals drew their own bar and the four screens behind More drew none at all,
// so half the app had a way back and half of it relied on the system gesture.

import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { Button } from './Button';

interface ScreenHeaderProps {
  /** Shown in the bar. Leave it out when the screen draws its own title below. */
  readonly title?: string;
  /** Trailing control, such as the Add button on projects and goals. */
  readonly action?: ReactNode;
  /** Overrides the plain pop, so a screen can write before it leaves. */
  readonly onBack?: () => void;
}

export function ScreenHeader({ title, action, onBack }: ScreenHeaderProps) {
  const router = useRouter();
  const { colors, spacing, typography } = useTheme();
  const { t, rowDirection, textAlign } = useTranslation();

  return (
    <View
      style={[
        styles.bar,
        {
          flexDirection: rowDirection,
          borderBottomColor: colors.border.subtle,
          backgroundColor: colors.bg.canvas,
          paddingHorizontal: spacing[4],
        },
      ]}
    >
      <Button
        variant="ghost"
        size="sm"
        onPress={onBack ?? (() => router.back())}
        accessibilityLabel={t('common.back')}
      >
        {t('common.back')}
      </Button>
      {title ? (
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: colors.text.primary,
            fontSize: typography.base.fontSize,
            fontWeight: '600',
            textAlign,
          }}
        >
          {title}
        </Text>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {action ?? null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
