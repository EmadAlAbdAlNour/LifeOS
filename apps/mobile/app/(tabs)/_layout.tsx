// Life OS Mobile — Bottom Tab Navigation Layout
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design, safe-insets

import React from 'react';
import { Tabs, Redirect, useRouter } from 'expo-router';
import { StyleSheet, View, ActivityIndicator, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { useAuth } from '../../src/context/auth-context';
import { Icon } from '../../src/components/ui/Icon';

export default function TabsLayout() {
  const router = useRouter();
  const { colors, home, typography, isDark } = useTheme();
  const { t, isRTL } = useTranslation();
  const { isAuthenticated, isLoading } = useAuth();
  const insets = useSafeAreaInsets();

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bg.canvas }]}>
        <ActivityIndicator size="large" color={colors.action.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  // Safe area bottom inset accounting for Android 3-button & gesture navigation bars
  const bottomInset = Math.max(insets.bottom, 12);
  const tabHeight = 56 + bottomInset;

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none', // Tab switches never animate per animate-expo frequency rules
        tabBarStyle: {
          backgroundColor: colors.bg.surface,
          borderTopColor: colors.border.subtle,
          borderTopWidth: 1,
          height: tabHeight,
          paddingBottom: bottomInset,
          paddingTop: 6,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: isDark ? 0.25 : 0.05,
          shadowRadius: 4,
        },
        tabBarActiveTintColor: colors.action.primary,
        tabBarInactiveTintColor: colors.text.secondary,
        tabBarLabelStyle: {
          // Four labels of five characters fit at 320px in 12px type, so the
          // bar gets the more legible size instead of truncating anything.
          // The line height is explicit: left to itself the label line box came
          // out at 9px for 12px type and the item clipped the glyphs, which
          // Arabic loses first because its letters need the height.
          fontSize: 12,
          lineHeight: 16,
          height: 16,
          flexShrink: 0,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarItemStyle: { paddingBottom: 4 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          tabBarLabel: t('nav.home'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="home" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: t('nav.tasks'),
          tabBarLabel: t('nav.tasks'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="tasks" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: t('nav.habits'),
          tabBarLabel: t('nav.habits'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="habits" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('nav.more'),
          tabBarLabel: t('nav.more'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="grid" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      {/* The bar follows the sidebar's order: home, then the work of the day
          (tasks, then habits), then everything else behind More. Review and
          settings are pushed from More, so they stay one tap away without
          taking a slot here. */}
    </Tabs>
    {/* Capture from anywhere: one thumb-reachable door to Smart Capture. */}
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('connected.nav.capture')}
      onPress={() => router.push('/?capture=1' as never)}
      style={{
        position: 'absolute',
        bottom: tabHeight + 14,
        ...(isRTL ? { left: 16 } : { right: 16 }),
        minWidth: 52,
        height: 52,
        borderRadius: 999,
        backgroundColor: home.accent,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        elevation: 6,
        shadowColor: home.cardShadow,
        shadowOpacity: 1,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
      }}
    >
      <Text style={{ color: home.accentText, fontSize: 18, fontWeight: '700' }}>✦</Text>
    </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
