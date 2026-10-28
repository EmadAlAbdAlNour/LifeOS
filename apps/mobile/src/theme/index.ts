// Life OS Mobile — React Native Theme Adapter (Phase 3)
// Consumes platform-neutral tokens from @lifeos/design-tokens without DOM dependencies.

import { useColorScheme } from 'react-native';
import {
  lightTheme,
  darkTheme,
  Theme,
  ThemeMode,
  spacing,
  radii,
  typography,
  shadowsNative,
  motionDurations,
  pressFeedback,
  LayoutSpacing,
  layoutSpacing,
} from '@lifeos/design-tokens';

export {
  lightTheme,
  darkTheme,
  spacing,
  radii,
  typography,
  shadowsNative,
  motionDurations,
  pressFeedback,
  layoutSpacing,
};
export type { Theme, ThemeMode, LayoutSpacing };

export function getThemeByMode(mode: ThemeMode, systemColorScheme: 'light' | 'dark' | null | undefined): Theme {
  if (mode === 'LIGHT') return lightTheme;
  if (mode === 'DARK') return darkTheme;
  return systemColorScheme === 'dark' ? darkTheme : lightTheme;
}

/**
 * Hook providing the active native theme based on preference and device color scheme.
 */
export function useAppTheme(preference: ThemeMode = 'SYSTEM') {
  const systemScheme = useColorScheme();
  const theme = getThemeByMode(preference, systemScheme);
  const isDark = theme.mode === 'DARK';

  return {
    theme,
    isDark,
    colors: theme.colors,
    spacing: theme.spacing,
    radii: theme.radii,
    typography: theme.typography,
    shadows: theme.shadowsNative,
    layout: theme.layout,
  };
}
