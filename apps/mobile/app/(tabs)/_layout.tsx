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
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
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
        name="review"
        options={{
          title: t('nav.review'),
          tabBarLabel: t('nav.review'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="target" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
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
        name="finances"
        options={{
          title: t('nav.finances'),
          tabBarLabel: t('nav.finances'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="finances" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: t('nav.notes'),
          tabBarLabel: t('nav.notes'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="notes" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('nav.settings'),
          tabBarLabel: t('nav.settings'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name="settings" size={22} color={color} strokeWidth={focused ? 2.25 : 1.75} />
          ),
        }}
      />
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
