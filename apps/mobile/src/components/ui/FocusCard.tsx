// Life OS Mobile — the one loud thing on a screen
// The same shape as the web hero: a muted label, the thing itself, one meta
// line, and the only filled button on the screen. Everything below it is quiet.

import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { Button } from './Button';
import { RowMenuButton } from './ActionSheet';

export interface FocusCardProps {
  label: string;
  title: string;
  meta?: string | null;
  actionLabel: string;
  onAction: () => void;
  accessibilityLabel?: string;
  /** The same actions the row carries, for the item this card leads with. */
  onMenu?: () => void;
}

export function FocusCard({ label, title, meta, actionLabel, onAction, accessibilityLabel, onMenu }: FocusCardProps) {
  const { colors, spacing, radii } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();

  return (
    <View
      accessibilityLabel={accessibilityLabel ?? label}
      style={{
        backgroundColor: colors.bg.surface,
        borderColor: colors.border.subtle,
        borderWidth: 1,
        borderTopWidth: 3,
        borderTopColor: colors.action.primary,
        borderRadius: radii.sm,
        padding: spacing[4],
        marginBottom: spacing[3],
        gap: spacing[2],
      }}
    >
      <View style={{ flexDirection: rowDirection, alignItems: 'center' }}>
        <Text
          style={{
            flex: 1,
            fontSize: 11,
            fontWeight: '700',
            letterSpacing: 0.8,
            color: colors.action.primary,
            textAlign,
          }}
        >
          {label}
        </Text>
        {onMenu ? (
          <RowMenuButton label={t('common.actions')} onPress={onMenu} />
        ) : null}
      </View>
      <Text
        style={{ fontSize: 20, fontWeight: '700', lineHeight: 26, color: colors.text.primary, textAlign }}
        numberOfLines={3}
      >
        {title}
      </Text>
      {meta ? (
        <Text style={{ fontSize: 12, color: colors.text.secondary, textAlign }} numberOfLines={2}>
          {meta}
        </Text>
      ) : null}
      <View style={{ flexDirection: rowDirection, marginTop: spacing[1] }}>
        <Button variant="primary" onPress={onAction} accessibilityLabel={actionLabel}>
          {actionLabel}
        </Button>
      </View>
    </View>
  );
}
