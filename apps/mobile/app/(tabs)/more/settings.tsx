// Life OS Mobile — Settings
// Standards: FR-I18N-001..004, FR-THEME-001..003, FR-DATA-001, FR-DATA-003

import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Share, Switch, Alert, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import type { SupportedCurrency, ThemeMode } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation, SupportedLocale } from '../../../src/lib/i18n';
import { useAuth } from '../../../src/context/auth-context';
import { apiClient } from '../../../src/services/api';
import { biometricService } from '../../../src/services/biometrics';
import { notificationService } from '../../../src/services/notifications';
import {
  Screen,
  PageHead,
  Card,
  CardHead,
  Button,
  Pill,
  Sheet,
  Field,
  TextField,
} from '../../../src/components/design';
import { AlertTriangle, CalendarDays, Coins, Database, Languages, Palette, Settings, ShieldCheck, User } from 'lucide-react-native';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';

export default function SettingsScreen() {
  const router = useRouter();
  const { home, mode, setMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, setLocale, textAlign, rowDirection } = useTranslation();
  const { user, logout, updatePreferences } = useAuth();

  const [defaultCurrency, setDefaultCurrency] = useState<SupportedCurrency>(
    (user?.preferences?.defaultCurrency as SupportedCurrency) || 'USD'
  );
  const [weekStartsOn, setWeekStartsOn] = useState<'0' | '1' | '6'>(
    String(user?.preferences?.weekStartsOn ?? 0) as '0' | '1' | '6'
  );
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const [exportMessage, setExportMessage] = useState('');
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeConfirmationInput, setWipeConfirmationInput] = useState('');
  const [isWiping, setIsWiping] = useState(false);
  const [wipeError, setWipeError] = useState('');

  useEffect(() => {
    biometricService.checkAvailability().then((s) => setBiometricsEnabled(s.isEnabled));
    notificationService.isEnabled().then((en) => setNotificationsEnabled(en));
  }, []);

  const handleCurrencyChange = async (currency: SupportedCurrency) => {
    setDefaultCurrency(currency);
    await updatePreferences({ defaultCurrency: currency });
  };

  const handleWeekStartChange = async (value: '0' | '1' | '6') => {
    setWeekStartsOn(value);
    await updatePreferences({ weekStartsOn: Number(value) as 0 | 1 | 6 });
  };

  // The switch is the app lock. Turning it on is only honest if this device can
  // actually authenticate, so it checks the hardware, asks for one unlock to
  // prove it works, and only then stores the setting.
  const handleBiometricToggle = async (value: boolean) => {
    if (!value) {
      setBiometricsEnabled(false);
      await biometricService.setEnabled(false);
      return;
    }
    const status = await biometricService.checkAvailability();
    if (!status.isAvailable) {
      Alert.alert(t('settings.biometricsLabel'), t('settings.biometricsUnavailable'));
      setBiometricsEnabled(false);
      return;
    }
    const result = await biometricService.authenticateWithResult(t('settings.biometricsConfirm'), {
      bypassStoredFlag: true,
    });
    if (!result.success) {
      Alert.alert(t('settings.biometricsLabel'), t('settings.biometricsFailed'));
      setBiometricsEnabled(false);
      return;
    }
    setBiometricsEnabled(true);
    await biometricService.setEnabled(true);
  };

  // Reminders are only reminders if Android agrees to show them. The switch used
  // to turn itself on over a denied permission, so nothing ever arrived.
  const handleNotificationToggle = async (value: boolean) => {
    if (!value) {
      setNotificationsEnabled(false);
      await notificationService.setEnabled(false);
      return;
    }
    const granted = await notificationService.requestPermissions();
    if (!granted) {
      Alert.alert(t('settings.notificationsLabel'), t('settings.notificationsDenied'));
      setNotificationsEnabled(false);
      await notificationService.setEnabled(false);
      return;
    }
    setNotificationsEnabled(true);
    await notificationService.setEnabled(true);
  };

  // The phone has no downloads folder, so the export leaves through the share
  // sheet: the JSON goes to a file manager, Drive, mail, or wherever the user
  // sends it. Before this the button said "exported" and produced nothing.
  const handleDataExport = async () => {
    setExportMessage('');
    try {
      const data = await apiClient.data.export();
      const json = JSON.stringify(data, null, 2);
      const result = await Share.share({ title: t('settings.exportData'), message: json });
      if (result.action === Share.sharedAction) {
        setExportMessage(t('settings.exportSuccess'));
      }
    } catch {
      setExportMessage(t('settings.exportFailed'));
    }
  };

  const handleAccountWipe = async () => {
    if (wipeConfirmationInput.trim() !== 'DELETE_ACCOUNT') {
      setWipeError(t('settings.wipeConfirmMismatch'));
      return;
    }
    setWipeError('');
    setIsWiping(true);
    try {
      await apiClient.data.wipe({ confirmation: 'DELETE_ACCOUNT' });
      setIsWiping(false);
      setWipeOpen(false);
      await logout();
      router.replace('/(auth)/login');
    } catch (err: unknown) {
      setIsWiping(false);
      setWipeError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  const switchRow = (
    label: string,
    description: string,
    value: boolean,
    onChange: (next: boolean) => void
  ) => (
    <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 12, paddingVertical: 6 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: home.textPrimary, fontSize: 13.5, fontWeight: '600', textAlign }}>
          {label}
        </Text>
        <Text style={{ color: home.textMuted, fontSize: 11.5, marginTop: 2, textAlign }}>
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        // An off switch has to read as a control, not as an empty slot: the
        // track is the border tone, which clears the card in both themes.
        trackColor={{ false: home.textMuted, true: home.accent }}
        thumbColor={home.card}
      />
    </View>
  );

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
      >
        <PageHead
          title={t('settings.title')}
          subtitle={t('settings.subtitle')}
          icon={<Settings size={20} />}
          tone="teal"
        />

        {/* Who is signed in, with the way out beside it. */}
        <Card>
          <CardHead
                  title={t('settings.account')}
                  icon={<User size={17} />}
                  tone="accent"
                />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('profile.title')}
            onPress={() => router.push('/profile')}
            style={{ flexDirection: rowDirection, alignItems: 'center', gap: 12 }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              {user?.name ? (
                <Text
                  numberOfLines={1}
                  style={{ color: home.textPrimary, fontSize: 13.5, fontWeight: '600', textAlign }}
                >
                  {user.name}
                </Text>
              ) : null}
              <Text numberOfLines={1} style={{ color: home.textMuted, fontSize: 11.5, marginTop: 2, textAlign }}>
                {user?.email ?? ''}
              </Text>
            </View>
            <Button label={t('nav.logout')} variant="secondary" onPress={() => void handleLogout()} />
          </Pressable>
        </Card>

        <Card>
          <CardHead
                  title={t('language.title')}
                  icon={<Languages size={17} />}
                  tone="accent"
                />
          <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
            {(['ar', 'en'] as const).map((value) => (
              <Pill
                key={value}
                label={value === 'ar' ? t('language.arabic') : t('language.english')}
                active={locale === value}
                onPress={() => setLocale(value as SupportedLocale)}
              />
            ))}
          </View>
        </Card>

        <Card>
          <CardHead
                  title={t('theme.title')}
                  icon={<Palette size={17} />}
                  tone="purple"
                />
          <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
            {(['LIGHT', 'DARK', 'SYSTEM'] as const).map((value) => (
              <Pill
                key={value}
                label={
                  value === 'LIGHT'
                    ? t('theme.light')
                    : value === 'DARK'
                      ? t('theme.dark')
                      : t('theme.system')
                }
                active={mode === value}
                onPress={() => setMode(value as ThemeMode)}
              />
            ))}
          </View>
        </Card>

        <Card>
          <CardHead
                  title={t('currency.defaultCurrency')}
                  icon={<Coins size={17} />}
                  tone="teal"
                />
          <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
            {(['EGP', 'USD', 'SYP'] as const).map((value) => (
              <Pill
                key={value}
                label={
                  value === 'EGP'
                    ? t('currency.egp')
                    : value === 'USD'
                      ? t('currency.usd')
                      : t('currency.syp')
                }
                active={defaultCurrency === value}
                onPress={() => void handleCurrencyChange(value)}
              />
            ))}
          </View>
          {/* The note is about the amounts the app shows, so it belongs with the
              currency it describes, not under a row where USD is the active pick. */}
          {defaultCurrency === 'SYP' ? (
            <Text style={{ color: home.textMuted, fontSize: 11.5, marginTop: 8, textAlign }}>
              {t('currency.newSypOnly')}
            </Text>
          ) : null}
        </Card>

        <Card>
          <CardHead
                  title={t('settings.weekStartsOn')}
                  icon={<CalendarDays size={17} />}
                  tone="accent"
                />
          <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
            {(['0', '1', '6'] as const).map((value) => (
              <Pill
                key={value}
                label={
                  value === '0'
                    ? t('settings.sunday')
                    : value === '1'
                      ? t('settings.monday')
                      : t('settings.saturday')
                }
                active={weekStartsOn === value}
                onPress={() => void handleWeekStartChange(value)}
              />
            ))}
          </View>
        </Card>

        <Card>
          <CardHead
                  title={t('settings.deviceSecurity')}
                  icon={<ShieldCheck size={17} />}
                  tone="success"
                />
          {switchRow(
            t('settings.biometricsLabel'),
            t('settings.biometricsDesc'),
            biometricsEnabled,
            (next) => void handleBiometricToggle(next)
          )}
          {switchRow(
            t('settings.notificationsLabel'),
            t('settings.notificationsDesc'),
            notificationsEnabled,
            (next) => void handleNotificationToggle(next)
          )}
        </Card>

        <Card>
          <CardHead
                  title={t('settings.dataOwnership')}
                  icon={<Database size={17} />}
                  tone="accent"
                />
          <Text style={{ color: home.textMuted, fontSize: 11.5, marginBottom: 10, textAlign }}>
            {t('settings.dataOwnershipDesc')}
          </Text>
          <Button label={t('settings.exportData')} variant="secondary" onPress={() => void handleDataExport()} />
          {exportMessage ? (
            <Text style={{ color: home.success, fontSize: 12, marginTop: 8, textAlign }}>
              {exportMessage}
            </Text>
          ) : null}
        </Card>

        <Card>
          <CardHead
                  title={t('settings.dangerZone')}
                  icon={<AlertTriangle size={17} />}
                  tone="danger"
                />
          <Text style={{ color: home.textMuted, fontSize: 11.5, marginBottom: 10, textAlign }}>
            {t('settings.dangerZoneDesc')}
          </Text>
          <Button
            label={t('settings.deleteAccount')}
            variant="danger"
            onPress={() => {
              setWipeConfirmationInput('');
              setWipeError('');
              setWipeOpen(true);
            }}
          />
        </Card>
      </ScrollView>

      {/* Account wipe (FR-DATA-003): typed confirmation, and the only place the
          account can be destroyed. */}
      <Sheet
        open={wipeOpen}
        onClose={() => setWipeOpen(false)}
        title={t('settings.wipeConfirmTitle')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setWipeOpen(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t('settings.wipeConfirmButton')}
                variant="danger"
                disabled={isWiping}
                onPress={() => void handleAccountWipe()}
              />
            </View>
          </>
        }
      >
        <Text style={{ color: home.danger, fontSize: 13, fontWeight: '600', lineHeight: 19, textAlign }}>
          {t('settings.wipeConfirmWarning')}
        </Text>
        <Text style={{ color: home.textSecondary, fontSize: 12, textAlign }}>
          {t('settings.wipeConfirmInputPrompt')}
        </Text>
        <Field label="DELETE_ACCOUNT">
          <TextField
            value={wipeConfirmationInput}
            onChangeText={setWipeConfirmationInput}
            placeholder="DELETE_ACCOUNT"
            autoCapitalize="characters"
          />
        </Field>
        {wipeError ? <Text style={{ color: home.danger, fontSize: 12 }}>{wipeError}</Text> : null}
      </Sheet>
    </Screen>
  );
}
