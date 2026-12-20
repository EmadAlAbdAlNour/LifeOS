import { describe, it, expect } from 'vitest';
import {
  getContrastRatio,
  meetsWcagAaNormalText,
  meetsWcagAaLargeText,
  meetsWcagAaUiComponent,
  lightSemanticColors,
  darkSemanticColors,
} from '../src';

describe('WCAG 2.1 Contrast Calculation Engine', () => {
  it('correctly calculates known mathematical boundary ratios', () => {
    // Pure Black on Pure White is maximum 21.0:1
    expect(getContrastRatio('#000000', '#FFFFFF')).toBe(21.0);
    // White on White is minimum 1.0:1
    expect(getContrastRatio('#FFFFFF', '#FFFFFF')).toBe(1.0);
    // Black on Black is 1.0:1
    expect(getContrastRatio('#000000', '#000000')).toBe(1.0);
  });

  it('correctly validates 3-digit hex colors', () => {
    expect(getContrastRatio('#000', '#fff')).toBe(21.0);
  });

  it('is commutative (order of arguments does not affect ratio)', () => {
    expect(getContrastRatio('#111827', '#FFFFFF')).toBe(getContrastRatio('#FFFFFF', '#111827'));
  });
});

describe('Light Theme Contrast Verification (WCAG 2.1 AA)', () => {
  const backgrounds = [
    { name: 'Canvas (#F8F9FA)', hex: lightSemanticColors.bg.canvas },
    { name: 'Surface (#FFFFFF)', hex: lightSemanticColors.bg.surface },
    { name: 'Surface Elevated (#FFFFFF)', hex: lightSemanticColors.bg.surfaceElevated },
    { name: 'Surface Inset (#F1F3F5)', hex: lightSemanticColors.bg.surfaceInset },
  ];

  backgrounds.forEach((bg) => {
    it(`primary text against ${bg.name} meets 4.5:1 (actual: >= 4.5)`, () => {
      const ratio = getContrastRatio(lightSemanticColors.text.primary, bg.hex);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAaNormalText(lightSemanticColors.text.primary, bg.hex)).toBe(true);
    });

    it(`secondary text against ${bg.name} meets 4.5:1 (actual: >= 4.5)`, () => {
      const ratio = getContrastRatio(lightSemanticColors.text.secondary, bg.hex);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAaNormalText(lightSemanticColors.text.secondary, bg.hex)).toBe(true);
    });

    it(`tertiary/muted text against ${bg.name} meets 4.5:1 (actual: >= 4.5)`, () => {
      const ratio = getContrastRatio(lightSemanticColors.text.tertiary, bg.hex);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAaNormalText(lightSemanticColors.text.tertiary, bg.hex)).toBe(true);
    });
  });

  it('primary action button text meets 4.5:1 against button background', () => {
    const ratio = getContrastRatio(
      lightSemanticColors.action.primaryText,
      lightSemanticColors.action.primaryBg,
    );
    // The button carries the reference's blue now, so the floor is the WCAG one
    // for its 14px label. The old 15:1 was a property of the black pill it
    // replaced, not a requirement of its own.
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('status indicators meet WCAG AA normal text (4.5:1) against surface', () => {
    const surface = lightSemanticColors.bg.surface;
    expect(getContrastRatio(lightSemanticColors.status.success.text, surface)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(lightSemanticColors.status.warning.text, surface)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(lightSemanticColors.status.danger.text, surface)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(lightSemanticColors.status.info.text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('status indicators meet WCAG AA normal text (4.5:1) against subtle badge backgrounds', () => {
    expect(getContrastRatio(lightSemanticColors.status.success.text, lightSemanticColors.status.success.bgSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(lightSemanticColors.status.warning.text, lightSemanticColors.status.warning.bgSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(lightSemanticColors.status.danger.text, lightSemanticColors.status.danger.bgSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(lightSemanticColors.status.info.text, lightSemanticColors.status.info.bgSubtle)).toBeGreaterThanOrEqual(4.5);
  });

  it('focus border meets WCAG AA UI component (3.0:1) against canvas and surface', () => {
    expect(meetsWcagAaUiComponent(lightSemanticColors.border.focus, lightSemanticColors.bg.canvas)).toBe(true);
    expect(meetsWcagAaUiComponent(lightSemanticColors.border.focus, lightSemanticColors.bg.surface)).toBe(true);
  });
});

describe('Dark Theme Contrast Verification (WCAG 2.1 AA)', () => {
  const backgrounds = [
    { name: 'Canvas (#0B0F17)', hex: darkSemanticColors.bg.canvas },
    { name: 'Surface (#161E2E)', hex: darkSemanticColors.bg.surface },
    { name: 'Surface Elevated (#1E293B)', hex: darkSemanticColors.bg.surfaceElevated },
    { name: 'Surface Inset (#0F1420)', hex: darkSemanticColors.bg.surfaceInset },
  ];

  backgrounds.forEach((bg) => {
    it(`primary text against ${bg.name} meets 4.5:1 (actual: >= 4.5)`, () => {
      const ratio = getContrastRatio(darkSemanticColors.text.primary, bg.hex);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAaNormalText(darkSemanticColors.text.primary, bg.hex)).toBe(true);
    });

    it(`secondary text against ${bg.name} meets 4.5:1 (actual: >= 4.5)`, () => {
      const ratio = getContrastRatio(darkSemanticColors.text.secondary, bg.hex);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAaNormalText(darkSemanticColors.text.secondary, bg.hex)).toBe(true);
    });

    it(`tertiary/muted text against ${bg.name} meets 4.5:1 (actual: >= 4.5)`, () => {
      const ratio = getContrastRatio(darkSemanticColors.text.tertiary, bg.hex);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAaNormalText(darkSemanticColors.text.tertiary, bg.hex)).toBe(true);
    });
  });

  it('primary action button text meets 4.5:1 against button background', () => {
    const ratio = getContrastRatio(
      darkSemanticColors.action.primaryText,
      darkSemanticColors.action.primaryBg,
    );
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('status indicators meet WCAG AA normal text (4.5:1) against dark canvas', () => {
    const canvas = darkSemanticColors.bg.canvas;
    expect(getContrastRatio(darkSemanticColors.status.success.text, canvas)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(darkSemanticColors.status.warning.text, canvas)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(darkSemanticColors.status.danger.text, canvas)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(darkSemanticColors.status.info.text, canvas)).toBeGreaterThanOrEqual(4.5);
  });

  it('status indicators meet WCAG AA normal text (4.5:1) against subtle badge backgrounds', () => {
    expect(getContrastRatio(darkSemanticColors.status.success.text, darkSemanticColors.status.success.bgSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(darkSemanticColors.status.warning.text, darkSemanticColors.status.warning.bgSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(darkSemanticColors.status.danger.text, darkSemanticColors.status.danger.bgSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(darkSemanticColors.status.info.text, darkSemanticColors.status.info.bgSubtle)).toBeGreaterThanOrEqual(4.5);
  });

  it('focus border meets WCAG AA UI component (3.0:1) against canvas and surface', () => {
    expect(meetsWcagAaUiComponent(darkSemanticColors.border.focus, darkSemanticColors.bg.canvas)).toBe(true);
    expect(meetsWcagAaUiComponent(darkSemanticColors.border.focus, darkSemanticColors.bg.surface)).toBe(true);
  });
});
