// Life OS Mobile — Settings Screen
// Standards: FR-I18N-001..004, FR-THEME-001..003, FR-DATA-001, FR-DATA-003

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import type { SupportedCurrency, ThemeMode } from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation, SupportedLocale } from '../src/lib/i18n';
import { useAuth } from '../src/context/auth-context';
import { apiClient } from '../src/services/api';
import { biometricService } from '../src/services/biometrics';
import { notificationService } from '../src/services/notifications';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { Modal } from '../src/components/ui/Modal';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, spacing, mode, setMode } = useTheme();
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

  // Data Export & Account Wipe modals
  const [exportSuccessMessage, setExportSuccessMessage] = useState('');
  const [wipeModalVisible, setWipeModalVisible] = useState(false);
  const [wipeConfirmationInput, setWipeConfirmationInput] = useState('');
  const [isWiping, setIsWiping] = useState(false);
  const [wipeError, setWipeError] = useState('');

  useEffect(() => {
    biometricService.checkAvailability().then((s) => setBiometricsEnabled(s.isEnabled));
    notificationService.isEnabled().then((en) => setNotificationsEnabled(en));
  }, []);

  const handleCurrencyChange = async (curr: SupportedCurrency) => {
    setDefaultCurrency(curr);
    await updatePreferences({ defaultCurrency: curr });
  };

  const handleWeekStartChange = async (value: '0' | '1' | '6') => {
    setWeekStartsOn(value);
    await updatePreferences({ weekStartsOn: Number(value) as 0 | 1 | 6 });
  };

  // The switch is the app lock. Turning it on is only honest if this device can
  // actually authenticate, so it checks the hardware, asks for one unlock to
  // prove it works, and only then stores the setting.
  const handleBiometricToggle = async (val: boolean) => {
    if (!val) {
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
  const handleNotificationToggle = async (val: boolean) => {
    if (!val) {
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
    setExportSuccessMessage('');
    try {
      const data = await apiClient.data.export();
      const json = JSON.stringify(data, null, 2);
      const result = await Share.share({
        title: t('settings.exportData'),
        message: json,
      });
      if (result.action === Share.sharedAction) {
        setExportSuccessMessage(t('settings.exportSuccess'));
      }
    } catch {
      setExportSuccessMessage(t('settings.exportFailed'));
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
      setWipeModalVisible(false);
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

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader />
      <ScrollView contentContainerStyle={[styles.content, { padding: spacing[4], paddingBottom: 80 }]}>
        {/* Header */}
        <View style={[styles.header, { marginBottom: spacing[4] }]}>
          <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
            {t('settings.title')}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.text.secondary, textAlign, marginTop: 2 },
            ]}
          >
            {t('settings.subtitle')}
          </Text>
        </View>

        {/* The decisions are the page: a rule, a small heading, its controls.
            No card per setting, and the only colour on the screen is the
            danger rule at the bottom. */}
        {/* Who is signed in, with the way out beside it. Neither client used to
            name the account, and Log Out sat below the fold at the bottom. */}
        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[2] }]}>
            {t('settings.account')}
          </Text>
          <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: spacing[3] }}>
            <View style={{ flex: 1 }}>
              {user?.name ? (
                <Text style={[styles.switchLabel, { color: colors.text.primary, textAlign }]} numberOfLines={1}>
                  {user.name}
                </Text>
              ) : null}
              <Text style={[styles.switchDesc, { color: colors.text.secondary, textAlign }]} numberOfLines={1}>
                {user?.email ?? ''}
              </Text>
            </View>
            <Button variant="outline" size="sm" onPress={handleLogout}>
              {t('nav.logout')}
            </Button>
          </View>
        </View>

        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[3] }]}>
            {t('language.title')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'en', label: t('language.english') },
              { value: 'ar', label: t('language.arabic') },
            ]}
            value={locale}
            onChange={(val) => setLocale(val as SupportedLocale)}
          />
        </View>

        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[3] }]}>
            {t('theme.title')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'LIGHT', label: t('theme.light') },
              { value: 'DARK', label: t('theme.dark') },
              { value: 'SYSTEM', label: t('theme.system') },
            ]}
            value={mode}
            onChange={(val) => setMode(val as ThemeMode)}
          />
        </View>

        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[3] }]}>
            {t('currency.defaultCurrency')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'USD', label: t('currency.usd') },
              { value: 'EGP', label: t('currency.egp') },
              { value: 'SYP', label: t('currency.syp') },
            ]}
            value={defaultCurrency}
            onChange={(val) => handleCurrencyChange(val as SupportedCurrency)}
          />
          <Text
            style={[
              styles.helperText,
              { color: colors.text.tertiary, textAlign, marginTop: spacing[2] },
            ]}
          >
            {t('currency.newSypOnly')}
          </Text>
        </View>

        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[3] }]}>
            {t('settings.weekStartsOn')}
          </Text>
          <SegmentedControl
            options={[
              { value: '0', label: t('settings.sunday') },
              { value: '1', label: t('settings.monday') },
              { value: '6', label: t('settings.saturday') },
            ]}
            value={weekStartsOn}
            onChange={(val) => handleWeekStartChange(val as '0' | '1' | '6')}
          />
        </View>

        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[3] }]}>
            {t('settings.deviceSecurity')}
          </Text>

          <View style={[styles.switchRow, { flexDirection: rowDirection, marginBottom: spacing[3] }]}>
            <View style={{ flex: 1, marginEnd: spacing[2] }}>
              <Text style={[styles.switchLabel, { color: colors.text.primary, textAlign }]}>
                {t('settings.biometricsLabel')}
              </Text>
              <Text style={[styles.switchDesc, { color: colors.text.secondary, textAlign }]}>
                {t('settings.biometricsDesc')}
              </Text>
            </View>
            <Switch
              value={biometricsEnabled}
              onValueChange={handleBiometricToggle}
              accessibilityLabel={t('settings.biometricsLabel')}
              trackColor={{ false: colors.border.default, true: colors.action.primary }}
            />
          </View>

          <View style={[styles.switchRow, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1, marginEnd: spacing[2] }}>
              <Text style={[styles.switchLabel, { color: colors.text.primary, textAlign }]}>
                {t('settings.notificationsLabel')}
              </Text>
              <Text style={[styles.switchDesc, { color: colors.text.secondary, textAlign }]}>
                {t('settings.notificationsDesc')}
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleNotificationToggle}
              accessibilityLabel={t('settings.notificationsLabel')}
              trackColor={{ false: colors.border.default, true: colors.action.primary }}
            />
          </View>
        </View>

        <View style={[styles.section, { borderTopColor: colors.border.subtle, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, marginBottom: spacing[2] }]}>
            {t('settings.dataOwnership')}
          </Text>
          <Text
            style={[
              styles.switchDesc,
              { color: colors.text.secondary, textAlign, marginBottom: spacing[3] },
            ]}
          >
            {t('settings.dataOwnershipDesc')}
          </Text>
          <Button variant="secondary" size="md" onPress={handleDataExport}>
            {t('settings.exportData')}
          </Button>
          {exportSuccessMessage ? (
            <Text
              style={[
                styles.successText,
                { color: colors.feedback.success, textAlign, marginTop: spacing[2] },
              ]}
            >
              {exportSuccessMessage}
            </Text>
          ) : null}
        </View>

        <View style={[styles.section, { borderTopColor: colors.feedback.error, paddingTop: spacing[4] }]}>
          <Text style={[styles.sectionTitle, { color: colors.feedback.error, textAlign, marginBottom: spacing[2] }]}>
            {t('settings.dangerZone')}
          </Text>
          <Text
            style={[
              styles.switchDesc,
              { color: colors.text.secondary, textAlign, marginBottom: spacing[3] },
            ]}
          >
            {t('settings.dangerZoneDesc')}
          </Text>
          <Button variant="danger" size="md" onPress={() => setWipeModalVisible(true)}>
            {t('settings.deleteAccount')}
          </Button>
        </View>

      </ScrollView>

      {/* Account Wipe Confirmation Modal (FR-DATA-003) */}
      <Modal
        visible={wipeModalVisible}
        onClose={() => setWipeModalVisible(false)}
        title={t('settings.wipeConfirmTitle')}
      >
        <Text
          style={[
            styles.warningText,
            { color: colors.feedback.error, textAlign, marginBottom: spacing[2] },
          ]}
        >
          {t('settings.wipeConfirmWarning')}
        </Text>
        <Text
          style={[
            styles.promptText,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[3] },
          ]}
        >
          {t('settings.wipeConfirmInputPrompt')}
        </Text>

        <Input
          placeholder="DELETE_ACCOUNT"
          value={wipeConfirmationInput}
          onChangeText={setWipeConfirmationInput}
          autoCapitalize="characters"
          error={wipeError}
        />

        <Button
          variant="danger"
          size="lg"
          onPress={handleAccountWipe}
          loading={isWiping}
          style={{ marginTop: spacing[3] }}
        >
          {t('settings.wipeConfirmButton')}
        </Button>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    marginTop: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
  },
  section: {
    borderTopWidth: 1,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  helperText: {
    fontSize: 12,
  },
  switchRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  switchDesc: {
    fontSize: 13,
    marginTop: 2,
  },
  successText: {
    fontSize: 13,
    fontWeight: '500',
  },
  warningText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  promptText: {
    fontSize: 13,
  },
});
