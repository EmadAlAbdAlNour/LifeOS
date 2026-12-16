// Life OS Mobile — "More" tab
// Standards: FR-NAV, NFR-A11Y-002, apple-design
//
// Four primary tabs, and everything else behind this screen. Habits, finances,
// notes, settings, projects and goals all live here so the bottom bar never has
// to squeeze seven labels onto a phone.

import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { Icon, type IconName } from '../../src/components/ui/Icon';

interface MoreItem {
  readonly key: string;
  readonly labelKey: string;
  readonly icon: IconName;
  readonly href: string;
}

const ITEMS: readonly MoreItem[] = [
  { key: 'habits', labelKey: 'nav.habits', icon: 'habits', href: '/(tabs)/habits' },
  { key: 'finances', labelKey: 'nav.finances', icon: 'finances', href: '/(tabs)/finances' },
  { key: 'notes', labelKey: 'nav.notes', icon: 'notes', href: '/(tabs)/notes' },
  { key: 'projects', labelKey: 'nav.projects', icon: 'projects', href: '/projects' },
  { key: 'goals', labelKey: 'nav.goals', icon: 'target', href: '/goals' },
  { key: 'settings', labelKey: 'nav.settings', icon: 'settings', href: '/(tabs)/settings' },
];

export default function MoreScreen() {
  const router = useRouter();
  const { colors, spacing, radii, typography } = useTheme();
  const { t, rowDirection, textAlign } = useTranslation();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg.canvas }}
      contentContainerStyle={{ padding: spacing[4], paddingBottom: 32 }}
    >
      <Text
        style={{
          color: colors.text.primary,
          fontSize: typography.xl.fontSize,
          fontWeight: '700',
          textAlign,
        }}
      >
        {t('more.title')}
      </Text>
      <Text
        style={{
          color: colors.text.secondary,
          fontSize: typography.sm.fontSize,
          marginTop: 4,
          marginBottom: spacing[4],
          textAlign,
        }}
      >
        {t('more.subtitle')}
      </Text>

      {ITEMS.map((item) => (
        <Pressable
          key={item.key}
          onPress={() => router.push(item.href as never)}
          accessibilityRole="button"
          accessibilityLabel={t(item.labelKey)}
          style={({ pressed }) => [
            styles.row,
            {
              flexDirection: rowDirection,
              backgroundColor: colors.bg.surface,
              borderColor: colors.border.subtle,
              borderRadius: radii.lg,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <Icon name={item.icon} size={20} color={colors.action.primary} />
          <Text style={{ flex: 1, color: colors.text.primary, fontSize: typography.base.fontSize, textAlign }}>
            {t(item.labelKey)}
          </Text>
          <Icon name="chevronRight" size={18} color={colors.text.muted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
});
