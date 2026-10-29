// Life OS Mobile — Bottom Tab Navigation Layout
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design

import React from 'react';
import { Tabs } from 'expo-router';
import { Text, StyleSheet } from 'react-native';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';

export default function TabsLayout() {
  const { colors, typography, isDark } = useTheme();
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none', // Tab switches never animate per animate-expo frequency rules
        tabBarStyle: {
          backgroundColor: colors.bg.surface,
          borderTopColor: colors.border.subtle,
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.action.primary,
        tabBarInactiveTintColor: colors.text.secondary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '500',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          tabBarLabel: t('nav.home'),
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>🏠</Text>,
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: t('nav.tasks'),
          tabBarLabel: t('nav.tasks'),
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>✅</Text>,
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: t('nav.habits'),
          tabBarLabel: t('nav.habits'),
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>🌱</Text>,
        }}
      />
      <Tabs.Screen
        name="finances"
        options={{
          title: t('nav.finances'),
          tabBarLabel: t('nav.finances'),
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>💰</Text>,
        }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: t('nav.notes'),
          tabBarLabel: t('nav.notes'),
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>📝</Text>,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('nav.settings'),
          tabBarLabel: t('nav.settings'),
          tabBarIcon: ({ color }) => <Text style={[styles.tabIcon, { color }]}>⚙️</Text>,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon: {
    fontSize: 20,
  },
});
