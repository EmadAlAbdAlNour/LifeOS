// Life OS Mobile — Accessible Modal Primitive
// Standards: NFR-A11Y-002, apple-design

import React from 'react';
import {
  Modal as RNModal,
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { Icon } from './Icon';

export interface ModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  testID?: string;
}

export function Modal({ visible, onClose, title, children, testID }: ModalProps) {
  const { colors, radii, spacing, shadows } = useTheme();
  const { t, rowDirection, textAlign } = useTranslation();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID={testID}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.bg.surface,
              borderColor: colors.border.subtle,
              borderRadius: radii.xl,
              ...shadows.lg,
            },
          ]}
          accessibilityRole={Platform.OS === 'web' ? ('dialog' as any) : undefined}
          accessibilityViewIsModal
          accessibilityLabel={title}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.border.subtle,
                padding: spacing[4],
                flexDirection: rowDirection,
              },
            ]}
          >
            <Text
              style={[
                styles.title,
                { color: colors.text.primary, textAlign, flex: 1 },
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeButton,
                { backgroundColor: colors.bg.surfaceRaised, borderRadius: radii.full },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={8}
            >
              <Icon name="close" size={16} color={colors.text.secondary} />
            </Pressable>
          </View>

          {/* Body */}
          <ScrollView
            contentContainerStyle={[styles.content, { padding: spacing[4] }]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '85%',
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  content: {
    paddingBottom: 24,
  },
});
