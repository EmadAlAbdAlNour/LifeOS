// Life OS — Deterministic Accessibility & Contrast Calculator
// Strict implementation of WCAG 2.1 relative luminance and contrast ratio algorithms.

export interface RGB {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/**
 * Parses standard 3-digit or 6-digit hex color strings to RGB.
 */
export function hexToRgb(hex: string): RGB {
  const cleanHex = hex.replace('#', '').trim();
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16);
    const g = parseInt(cleanHex[1] + cleanHex[1], 16);
    const b = parseInt(cleanHex[2] + cleanHex[2], 16);
    return { r, g, b };
  }
  if (cleanHex.length === 6) {
    const r = parseInt(cleanHex.substring(0, 2), 16);
    const g = parseInt(cleanHex.substring(2, 4), 16);
    const b = parseInt(cleanHex.substring(4, 6), 16);
    return { r, g, b };
  }
  throw new Error(`Invalid hex color: "${hex}"`);
}

/**
 * Calculates WCAG 2.1 relative luminance (L) from an sRGB color.
 * L = 0.2126 * R + 0.7152 * G + 0.0722 * B
 */
export function getRelativeLuminance(rgb: RGB): number {
  const srgbToLinear = (c: number): number => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  const rLinear = srgbToLinear(rgb.r);
  const gLinear = srgbToLinear(rgb.g);
  const bLinear = srgbToLinear(rgb.b);

  return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear;
}

/**
 * Calculates the WCAG 2.1 contrast ratio between two hex colors.
 * Ratio = (L1 + 0.05) / (L2 + 0.05), where L1 is the lighter luminance.
 * Returns a number between 1.0 and 21.0.
 */
export function getContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);

  const l1 = getRelativeLuminance(rgb1);
  const l2 = getRelativeLuminance(rgb2);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  const ratio = (lighter + 0.05) / (darker + 0.05);
  // Round to 2 decimal places for stable assertions
  return Math.round(ratio * 100) / 100;
}

/**
 * Validates whether a foreground/background pair meets WCAG 2.1 Level AA for normal text (>= 4.5:1).
 */
export function meetsWcagAaNormalText(foregroundHex: string, backgroundHex: string): boolean {
  return getContrastRatio(foregroundHex, backgroundHex) >= 4.5;
}

/**
 * Validates whether a foreground/background pair meets WCAG 2.1 Level AA for large text (>= 3.0:1).
 */
export function meetsWcagAaLargeText(foregroundHex: string, backgroundHex: string): boolean {
  return getContrastRatio(foregroundHex, backgroundHex) >= 3.0;
}

/**
 * Validates whether UI components or graphical objects meet WCAG 2.1 Level AA (>= 3.0:1).
 */
export function meetsWcagAaUiComponent(componentHex: string, backgroundHex: string): boolean {
  return getContrastRatio(componentHex, backgroundHex) >= 3.0;
}
