// Life OS Mobile — Profile
// Standards: NFR-SEC-002, FR-DATA-002
//
// The account, in one place: who you are, how you get in, and the way back to
// the app's own settings. Settings keeps the app - language, theme, currency,
// week start, data, the lock, deleting the account. This screen keeps the
// account itself, so neither one holds a second copy of the other.
//
// The email is shown and not editable: changing an address needs a code sent to
// the new one, and until the app can send mail that field would be a promise it
// cannot keep.

import React, { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { useAuth } from '../src/context/auth-context';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import { apiClient } from '../src/services/api';

export default function ProfileScreen() {
  const router = useRouter();
  const { colors, spacing, typography } = useTheme();
  const { t, textAlign } = useTranslation();
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const saveName = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed || savingName) return;
    setSavingName(true);
    try {
      await apiClient.auth.updateProfile({ name: trimmed });
      await refreshUser();
      Alert.alert(t('profile.nameSaved'));
    } catch {
      Alert.alert(t('profile.saveFailed'));
    } finally {
      setSavingName(false);
    }
  }, [name, savingName, refreshUser, t]);

  const savePassword = useCallback(async () => {
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError(t('profile.passwordTooShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('profile.passwordMismatch'));
      return;
    }
    if (savingPassword) return;
    setSavingPassword(true);
    try {
      await apiClient.auth.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert(t('profile.passwordSaved'));
    } catch {
      setPasswordError(t('profile.passwordWrong'));
    } finally {
      setSavingPassword(false);
    }
  }, [currentPassword, newPassword, confirmPassword, savingPassword, t]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.canvas }}>
      <ScreenHeader title={t('profile.title')} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={{ padding: spacing[4], gap: spacing[4], paddingBottom: spacing[8] }}>
          <Card>
            <Text
              style={{
                color: colors.text.primary,
                fontSize: typography.lg.fontSize,
                fontWeight: '700',
                textAlign,
                marginBottom: spacing[3],
              }}
            >
              {t('profile.accountSection')}
            </Text>

            <Input
              label={t('profile.nameLabel')}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={() => void saveName()}
            />
            <View style={{ height: spacing[3] }} />
            <Button
              onPress={() => void saveName()}
              loading={savingName}
              disabled={savingName || name.trim() === (user?.name ?? '')}
              accessibilityLabel={t('profile.saveName')}
            >
              {t('profile.saveName')}
            </Button>

            <View style={{ height: spacing[5] }} />
            <Text style={{ color: colors.text.secondary, fontSize: typography.sm.fontSize, textAlign }}>
              {t('profile.emailLabel')}
            </Text>
            <Text style={{ color: colors.text.primary, fontSize: typography.base.fontSize, textAlign, marginTop: 4 }}>
              {user?.email ?? ''}
            </Text>
            <Text style={{ color: colors.text.secondary, fontSize: typography.xs.fontSize, textAlign, marginTop: 6 }}>
              {t('profile.emailReadOnly')}
            </Text>
          </Card>

          <Card>
            <Text
              style={{
                color: colors.text.primary,
                fontSize: typography.lg.fontSize,
                fontWeight: '700',
                textAlign,
                marginBottom: spacing[3],
              }}
            >
              {t('profile.passwordSection')}
            </Text>
            <Input
              label={t('profile.currentPassword')}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoComplete="current-password"
            />
            <View style={{ height: spacing[3] }} />
            <Input
              label={t('profile.newPassword')}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoComplete="new-password"
              helperText={t('profile.passwordHint')}
            />
            <View style={{ height: spacing[3] }} />
            <Input
              label={t('profile.confirmPassword')}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
              error={passwordError ?? undefined}
            />
            <View style={{ height: spacing[3] }} />
            <Button
              onPress={() => void savePassword()}
              loading={savingPassword}
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              accessibilityLabel={t('profile.savePassword')}
            >
              {t('profile.savePassword')}
            </Button>
            <Text style={{ color: colors.text.secondary, fontSize: typography.xs.fontSize, textAlign, marginTop: spacing[3] }}>
              {t('profile.passwordSignsOut')}
            </Text>
          </Card>

          <Button
            variant="outline"
            onPress={() => router.push('/(tabs)/settings')}
            accessibilityLabel={t('profile.openSettings')}
          >
            {t('profile.openSettings')}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
