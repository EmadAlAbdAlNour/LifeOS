// Life OS Mobile — how much room the keyboard takes
// Standards: NFR-A11Y-002
//
// Android draws the app behind the keyboard, so a screen with a bar pinned to
// the bottom has to make that room itself. This is the arithmetic on its own so
// it can be checked without a device.

/** Bottom padding a screen needs while the keyboard is up, in points. */
export function keyboardPadding(keyboardHeight: number | null | undefined): number {
  if (typeof keyboardHeight !== 'number' || !Number.isFinite(keyboardHeight)) return 0;
  return keyboardHeight > 0 ? Math.round(keyboardHeight) : 0;
}
