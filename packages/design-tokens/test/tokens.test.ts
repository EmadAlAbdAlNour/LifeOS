import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  lightTheme,
  darkTheme,
  spacing,
  spacingPx,
  typography,
  radii,
  motionDurations,
  motionEasings,
  getSemanticColorCssVariables,
  generateThemeCssBlock,
  cssVariableNames,
} from '../src';

describe('Design Tokens Structure & Parity', () => {
  it('light and dark themes provide identical semantic keys', () => {
    const lightKeys = Object.keys(lightTheme.colors).sort();
    const darkKeys = Object.keys(darkTheme.colors).sort();
    expect(lightKeys).toEqual(darkKeys);

    // Deep check sub-keys
    expect(Object.keys(lightTheme.colors.bg).sort()).toEqual(Object.keys(darkTheme.colors.bg).sort());
    expect(Object.keys(lightTheme.colors.text).sort()).toEqual(Object.keys(darkTheme.colors.text).sort());
    expect(Object.keys(lightTheme.colors.border).sort()).toEqual(Object.keys(darkTheme.colors.border).sort());
    expect(Object.keys(lightTheme.colors.action).sort()).toEqual(Object.keys(darkTheme.colors.action).sort());
    expect(Object.keys(lightTheme.colors.status).sort()).toEqual(Object.keys(darkTheme.colors.status).sort());
    expect(Object.keys(lightTheme.colors.interactive).sort()).toEqual(Object.keys(darkTheme.colors.interactive).sort());
  });

  it('spacing scale is monotonically increasing and non-directional', () => {
    const keys = Object.keys(spacing).map(Number).sort((a, b) => a - b);
    for (let i = 1; i < keys.length; i++) {
      const prevKey = keys[i - 1] as keyof typeof spacing;
      const currKey = keys[i] as keyof typeof spacing;
      expect(spacing[currKey]).toBeGreaterThan(spacing[prevKey]);
      expect(spacingPx[currKey]).toBe(`${spacing[currKey]}px`);
    }
  });

  it('typography scale has valid line-heights and font sizes', () => {
    const sizes = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'] as const;
    for (let i = 1; i < sizes.length; i++) {
      const prev = typography[sizes[i - 1]];
      const curr = typography[sizes[i]];
      expect(curr.fontSize).toBeGreaterThan(prev.fontSize);
      expect(curr.lineHeight).toBeGreaterThanOrEqual(curr.fontSize);
    }
  });

  it('border radius scale includes standard pill and square boundaries', () => {
    expect(radii.none).toBe(0);
    expect(radii.full).toBe(9999);
    expect(radii.sm).toBeLessThan(radii.md);
    expect(radii.md).toBeLessThan(radii.lg);
  });

  it('motion durations strictly adhere to the sub-300ms budget', () => {
    expect(motionDurations.instant).toBe(0); // High frequency actions (keyboard / command palette)
    expect(motionDurations.fast).toBeLessThanOrEqual(200); // 150ms micro-interactions
    expect(motionDurations.normal).toBeLessThanOrEqual(300); // 250ms standard transitions
    expect(motionDurations.slow).toBeLessThanOrEqual(300); // 300ms max ceiling
  });

  it('motion easings define standard curves', () => {
    expect(motionEasings.easeOut).toContain('cubic-bezier');
    expect(motionEasings.easeInOut).toContain('cubic-bezier');
    expect(motionEasings.linear).toBe('linear');
  });

  it('generates well-formed CSS custom properties map and block', () => {
    const vars = getSemanticColorCssVariables(lightTheme.colors);
    expect(vars[cssVariableNames.colorBgCanvas]).toBe(lightTheme.colors.bg.canvas);
    expect(vars[cssVariableNames.colorTextPrimary]).toBe(lightTheme.colors.text.primary);

    const cssBlock = generateThemeCssBlock(':root[data-theme="light"]', lightTheme);
    expect(cssBlock).toContain(':root[data-theme="light"] {');
    expect(cssBlock).toContain('--color-bg-canvas: #F8F9FA;');
    expect(cssBlock).toContain('--color-text-primary: #111827;');
  });

  it('guarantees 100% token parity between canonical TypeScript definitions and apps/web tokens.css', () => {
    const tokensCssPath = path.resolve(__dirname, '../../../apps/web/src/styles/tokens.css');
    expect(fs.existsSync(tokensCssPath)).toBe(true);

    const cssContent = fs.readFileSync(tokensCssPath, 'utf-8');

    // Verify all light semantic color variables are declared with canonical values
    const lightVars = getSemanticColorCssVariables(lightTheme.colors);
    for (const [varName, varValue] of Object.entries(lightVars)) {
      expect(cssContent).toContain(`${varName}: ${varValue};`);
    }

    // Verify all dark semantic color variables are declared with canonical values
    const darkVars = getSemanticColorCssVariables(darkTheme.colors);
    for (const [varName, varValue] of Object.entries(darkVars)) {
      expect(cssContent).toContain(`${varName}: ${varValue};`);
    }

    // Verify motion budget guarantees
    expect(cssContent).toContain(`--motion-duration-fast: ${motionDurations.fast}ms;`);
    expect(cssContent).toContain(`--motion-duration-slow: ${motionDurations.slow}ms;`);

    // Verify radii guarantees
    expect(cssContent).toContain(`--radius-md: ${radii.md}px;`);
    expect(cssContent).toContain(`--radius-full: ${radii.full}px;`);
  });
});
