// Life OS Mobile — Accessible Input Primitive
// Standards: NFR-A11Y-002, NFR-A11Y-005, FR-I18N-004

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  helperText?: string;
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

export function Input({
  label,
  error,
  helperText,
  containerStyle,
  style,
  testID,
  ...textInputProps
}: InputProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const { isRTL, textAlign } = useTranslation();
  const [isFocused, setIsFocused] = useState(false);

  const borderColor = error
    ? colors.feedback.error
    : isFocused
    ? colors.border.focus
    : colors.border.default;

  return (
    <View style={[styles.container, { marginBottom: spacing[3] }, containerStyle]}>
      {label ? (
        <Text
          style={[
            styles.label,
            {
              color: colors.text.secondary,
              textAlign,
              marginBottom: spacing[1],
            },
          ]}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.bg.surface,
            borderColor,
            color: colors.text.primary,
            borderRadius: radii.md,
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[3],
            textAlign,
          },
          style,
        ]}
        placeholderTextColor={colors.text.tertiary}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        accessibilityLabel={label || textInputProps.placeholder}
        accessibilityState={{ disabled: textInputProps.editable === false }}
        testID={testID}
        {...textInputProps}
      />
      {error ? (
        <Text
          style={[
            styles.errorText,
            {
              color: colors.feedback.error,
              textAlign,
              marginTop: spacing[1],
            },
          ]}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text
          style={[
            styles.helperText,
            {
              color: colors.text.tertiary,
              textAlign,
              marginTop: spacing[1],
            },
          ]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    fontSize: 16,
  },
  errorText: {
    fontSize: 12,
  },
  helperText: {
    fontSize: 12,
  },
});
