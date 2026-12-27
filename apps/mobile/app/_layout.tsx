// Life OS Mobile — Root Layout
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design

import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, Redirect, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TranslationProvider } from '../src/lib/i18n';
import { ThemeProvider, useTheme } from '../src/theme';
import { AuthProvider, useAuth } from '../src/context/auth-context';
import { CrashBoundary, CrashGuard, installCrashGuard } from '../src/lib/crash-guard';
import { notificationService } from '../src/services/notifications';
import { AppLock } from '../src/components/AppLock';

// Installed before anything renders: a fatal JS error on the way up would
// otherwise terminate the app with nothing on screen.
installCrashGuard();

// Screens anyone may open. Everything else needs a session: the guard used to
// live in the tab layout only, which left every route pushed from More
// (habits, finances, notes, projects, goals, settings) reachable by URL with no
// session at all.
const PUBLIC_ROUTES = ['/login', '/register'];

function SessionGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const pathname = usePathname();

  if (isLoading) {
    return <View style={{ flex: 1 }} />;
  }

  const isPublic = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
  if (!isAuthenticated && !isPublic) {
    return <Redirect href="/(auth)/login" />;
  }

  return <>{children}</>;
}

function NavigationStack() {
  const { isDark, colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {/* Android draws the app under the status bar, and no screen here draws a
          navigator header, so the top inset is taken once here instead of in
          every screen. Without it the first line of each screen sat under the
          clock. Bottom insets stay with the tab bar, which already accounts for
          the navigation bar. */}
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.bg.canvas, alignItems: 'center' }}>
        {/* On a tablet or a desktop browser the phone layout used to stretch
            edge to edge: buttons 700px wide and a tab bar pinned to the bottom
            of a 1440px window. The content column keeps its phone width. */}
        <View style={{ flex: 1, width: '100%', maxWidth: 560 }}>
        <SessionGate>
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
          {/* Pushed from More. Root-stack routes, so back returns to More.
              Goals, projects, finances, notes and settings moved into the tab
              group so they keep the bar; habits stays here. */}
          {/* A note opens on its own page, pushed over the list it came from. */}
          <Stack.Screen name="note/[id]" options={{ headerShown: false }} />
          {/* Connected detail pages, pushed over whichever list opened them. */}
          <Stack.Screen name="task/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="project/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="goal/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="habit/[id]" options={{ headerShown: false }} />
          {/* The account, pushed over whatever is on screen. */}
          <Stack.Screen name="profile" options={{ headerShown: false }} />
          {/* One field over tasks, notes and projects. */}
          <Stack.Screen name="search" options={{ headerShown: false }} />
        </Stack>
        </SessionGate>
        {/* The lock covers the app, not the session: whatever page the user left
            is still underneath it when they unlock. */}
        <AppLock />
        </View>
      </View>
    </>
  );
}

export default function RootLayout() {
  // Reminders are scheduled by the OS, and a new install or an app update can
  // arrive with none on the device. One pass at launch puts them back; it does
  // nothing while the switch is off.
  useEffect(() => {
    void notificationService.rescheduleAll();
  }, []);

  return (
    <CrashGuard>
      <CrashBoundary>
        <SafeAreaProvider>
          <TranslationProvider>
            <ThemeProvider>
              <AuthProvider>
                <NavigationStack />
              </AuthProvider>
            </ThemeProvider>
          </TranslationProvider>
        </SafeAreaProvider>
      </CrashBoundary>
    </CrashGuard>
  );
}
