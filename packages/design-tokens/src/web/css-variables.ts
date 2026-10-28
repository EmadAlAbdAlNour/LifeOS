// Life OS — Web CSS Variables Generator & Token Mappings
// Platform-neutral generator producing semantic CSS custom properties without DOM dependencies.

import type { SemanticColors } from '../colors/semantic';
import type { Theme } from '../themes/types';

/**
 * Standard CSS custom property names for type-safe CSS consumption.
 */
export const cssVariableNames = {
  // Backgrounds
  colorBgCanvas: '--color-bg-canvas',
  colorBgSurface: '--color-bg-surface',
  colorBgSurfaceElevated: '--color-bg-surface-elevated',
  colorBgSurfaceInset: '--color-bg-surface-inset',
  colorBgOverlay: '--color-bg-overlay',

  // Text
  colorTextPrimary: '--color-text-primary',
  colorTextSecondary: '--color-text-secondary',
  colorTextTertiary: '--color-text-tertiary',
  colorTextMuted: '--color-text-muted',
  colorTextInverse: '--color-text-inverse',

  // Borders
  colorBorderSubtle: '--color-border-subtle',
  colorBorderDefault: '--color-border-default',
  colorBorderStrong: '--color-border-strong',
  colorBorderFocus: '--color-border-focus',

  // Actions
  colorActionPrimaryBg: '--color-action-primary-bg',
  colorActionPrimaryHover: '--color-action-primary-hover',
  colorActionPrimaryActive: '--color-action-primary-active',
  colorActionPrimaryText: '--color-action-primary-text',
  colorActionSecondaryBg: '--color-action-secondary-bg',
  colorActionSecondaryHover: '--color-action-secondary-hover',
  colorActionSecondaryActive: '--color-action-secondary-active',
  colorActionSecondaryText: '--color-action-secondary-text',
  colorActionSecondaryBorder: '--color-action-secondary-border',

  // Statuses
  colorStatusSuccessText: '--color-status-success-text',
  colorStatusSuccessBgSubtle: '--color-status-success-bg-subtle',
  colorStatusSuccessBorder: '--color-status-success-border',
  colorStatusSuccessSolid: '--color-status-success-solid',

  // Warning
  colorStatusWarningText: '--color-status-warning-text',
  colorStatusWarningBgSubtle: '--color-status-warning-bg-subtle',
  colorStatusWarningBorder: '--color-status-warning-border',
  colorStatusWarningSolid: '--color-status-warning-solid',

  // Danger
  colorStatusDangerText: '--color-status-danger-text',
  colorStatusDangerBgSubtle: '--color-status-danger-bg-subtle',
  colorStatusDangerBorder: '--color-status-danger-border',
  colorStatusDangerSolid: '--color-status-danger-solid',

  // Info
  colorStatusInfoText: '--color-status-info-text',
  colorStatusInfoBgSubtle: '--color-status-info-bg-subtle',
  colorStatusInfoBorder: '--color-status-info-border',
  colorStatusInfoSolid: '--color-status-info-solid',

  // Interactive
  colorInteractiveHover: '--color-interactive-hover',
  colorInteractiveActive: '--color-interactive-active',
  colorInteractiveDisabled: '--color-interactive-disabled',
  colorInteractiveDisabledText: '--color-interactive-disabled-text',

  // Typography
  fontSans: '--font-sans',
  fontArabic: '--font-arabic',
  fontMono: '--font-mono',

  // Motion
  motionDurationInstant: '--motion-duration-instant',
  motionDurationFast: '--motion-duration-fast',
  motionDurationNormal: '--motion-duration-normal',
  motionDurationSlow: '--motion-duration-slow',
  motionEaseOut: '--motion-ease-out',
  motionEaseInOut: '--motion-ease-in-out',
  motionEaseLinear: '--motion-ease-linear',
} as const;

/**
 * Maps semantic color tokens to a record of CSS custom property declarations.
 */
