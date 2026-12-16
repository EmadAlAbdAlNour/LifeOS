// Life OS Mobile — Root Layout
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design

import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TranslationProvider } from '../src/lib/i18n';
import { ThemeProvider, useTheme } from '../src/theme';
import { AuthProvider } from '../src/context/auth-context';

function NavigationStack() {
  const { isDark, colors } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg.canvas },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
        <Stack.Screen name="projects" options={{ headerShown: false }} />
        <Stack.Screen name="goals" options={{ headerShown: false }} />
        {/* The four tab screens hidden from the tab bar still need a stack
            entry: without one they exist only inside the tabs navigator, so a
            web build of the app cannot open them at all and every link lands
            back on home. */}
        <Stack.Screen name="(tabs)/habits" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)/finances" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)/notes" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)/settings" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <TranslationProvider>
        <ThemeProvider>
          <AuthProvider>
            <NavigationStack />
          </AuthProvider>
        </ThemeProvider>
      </TranslationProvider>
    </SafeAreaProvider>
  );
}
