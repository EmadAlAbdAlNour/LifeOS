// Life OS Mobile — React Native Theme Adapter
// Consumes platform-neutral tokens from @lifeos/design-tokens without DOM dependencies.
// Standards: FR-THEME-001..006, WCAG 2.1 Level AA Contrast

import React, { createContext, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import {
  homeLight,
  homeDark,
  type HomeColors,
  lightTheme,
  darkTheme,
  Theme,
  ThemeMode,
  SemanticColors,
  spacing,
  radii,
  typography,
  shadowsNative,
  motionDurations,
  pressFeedback,
  LayoutSpacing,
  layoutSpacing,
} from '@lifeos/design-tokens';
import { storage } from '../services/storage';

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
export type { Theme, ThemeMode, LayoutSpacing, SemanticColors };

export function getThemeByMode(mode: ThemeMode, systemColorScheme: 'light' | 'dark' | null | undefined): Theme {
  if (mode === 'LIGHT') return lightTheme;
  if (mode === 'DARK') return darkTheme;
  return systemColorScheme === 'dark' ? darkTheme : lightTheme;
}

export type MobileColors = SemanticColors & {
  readonly feedback: {
    readonly success: string;
    readonly warning: string;
    readonly error: string;
    readonly info: string;
  };
  readonly action: SemanticColors['action'] & {
    readonly primary: string;
    readonly secondary: string;
    readonly hover: string;
  };
  readonly bg: SemanticColors['bg'] & {
    readonly surfaceRaised: string;
  };
};

interface ThemeContextType {
  theme: Theme;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
  isDark: boolean;
  colors: MobileColors;
  spacing: Theme['spacing'];
  radii: Theme['radii'];
  typography: Theme['typography'];
  shadows: Theme['shadowsNative'];
  layout: Theme['layout'];
  /** The home screen's own surface set, shared with the web app. */
  home: HomeColors;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function buildMobileColors(theme: Theme): MobileColors {
  return {
    ...theme.colors,
    feedback: {
      success: theme.colors.status.success.text,
      warning: theme.colors.status.warning.text,
      error: theme.colors.status.danger.text,
      info: theme.colors.status.info.text,
    },
    action: {
      ...theme.colors.action,
      primary: theme.colors.action.primaryBg,
      secondary: theme.colors.action.secondaryBg,
      hover: theme.colors.interactive.hover,
    },
    bg: {
      ...theme.colors.bg,
      surfaceRaised: theme.colors.bg.surfaceElevated,
    },
  };
}

export function ThemeProvider({ children, initialMode = 'SYSTEM' }: { children: ReactNode; initialMode?: ThemeMode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(initialMode);

  useEffect(() => {
    let mounted = true;
    storage.getTheme().then((saved) => {
      if (mounted && saved && (saved === 'LIGHT' || saved === 'DARK' || saved === 'SYSTEM')) {
        setModeState(saved as ThemeMode);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setMode = async (newMode: ThemeMode) => {
    setModeState(newMode);
    await storage.setTheme(newMode);
  };

  const theme = useMemo(() => getThemeByMode(mode, systemScheme), [mode, systemScheme]);
  const isDark = theme.mode === 'DARK';
  const colors = useMemo(() => buildMobileColors(theme), [theme]);

  const value = useMemo(
    () => ({
      theme,
      mode,
      setMode,
      isDark,
      colors,
      spacing: theme.spacing,
      radii: theme.radii,
      typography: theme.typography,
      shadows: theme.shadowsNative,
      layout: theme.layout,
      home: theme.mode === 'DARK' ? homeDark : homeLight,
    }),
    [theme, mode, isDark, colors]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

/**
 * Backward compatibility hook for standalone prototypes.
 */
export function useAppTheme(preference: ThemeMode = 'SYSTEM') {
  const systemScheme = useColorScheme();
  const theme = getThemeByMode(preference, systemScheme);
  const isDark = theme.mode === 'DARK';
  const colors = buildMobileColors(theme);

  return {
    theme,
    isDark,
    colors,
    spacing: theme.spacing,
    radii: theme.radii,
    typography: theme.typography,
    shadows: theme.shadowsNative,
    layout: theme.layout,
  };
}