export function getSemanticColorCssVariables(colors: SemanticColors): Record<string, string> {
  return {
    [cssVariableNames.colorBgCanvas]: colors.bg.canvas,
    [cssVariableNames.colorBgSurface]: colors.bg.surface,
    [cssVariableNames.colorBgSurfaceElevated]: colors.bg.surfaceElevated,
    [cssVariableNames.colorBgSurfaceInset]: colors.bg.surfaceInset,
    [cssVariableNames.colorBgOverlay]: colors.bg.overlay,

    [cssVariableNames.colorTextPrimary]: colors.text.primary,
    [cssVariableNames.colorTextSecondary]: colors.text.secondary,
    [cssVariableNames.colorTextTertiary]: colors.text.tertiary,
    [cssVariableNames.colorTextMuted]: colors.text.muted,
    [cssVariableNames.colorTextInverse]: colors.text.inverse,

    [cssVariableNames.colorBorderSubtle]: colors.border.subtle,
    [cssVariableNames.colorBorderDefault]: colors.border.default,
    [cssVariableNames.colorBorderStrong]: colors.border.strong,
    [cssVariableNames.colorBorderFocus]: colors.border.focus,

    [cssVariableNames.colorActionPrimaryBg]: colors.action.primaryBg,
    [cssVariableNames.colorActionPrimaryHover]: colors.action.primaryHover,
    [cssVariableNames.colorActionPrimaryActive]: colors.action.primaryActive,
    [cssVariableNames.colorActionPrimaryText]: colors.action.primaryText,
    [cssVariableNames.colorActionSecondaryBg]: colors.action.secondaryBg,
    [cssVariableNames.colorActionSecondaryHover]: colors.action.secondaryHover,
    [cssVariableNames.colorActionSecondaryActive]: colors.action.secondaryActive,
    [cssVariableNames.colorActionSecondaryText]: colors.action.secondaryText,
    [cssVariableNames.colorActionSecondaryBorder]: colors.action.secondaryBorder,

    [cssVariableNames.colorStatusSuccessText]: colors.status.success.text,
    [cssVariableNames.colorStatusSuccessBgSubtle]: colors.status.success.bgSubtle,
    [cssVariableNames.colorStatusSuccessBorder]: colors.status.success.border,
    [cssVariableNames.colorStatusSuccessSolid]: colors.status.success.solid,

    [cssVariableNames.colorStatusWarningText]: colors.status.warning.text,
    [cssVariableNames.colorStatusWarningBgSubtle]: colors.status.warning.bgSubtle,
    [cssVariableNames.colorStatusWarningBorder]: colors.status.warning.border,
    [cssVariableNames.colorStatusWarningSolid]: colors.status.warning.solid,

    [cssVariableNames.colorStatusDangerText]: colors.status.danger.text,
    [cssVariableNames.colorStatusDangerBgSubtle]: colors.status.danger.bgSubtle,
    [cssVariableNames.colorStatusDangerBorder]: colors.status.danger.border,
    [cssVariableNames.colorStatusDangerSolid]: colors.status.danger.solid,

    [cssVariableNames.colorStatusInfoText]: colors.status.info.text,
    [cssVariableNames.colorStatusInfoBgSubtle]: colors.status.info.bgSubtle,
    [cssVariableNames.colorStatusInfoBorder]: colors.status.info.border,
    [cssVariableNames.colorStatusInfoSolid]: colors.status.info.solid,

    [cssVariableNames.colorInteractiveHover]: colors.interactive.hover,
    [cssVariableNames.colorInteractiveActive]: colors.interactive.active,
    [cssVariableNames.colorInteractiveDisabled]: colors.interactive.disabled,
    [cssVariableNames.colorInteractiveDisabledText]: colors.interactive.disabledText,
  };
}

/**
 * Generates formatted CSS declaration lines from a key-value record.
 */
export function formatCssDeclarations(variables: Record<string, string>, indent = '  '): string {
  return Object.entries(variables)
    .map(([name, val]) => `${indent}${name}: ${val};`)
    .join('\n');
}

/**
 * Generates the full CSS custom properties block for a theme.
 */
export function generateThemeCssBlock(selector: string, theme: Theme): string {
  const colorVars = getSemanticColorCssVariables(theme.colors);
  const declarations = formatCssDeclarations(colorVars);
  return `${selector} {\n${declarations}\n}`;
}
