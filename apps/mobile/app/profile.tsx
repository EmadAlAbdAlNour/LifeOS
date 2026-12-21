// Life OS Mobile — Profile
// Standards: NFR-SEC-002, FR-DATA-002
//
// The account, in one place: who you are, how you get in, and the way back to
// the app's own settings. Settings keeps the app - language, theme, currency,
// week start, data, the lock, deleting the account. This screen keeps the
// account itself, so neither one holds a second copy of the other.
//
// It is built from the same components as every other screen - Screen,
// ScreenHeader, Card, CardHead, Field, TextField, Row - because a bare form of
// bordered inputs in the middle of this app reads as something bolted on. His
// words for the first version: «شكله كتير row ومو متناسب مع باقي التطبيق».
//
// The email is shown and not editable: changing an address needs a code sent to
// the new one, and until the app can send mail that field would be a promise it
// cannot keep.

import React, { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KeyRound, Settings, User } from 'lucide-react-native';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { useAuth } from '../src/context/auth-context';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { Card, CardHead, Field, Row, Screen, TextField, Button } from '../src/components/design';
import { apiClient } from '../src/services/api';

export default function ProfileScreen() {
  const router = useRouter();
  const { home } = useTheme();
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
    <Screen>
      <ScreenHeader title={t('profile.title')} onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}>
          <Card>
            <CardHead title={t('profile.accountSection')} icon={<User size={15} />} tone="accent" />

            <View style={{ gap: 12, marginTop: 12 }}>
              <Field label={t('profile.nameLabel')}>
                <TextField
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={() => void saveName()}
                />
              </Field>

              <Button
                label={t('profile.saveName')}
                onPress={() => void saveName()}
                disabled={savingName || name.trim() === (user?.name ?? '')}
              />

              <View style={{ gap: 4 }}>
                <Text style={{ color: home.textSecondary, fontSize: 12, fontWeight: '600', textAlign }}>
                  {t('profile.emailLabel')}
                </Text>
                <Text style={{ color: home.textPrimary, fontSize: 13.5, textAlign }}>{user?.email ?? ''}</Text>
                <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>{t('profile.emailReadOnly')}</Text>
              </View>
            </View>
          </Card>

          <Card>
            <CardHead title={t('profile.passwordSection')} icon={<KeyRound size={15} />} tone="warning" />

            <View style={{ gap: 12, marginTop: 12 }}>
              <Field label={t('profile.currentPassword')}>
                <TextField
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry
                  autoComplete="current-password"
                />
              </Field>
              <Field label={t('profile.newPassword')}>
                <TextField
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  autoComplete="new-password"
                />
              </Field>
              <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>{t('profile.passwordHint')}</Text>
              <Field label={t('profile.confirmPassword')}>
                <TextField
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  autoComplete="new-password"
                />
              </Field>
              {passwordError ? (
                <Text style={{ color: home.danger, fontSize: 11.5, textAlign }}>{passwordError}</Text>
              ) : null}
              <Button
                label={t('profile.savePassword')}
                onPress={() => void savePassword()}
                disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              />
              <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>{t('profile.passwordSignsOut')}</Text>
            </View>
          </Card>

          <Card>
            <Row
              first
              title={t('profile.openSettings')}
              check={
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: home.tileTealBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Settings size={16} color={home.tileTealFg} />
                </View>
              }
              onOpen={() => router.push('/more/settings')}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
