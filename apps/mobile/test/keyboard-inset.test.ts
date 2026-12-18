// Life OS Mobile — the room the keyboard takes
// A note page keeps its last line and its toolbar above the keyboard, so the
// padding it adds is the keyboard's own height and nothing else.

import { describe, expect, it } from 'vitest';
import { keyboardPadding } from '../src/lib/keyboard-inset';

describe('keyboardPadding', () => {
  it('is the keyboard height while the keyboard is up', () => {
    expect(keyboardPadding(312)).toBe(312);
  });

  it('is nothing while the keyboard is down', () => {
    expect(keyboardPadding(0)).toBe(0);
  });

  it('is nothing when the platform never reported a height', () => {
    expect(keyboardPadding(undefined)).toBe(0);
    expect(keyboardPadding(null)).toBe(0);
    expect(keyboardPadding(Number.NaN)).toBe(0);
    expect(keyboardPadding(-40)).toBe(0);
  });
});
