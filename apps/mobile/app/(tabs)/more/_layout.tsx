// Life OS Mobile — the More stack
// Standards: FR-NAV, NFR-A11Y-002
//
// These six screens are pushed from More, so they are a stack, not tabs. As
// hidden tabs they had nothing to go back to: no back control appeared, and the
// Android back button fell out of the tab group and landed on Home, which is
// what he reported. A stack gives each one a way back, one step at a time, and
// keeps the tab bar because the whole stack lives inside the More tab.

import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '../../../src/theme';

export default function MoreLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg.canvas },
        animation: 'slide_from_right',
      }}
    />
  );
}
