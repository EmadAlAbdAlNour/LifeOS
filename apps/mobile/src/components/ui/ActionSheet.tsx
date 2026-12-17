// Life OS Mobile — the row's own actions
// Standards: NFR-A11Y-002, apple-design, animate-expo
//
// The web puts Edit and Delete beside every row because a pointer can hit a
// small control. A thumb cannot: the row itself is the target there, and the
// actions belong behind one control that opens a sheet at the bottom of the
// screen, inside reach. Every list in the app uses this, so an action sits in
// the same place whatever the screen.

import React from 'react';
import { Modal as RNModal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { Icon, type IconName } from './Icon';

export interface SheetAction {
  readonly key: string;
  readonly label: string;
  readonly icon: IconName;
  readonly destructive?: boolean;
}

export interface ActionSheetProps {
  readonly visible: boolean;
  /** What the actions belong to, shown above them: the task's or note's title. */
  readonly title?: string;
  readonly actions: readonly SheetAction[];
  readonly onSelect: (key: string) => void;
  readonly onClose: () => void;
  readonly testID?: string;
}

export function ActionSheet({ visible, title, actions, onSelect, onClose, testID }: ActionSheetProps) {
  const { colors, radii, spacing } = useTheme();
  const { t, rowDirection, textAlign } = useTranslation();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID={testID}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t('common.close')}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bg.surface,
              borderColor: colors.border.subtle,
              borderTopStartRadius: radii.xl,
              borderTopEndRadius: radii.xl,
              paddingBottom: spacing[4],
            },
          ]}
        >
          {title ? (
            <Text
              numberOfLines={2}
              style={[
                styles.title,
                {
                  color: colors.text.secondary,
                  textAlign,
                  paddingHorizontal: spacing[4],
                  paddingTop: spacing[3],
                  paddingBottom: spacing[2],
                },
              ]}
            >
              {title}
            </Text>
          ) : null}

          {actions.map((action) => (
            <Pressable
              key={action.key}
              onPress={() => onSelect(action.key)}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              style={({ pressed }) => [
                styles.action,
                {
                  flexDirection: rowDirection,
                  borderTopColor: colors.border.subtle,
                  paddingHorizontal: spacing[4],
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Icon
                name={action.icon}
                size={18}
                color={action.destructive ? colors.feedback.error : colors.text.secondary}
              />
              <Text
                style={[
                  styles.actionLabel,
                  {
                    color: action.destructive ? colors.feedback.error : colors.text.primary,
                    marginStart: spacing[3],
                    textAlign,
                  },
                ]}
              >
                {action.label}
              </Text>
            </Pressable>
          ))}

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.cancel')}
            style={({ pressed }) => [
              styles.action,
              styles.cancel,
              {
                borderTopColor: colors.border.subtle,
                paddingHorizontal: spacing[4],
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[styles.actionLabel, { color: colors.text.secondary, textAlign }]}>
              {t('common.cancel')}
            </Text>
          </Pressable>
        </View>
      </View>
    </RNModal>
  );
}

/** The one control a row carries: 44px of target around an 18px glyph. */
export function RowMenuButton({
  label,
  onPress,
  testID,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      testID={testID}
      style={({ pressed }) => [styles.menuButton, { opacity: pressed ? 0.55 : 1 }]}
    >
      <Icon name="more" size={18} color={colors.text.tertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    borderTopWidth: 1,
    borderBottomWidth: 0,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
  },
  action: {
    minHeight: 52,
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cancel: {
    minHeight: 48,
    justifyContent: 'center',
  },
  actionLabel: {
    flex: 1,
    fontSize: 16,
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
