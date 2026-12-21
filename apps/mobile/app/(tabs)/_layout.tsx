// Life OS Mobile — Bottom Tab Navigation Layout
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design, safe-insets

import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { useAuth } from '../../src/context/auth-context';
import { Icon } from '../../src/components/ui/Icon';

export default function TabsLayout() {
  const { colors, typography, isDark } = useTheme();
  const { t } = useTranslation();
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
            <Icon name="settings" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      {/* Review lives behind More, but it is still a screen of this navigator:
          without this entry the route resolved to the first tab, which is why
          the door in More landed back on Home. */}
      <Tabs.Screen
        name="review"
        options={{ title: t('nav.weeklyReview'), tabBarItemStyle: { display: 'none' } }}
      />
      {/* The five screens behind More are screens of this navigator too. As
          root-stack routes they had no bar at all and no back control, so a
          reader who opened one could only leave with the system gesture.
          Here they keep their routes and their bar, without taking a slot. */}
      <Tabs.Screen
        name="goals"
        options={{ title: t('nav.goals'), tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="projects"
        options={{ title: t('nav.projects'), tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="finances"
        options={{ title: t('nav.finances'), tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="notes"
        options={{ title: t('nav.notes'), tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: t('nav.settings'), tabBarItemStyle: { display: 'none' } }}
      />
      {/* The bar follows the sidebar's order: home, then the work of the day
          (tasks, then habits), then everything else behind More. Review and
          settings are pushed from More, so they stay one tap away without
          taking a slot here. */}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
