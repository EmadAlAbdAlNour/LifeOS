// Life OS Mobile — Button Text Rendering & Primitive Regression Tests
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { Text, View, ActivityIndicator } from 'react-native';
import { Button } from '../src/components/ui/Button';

vi.mock('../src/theme', () => ({
  useTheme: () => ({
    colors: {
      action: { primary: '#3B82F6', secondary: '#E2E8F0', hover: '#CBD5E1' },
      border: { default: '#E2E8F0' },
      feedback: { error: '#EF4444' },
      text: { inverse: '#FFFFFF', primary: '#0F172A' },
    },
    radii: { md: 8 },
    spacing: { 2: 8, 3: 12, 4: 16, 6: 24 },
    typography: {},
    isDark: false,
  }),
}));

describe('Mobile Button Component — Child Rendering & A11y', () => {
  it('should wrap a single string child in a Text component', () => {
    const element = Button({ children: 'Save' });
    const content = element.props.children;

    expect(content.type).toBe(Text);
    expect(content.props.children).toBe('Save');
    expect(element.props.accessibilityLabel).toBe('Save');
    expect(element.props.accessibilityRole).toBe('button');
  });

  it('should wrap numeric children in a Text component without raw text warnings', () => {
    const element = Button({ children: 42 });
    const content = element.props.children;

    expect(content.type).toBe(Text);
    expect(content.props.children).toBe(42);
    expect(element.props.accessibilityLabel).toBe('42');
  });

  it('should wrap an array of text nodes (e.g., emoji + translation) in a single Text component', () => {
    // Simulates JSX adjacent text nodes: <Button>📥 {t('settings.exportData')}</Button>
    const element = Button({ children: ['📥 ', 'Export Data'] as unknown as React.ReactNode });
    const content = element.props.children;

    expect(content.type).toBe(Text);
    expect(content.props.children).toEqual(['📥 ', 'Export Data']);
    expect(element.props.accessibilityLabel).toBe('📥 Export Data');
  });

  it('should preserve custom element children without blindly wrapping in Text', () => {
    const customChild = React.createElement(View, { testID: 'custom-icon' });
    const element = Button({ children: customChild });
    const content = element.props.children;

    expect(content).toBe(customChild);
    expect(element.props.accessibilityLabel).toBe('button');
  });

  it('should handle mixed children by wrapping text nodes and preserving elements', () => {
    const customIcon = React.createElement(View, { testID: 'icon' });
    const element = Button({
      children: [customIcon, ' Label With Icon'] as unknown as React.ReactNode,
    });
    const content = element.props.children;

    expect(Array.isArray(content)).toBe(true);
    expect(content[0].type).toBe(View);
    expect(content[0].props.testID).toBe('icon');
    expect(content[1].type).toBe(Text);
    expect(content[1].props.children).toBe(' Label With Icon');
    expect(element.props.accessibilityLabel).toBe(' Label With Icon');
  });

  it('should preserve explicit accessibilityLabel over inferred children', () => {
    const element = Button({
      children: ['📥 ', 'Export Data'] as unknown as React.ReactNode,
      accessibilityLabel: 'Custom A11y Export',
    });

    expect(element.props.accessibilityLabel).toBe('Custom A11y Export');
  });

  it('should render ActivityIndicator when loading', () => {
    const element = Button({
      children: 'Submit',
      loading: true,
    });
    const content = element.props.children;

    expect(content.type).toBe(ActivityIndicator);
    expect(element.props.accessibilityState.busy).toBe(true);
    expect(element.props.disabled).toBe(true);
  });
});
