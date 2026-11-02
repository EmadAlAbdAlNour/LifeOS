// Life OS Mobile — Settings Screen
// Standards: FR-I18N-001..004, FR-THEME-001..003, FR-DATA-001, FR-DATA-003

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Switch,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import type { SupportedCurrency, ThemeMode } from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation, SupportedLocale } from '../../src/lib/i18n';
import { useAuth } from '../../src/context/auth-context';
import { apiClient } from '../../src/services/api';
import { biometricService } from '../../src/services/biometrics';
import { notificationService } from '../../src/services/notifications';
import { Card } from '../../src/components/ui/Card';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { Modal } from '../../src/components/ui/Modal';
import { Icon } from '../../src/components/ui/Icon';

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, spacing, radii, mode, setMode } = useTheme();
  const { t, locale, setLocale, textAlign, rowDirection } = useTranslation();
  const { user, logout, updatePreferences } = useAuth();

  const [defaultCurrency, setDefaultCurrency] = useState<SupportedCurrency>(
    (user?.preferences?.defaultCurrency as SupportedCurrency) || 'USD'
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

  const handleBiometricToggle = async (val: boolean) => {
    setBiometricsEnabled(val);
    await biometricService.setEnabled(val);
  };

  const handleNotificationToggle = async (val: boolean) => {
    setNotificationsEnabled(val);
    await notificationService.setEnabled(val);
  };

  const handleDataExport = async () => {
    try {
      const data = await apiClient.data.export();
      setExportSuccessMessage(
        `Export generated successfully: ${Object.keys(data).length} data domains exported.`
      );
    } catch (err: unknown) {
      setExportSuccessMessage('Export failed. Check connection.');
    }
  };

  const handleAccountWipe = async () => {
    if (wipeConfirmationInput.trim() !== 'DELETE_ACCOUNT') {
      setWipeError('Please type DELETE_ACCOUNT exactly to confirm');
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
      setWipeError(err instanceof Error ? err.message : 'Wipe failed');
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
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

        {/* Interface Language (FR-I18N-001..004) */}
        <Card>
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection, marginBottom: spacing[2] }]}>
            <Icon name="globe" size={18} color={colors.action.primary} />
            <Text
              style={[
                styles.cardTitle,
                { color: colors.text.primary, marginStart: spacing[2] },
              ]}
            >
              {t('language.title')}
            </Text>
          </View>
          <SegmentedControl
            options={[
              { value: 'en', label: t('language.english') },
              { value: 'ar', label: t('language.arabic') },
            ]}
            value={locale}
            onChange={(val) => setLocale(val as SupportedLocale)}
          />
        </Card>

        {/* Theme Mode (FR-THEME-001..003) */}
        <Card>
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection, marginBottom: spacing[2] }]}>
            <Icon name="palette" size={18} color={colors.action.primary} />
            <Text
              style={[
                styles.cardTitle,
                { color: colors.text.primary, marginStart: spacing[2] },
              ]}
            >
              {t('theme.title')}
            </Text>
          </View>
          <SegmentedControl
            options={[
              { value: 'LIGHT', label: t('theme.light') },
              { value: 'DARK', label: t('theme.dark') },
              { value: 'SYSTEM', label: t('theme.system') },
            ]}
            value={mode}
            onChange={(val) => setMode(val as ThemeMode)}
          />
        </Card>

        {/* Default Wallet Currency (FR-FIN-003) */}
        <Card>
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection, marginBottom: spacing[2] }]}>
            <Icon name="dollar" size={18} color={colors.action.primary} />
            <Text
              style={[
                styles.cardTitle,
                { color: colors.text.primary, marginStart: spacing[2] },
              ]}
            >
              {t('currency.defaultCurrency')}
            </Text>
          </View>
          <SegmentedControl
            options={[
              { value: 'USD', label: 'USD ($)' },
              { value: 'EGP', label: 'EGP (E£)' },
              { value: 'SYP', label: 'New SYP (LS)' },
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
        </Card>

        {/* Device Features (Biometrics & Notifications) */}
        <Card>
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection, marginBottom: spacing[3] }]}>
            <Icon name="shield" size={18} color={colors.action.primary} />
            <Text
              style={[
                styles.cardTitle,
                { color: colors.text.primary, marginStart: spacing[2] },
              ]}
            >
              Device Security & Alerts
            </Text>
          </View>

          <View style={[styles.switchRow, { flexDirection: rowDirection, marginBottom: spacing[3] }]}>
            <View style={{ flex: 1, marginEnd: spacing[2] }}>
              <Text style={[styles.switchLabel, { color: colors.text.primary, textAlign }]}>
                Biometric App Lock
              </Text>
              <Text style={[styles.switchDesc, { color: colors.text.secondary, textAlign }]}>
                Require fingerprint or face recognition when opening Life OS
              </Text>
            </View>
            <Switch
              value={biometricsEnabled}
              onValueChange={handleBiometricToggle}
              trackColor={{ false: colors.border.default, true: colors.action.primary }}
            />
          </View>

          <View style={[styles.switchRow, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1, marginEnd: spacing[2] }}>
              <Text style={[styles.switchLabel, { color: colors.text.primary, textAlign }]}>
                Daily Android Reminders
              </Text>
              <Text style={[styles.switchDesc, { color: colors.text.secondary, textAlign }]}>
                Receive scheduled morning planning and evening habit check-in notifications
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleNotificationToggle}
              trackColor={{ false: colors.border.default, true: colors.action.primary }}
            />
          </View>
        </Card>

        {/* Data Ownership & Full Export (FR-DATA-001) */}
        <Card>
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection, marginBottom: spacing[1] }]}>
            <Icon name="archive" size={18} color={colors.action.primary} />
            <Text
              style={[
                styles.cardTitle,
                { color: colors.text.primary, marginStart: spacing[2] },
              ]}
            >
              {t('settings.dataOwnership')}
            </Text>
          </View>
          <Text
            style={[
              styles.switchDesc,
              { color: colors.text.secondary, textAlign, marginBottom: spacing[3] },
            ]}
          >
            {t('settings.dataOwnershipDesc')}
          </Text>
          <Button variant="secondary" size="md" onPress={handleDataExport}>
            <Icon name="download" size={16} color={colors.text.primary} />
            <Text style={{ marginStart: 8, color: colors.text.primary, fontWeight: '600' }}>
              {t('settings.exportData')}
            </Text>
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
        </Card>

        {/* Danger Zone: Account & Data Erasure (FR-DATA-003) */}
        <Card
          style={[
            styles.dangerCard,
            { borderColor: colors.feedback.error, borderWidth: 1 },
          ]}
        >
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection, marginBottom: spacing[1] }]}>
            <Icon name="alertTriangle" size={18} color={colors.feedback.error} />
            <Text
              style={[
                styles.cardTitle,
                { color: colors.feedback.error, marginStart: spacing[2] },
              ]}
            >
              {t('settings.dangerZone')}
            </Text>
          </View>
          <Text
            style={[
              styles.switchDesc,
              { color: colors.text.secondary, textAlign, marginBottom: spacing[3] },
            ]}
          >
            {t('settings.dangerZoneDesc')}
          </Text>
          <Button
            variant="danger"
            size="md"
            onPress={() => setWipeModalVisible(true)}
          >
            <Icon name="trash" size={16} color="#FFFFFF" />
            <Text style={{ marginStart: 8, color: '#FFFFFF', fontWeight: '600' }}>
              {t('settings.deleteAccount')}
            </Text>
          </Button>
        </Card>

        {/* Logout */}
        <Button
          variant="outline"
          size="lg"
          onPress={handleLogout}
          style={{ marginTop: spacing[3], marginBottom: spacing[6] }}
        >
          <Icon name="logout" size={18} color={colors.text.primary} />
          <Text style={{ marginStart: 8, color: colors.text.primary, fontWeight: '600' }}>
            {t('nav.logout')}
          </Text>
        </Button>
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
  cardHeaderRow: {
    alignItems: 'center',
  },
  cardTitle: {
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
  dangerCard: {
    marginTop: 8,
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
