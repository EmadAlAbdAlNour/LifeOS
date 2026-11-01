// Life OS Mobile — Bottom Tab Navigation Layout
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design

import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import { Text, StyleSheet, View, ActivityIndicator } from 'react-native';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { useAuth } from '../../src/context/auth-context';

export default function TabsLayout() {
  const { colors, typography, isDark } = useTheme();
  const { t } = useTranslation();
  const { isAuthenticated, isLoading } = useAuth();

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
