// Life OS Mobile — Accessible Button Primitive
// Standards: NFR-A11Y-002, NFR-A11Y-005, animate-expo, apple-design

import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { useTheme } from '../../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
  textStyle,
  testID,
}: ButtonProps) {
  const { colors, radii, spacing, typography, isDark } = useTheme();

  const getContainerStyle = (pressed: boolean): ViewStyle => {
    let backgroundColor = 'transparent';
    let borderColor = 'transparent';
    let borderWidth = 0;

    switch (variant) {
      case 'primary':
        backgroundColor = colors.action.primary;
        break;
      case 'secondary':
        backgroundColor = colors.action.secondary;
        break;
      case 'outline':
        backgroundColor = 'transparent';
        borderColor = colors.border.default;
        borderWidth = 1;
        break;
      case 'ghost':
        backgroundColor = pressed ? colors.action.hover : 'transparent';
        break;
      case 'danger':
        backgroundColor = colors.feedback.error;
        break;
    }

    // A disabled control says "off", it does not say "faded": the fill and the
    // border go to the palette's disabled pair instead of the whole button
    // dropping to half opacity, which read as a loading state rather than a
    // state that cannot be pressed.
    if (disabled) {
      backgroundColor = variant === 'ghost' || variant === 'outline' ? 'transparent' : colors.interactive.disabled;
      borderColor = variant === 'outline' ? colors.interactive.disabled : borderColor;
    }

    const paddingVertical = size === 'sm' ? spacing[2] : size === 'lg' ? spacing[4] : spacing[3];
    const paddingHorizontal = size === 'sm' ? spacing[3] : size === 'lg' ? spacing[6] : spacing[4];
    // 44 is the smallest comfortable target on a phone; the small size used to
    // come out at 36 and read as a link rather than a button.
    const minHeight = size === 'lg' ? 52 : 44;

    return {
      backgroundColor,
      borderColor,
      borderWidth,
      paddingVertical,
      paddingHorizontal,
      minHeight,
      minWidth: 44, // WCAG AA minimum touch target
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      opacity: pressed && !disabled ? 0.9 : 1,
      transform: [{ scale: pressed && !disabled ? 0.97 : 1 }], // Physical press feedback
    };
  };

  const getTextColor = (): string => {
    if (disabled) return colors.interactive.disabledText;
    switch (variant) {
      case 'primary':
        return colors.text.inverse;
      case 'secondary':
        return colors.text.primary;
      case 'outline':
      case 'ghost':
        return colors.text.primary;
      case 'danger':
        // Ensure WCAG AA contrast in both light and dark mode
        return isDark ? colors.text.inverse : '#FFFFFF';
    }
  };

  const isTextLike = (node: React.ReactNode): boolean =>
    typeof node === 'string' || typeof node === 'number';

  const resolveA11yLabel = (): string => {
    if (accessibilityLabel) return accessibilityLabel;
    if (isTextLike(children)) return String(children);
    if (Array.isArray(children)) {
      const textParts = React.Children.toArray(children).filter(isTextLike);
      if (textParts.length > 0) {
        return textParts.join('');
      }
    }
    return 'button';
  };

  const textStyles: StyleProp<TextStyle> = [
    styles.text,
    {
      color: getTextColor(),
      fontSize: size === 'sm' ? 14 : size === 'lg' ? 18 : 16,
      fontWeight: '600',
    },
    textStyle,
  ];

  const renderContent = () => {
    if (loading) {
      return <ActivityIndicator color={getTextColor()} size="small" />;
    }

    if (isTextLike(children)) {
      return <Text style={textStyles}>{children}</Text>;
    }

    if (Array.isArray(children)) {
      const childrenArray = React.Children.toArray(children);
      const allTextLike = childrenArray.length > 0 && childrenArray.every(isTextLike);

      if (allTextLike) {
        return <Text style={textStyles}>{children}</Text>;
      }

      return React.Children.map(children, (child) => {
        if (isTextLike(child)) {
          return <Text style={textStyles}>{child}</Text>;
        }
        return child;
      });
    }

    return children;
  };

  return (
    <Pressable
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [getContainerStyle(pressed), style]}
      accessibilityRole="button"
      accessibilityLabel={resolveA11yLabel()}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      testID={testID}
    >
      {renderContent()}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  text: {
    textAlign: 'center',
  },
});
