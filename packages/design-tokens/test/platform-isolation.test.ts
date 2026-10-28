import { describe, it, expect } from 'vitest';
import * as designTokens from '../src';

describe('Platform Isolation & Native Compatibility', () => {
  it('exports pure JavaScript/TypeScript data structures without DOM dependencies', () => {
    // Assert no references to browser window or document exist in exports
    expect(typeof designTokens.lightTheme).toBe('object');
    expect(typeof designTokens.darkTheme).toBe('object');
    expect(typeof designTokens.palette).toBe('object');
    expect(typeof designTokens.spacing).toBe('object');
    expect(typeof designTokens.typography).toBe('object');

    // Running in Node.js test runner — window and document should not be defined or required
    expect(typeof (globalThis as unknown as { window?: unknown }).window).toBe('undefined');
  });

  it('native shadows strictly conform to React Native StyleSheet shadow props', () => {
    const nativeShadows = designTokens.shadowsNative;
    Object.entries(nativeShadows).forEach(([key, shadow]) => {
      expect(typeof shadow.shadowColor).toBe('string');
      expect(typeof shadow.shadowOffset.width).toBe('number');
      expect(typeof shadow.shadowOffset.height).toBe('number');
      expect(typeof shadow.shadowOpacity).toBe('number');
      expect(typeof shadow.shadowRadius).toBe('number');
      expect(typeof shadow.elevation).toBe('number');
    });
  });

  it('spacing numbers are directly usable by React Native styles without parsing', () => {
    expect(typeof designTokens.spacing[4]).toBe('number');
    expect(designTokens.spacing[4]).toBe(16);
    expect(designTokens.layoutSpacing.containerPaddingInline).toBe(16);
  });
});
