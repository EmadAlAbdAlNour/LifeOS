// Life OS Mobile — Theme & Design Tokens Unit Tests
// Standards: FR-THEME-001..006, WCAG 2.1 Level AA

import { describe, it, expect } from 'vitest';
import {
  lightTheme,
  darkTheme,
  getThemeByMode,
  buildMobileColors,
  spacing,
  radii,
  motionDurations,
  pressFeedback,
} from '../src/theme';

describe('Mobile Theme & Design Tokens Adapter', () => {
  it('should resolve theme mode correctly for LIGHT, DARK, and SYSTEM', () => {
    expect(getThemeByMode('LIGHT', 'dark')).toBe(lightTheme);
    expect(getThemeByMode('DARK', 'light')).toBe(darkTheme);
    expect(getThemeByMode('SYSTEM', 'dark')).toBe(darkTheme);
    expect(getThemeByMode('SYSTEM', 'light')).toBe(lightTheme);
  });

  it('should provide full semantic colors with mobile aliases in both light and dark themes', () => {
    const lightMobile = buildMobileColors(lightTheme);
    const darkMobile = buildMobileColors(darkTheme);

    // Verify background surfaces
    expect(lightMobile.bg.canvas).toBeDefined();
    expect(lightMobile.bg.surface).toBeDefined();
    expect(lightMobile.bg.surfaceRaised).toBe(lightTheme.colors.bg.surfaceElevated);

    expect(darkMobile.bg.canvas).toBeDefined();
    expect(darkMobile.bg.surface).toBeDefined();
    expect(darkMobile.bg.surfaceRaised).toBe(darkTheme.colors.bg.surfaceElevated);

    // Verify feedback/status
    expect(lightMobile.feedback.success).toBe(lightTheme.colors.status.success.text);
    expect(lightMobile.feedback.error).toBe(lightTheme.colors.status.danger.text);
    expect(lightMobile.feedback.warning).toBe(lightTheme.colors.status.warning.text);
    expect(lightMobile.feedback.info).toBe(lightTheme.colors.status.info.text);

    expect(darkMobile.feedback.success).toBe(darkTheme.colors.status.success.text);
    expect(darkMobile.feedback.error).toBe(darkTheme.colors.status.danger.text);

    // Verify actions
    expect(lightMobile.action.primary).toBe(lightTheme.colors.action.primaryBg);
    expect(darkMobile.action.primary).toBe(darkTheme.colors.action.primaryBg);
  });

  it('should satisfy WCAG AA contrast ratio standards for text colors on canvas', () => {
    // Relative luminance calculation for WCAG AA
    function getLuminance(hex: string): number {
      const cleanHex = hex.replace('#', '');
      const rgb = [
        parseInt(cleanHex.substring(0, 2), 16) / 255,
        parseInt(cleanHex.substring(2, 4), 16) / 255,
        parseInt(cleanHex.substring(4, 6), 16) / 255,
      ].map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));

      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    }

    function getContrast(hex1: string, hex2: string): number {
      const l1 = getLuminance(hex1);
      const l2 = getLuminance(hex2);
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    }

    // Light Theme: Primary text on Canvas (minimum 4.5:1)
    const lightContrast = getContrast(
      lightTheme.colors.text.primary,
      lightTheme.colors.bg.canvas
    );
    expect(lightContrast).toBeGreaterThanOrEqual(4.5);

    // Dark Theme: Primary text on Canvas (minimum 4.5:1)
    const darkContrast = getContrast(
      darkTheme.colors.text.primary,
      darkTheme.colors.bg.canvas
    );
    expect(darkContrast).toBeGreaterThanOrEqual(4.5);
  });

  it('should provide complete layout spacing scale and border radii', () => {
    expect(spacing[0]).toBe(0);
    expect(spacing[1]).toBe(4);
    expect(spacing[2]).toBe(8);
    expect(spacing[3]).toBe(12);
    expect(spacing[4]).toBe(16);
    expect(spacing[5]).toBe(20);
    expect(spacing[6]).toBe(24);

    expect(radii.none).toBe(0);
    expect(radii.xs).toBe(4);
    expect(radii.sm).toBe(6);
    expect(radii.md).toBe(8);
    expect(radii.lg).toBe(12);
    expect(radii.full).toBe(9999);
  });

  it('should enforce motion restraint and instant transitions for tabs/high-frequency actions', () => {
    expect(motionDurations.instant).toBe(0);
    expect(motionDurations.fast).toBeLessThanOrEqual(150);
    expect(motionDurations.normal).toBeLessThanOrEqual(250);
    expect(pressFeedback.scale).toBe(0.97);
  });
});
