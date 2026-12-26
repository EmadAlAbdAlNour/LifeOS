'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth/auth-context';
import { apiClient } from '@/lib/api';
import { formatCurrencyLabel, SUPPORTED_CURRENCIES, type SupportedCurrency, type ThemeMode, type Locale } from '@lifeos/contracts';
type WeekStartsOn = 0 | 1 | 6;
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  Field,
  Page,
  PageHead,
  SelectInput,
  Sheet,
  TextInput,
} from '@/components/design';
import { useToast } from '@/components/ui/toast';
import { AlertTriangle, Database, Settings, SlidersHorizontal } from 'lucide-react';

export default function SettingsPage() {
  const { t, locale, setLocale } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { user, updatePreferences, logout } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  // Preferences Form State
  const [prefLocale, setPrefLocale] = useState<Locale>(user?.preferences?.locale ?? locale);
  const [prefTheme, setPrefTheme] = useState<ThemeMode>(user?.preferences?.theme ?? theme);
  const [prefCurrency, setPrefCurrency] = useState<SupportedCurrency>(user?.preferences?.defaultCurrency ?? 'USD');
  const [prefWeekStart, setPrefWeekStart] = useState<WeekStartsOn>(user?.preferences?.weekStartsOn ?? 6);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [homeBlocks, setHomeBlocks] = useState<Record<string, boolean>>(
    () => ({ ...(user?.preferences?.homeBlocks ?? {}) })
  );

  // Data Export State
  const [isExporting, setIsExporting] = useState(false);

  // Account Wipe State
  const [isWipeModalOpen, setIsWipeModalOpen] = useState(false);
  const [wipeConfirmationInput, setWipeConfirmationInput] = useState('');
  const [isWiping, setIsWiping] = useState(false);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPrefs(true);
    try {
      await updatePreferences({
        locale: prefLocale,
        theme: prefTheme,
        defaultCurrency: prefCurrency,
        weekStartsOn: prefWeekStart,
        homeBlocks,
      });
      // Synchronize immediate UI state
      setLocale(prefLocale);
      setTheme(prefTheme);
      showToast({ type: 'success', title: t('settings.saveSuccess') });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const data = await apiClient.data.export();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `lifeos-data-export-${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast({ type: 'success', title: t('settings.exportSuccess') });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleWipeAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wipeConfirmationInput !== 'DELETE_ACCOUNT') {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: 'Must type DELETE_ACCOUNT exactly to confirm.',
      });
      return;
    }

    setIsWiping(true);
    try {
      await apiClient.data.wipe({ confirmation: 'DELETE_ACCOUNT' });
      showToast({
        type: 'info',
        title: t('settings.accountWiped'),
        message: 'All your account data has been permanently erased.',
      });
      setIsWipeModalOpen(false);
      await logout();
      router.push('/login');
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsWiping(false);
    }
  };

  return (
    <Page>
      <PageHead
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        icon={<Settings size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="teal"
      />

      <div className="ui-stack-narrow">
        <Card>
          <CardHead>
            <CardTitle icon={<SlidersHorizontal size={17} strokeWidth={1.9} aria-hidden="true" />} tone="teal">
              {t('settings.preferences')}
            </CardTitle>
          </CardHead>

          <form onSubmit={handleSavePreferences} className="ui-form">
            <div className="ui-kv-grid">
              <div className="ui-kv">
                <span className="ui-kv-label">{t('auth.email')}</span>
                <span className="ui-kv-value">{user?.email || '—'}</span>
              </div>
              <div className="ui-kv">
                <span className="ui-kv-label">{t('auth.name')}</span>
                <span className="ui-kv-value">{user?.name || '—'}</span>
              </div>
            </div>

            <div className="ui-form-grid">
              <Field label={t('settings.language')} htmlFor="pref-locale-select">
                <SelectInput
                  id="pref-locale-select"
                  value={prefLocale}
                  onChange={(e) => setPrefLocale(e.target.value as Locale)}
                  options={[
                    { value: 'en', label: 'English (LTR)' },
                    { value: 'ar', label: 'العربية (RTL)' },
                  ]}
                />
              </Field>

              <Field label={t('settings.theme')} htmlFor="pref-theme-select">
                <SelectInput
                  id="pref-theme-select"
                  value={prefTheme}
                  onChange={(e) => setPrefTheme(e.target.value as ThemeMode)}
                  options={[
                    { value: 'LIGHT', label: t('theme.light') },
                    { value: 'DARK', label: t('theme.dark') },
                    { value: 'SYSTEM', label: t('theme.system') },
                  ]}
                />
              </Field>
            </div>

            <div className="ui-form-grid">
              <Field label={t('settings.defaultCurrency')} htmlFor="pref-currency-select">
                <SelectInput
                  id="pref-currency-select"
                  value={prefCurrency}
                  onChange={(e) => setPrefCurrency(e.target.value as SupportedCurrency)}
                  options={SUPPORTED_CURRENCIES.map((code) => ({
                    value: code,
                    label: formatCurrencyLabel(code, locale),
                  }))}
                />
              </Field>

              <Field label={t('settings.weekStartsOn')} htmlFor="pref-week-select">
                <SelectInput
                  id="pref-week-select"
                  value={String(prefWeekStart)}
                  onChange={(e) => setPrefWeekStart(Number(e.target.value) as WeekStartsOn)}
                  options={[
                    { value: '0', label: t('enums.weekday.sun') },
                    { value: '1', label: t('enums.weekday.mon') },
                    { value: '6', label: t('enums.weekday.sat') },
                  ]}
                />
              </Field>
            </div>

            <Field label={t('connected.settings.title')}>
              <div className="ui-form">
                {(['counts', 'upcoming', 'financeByCurrency', 'recentActivity'] as const).map((key) => (
                  <label key={key} className="cx-check-row">
                    <input
                      type="checkbox"
                      checked={homeBlocks[key] !== false}
                      onChange={(e) => setHomeBlocks((prev) => ({ ...prev, [key]: e.target.checked }))}
                    />
                    <span>{t(`connected.settings.${key}`)}</span>
                  </label>
                ))}
              </div>
            </Field>

            <div className="ui-sheet-actions">
              <Button type="submit" disabled={isSavingPrefs}>
                {t('common.save')}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHead>
            <CardTitle icon={<Database size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">
              {t('settings.dataOwnership')}
            </CardTitle>
          </CardHead>
          <p className="ui-card-body">{t('settings.dataOwnershipDesc')}</p>
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={handleExportData} disabled={isExporting}>
              ⬇ {t('settings.exportData')}
            </Button>
          </div>
        </Card>

        <Card>
          <CardHead>
            <CardTitle icon={<AlertTriangle size={17} strokeWidth={1.9} aria-hidden="true" />} tone="danger">
              {t('settings.dangerZone')}
            </CardTitle>
          </CardHead>
          <p className="ui-card-body">{t('settings.dangerZoneDesc')}</p>
          <div className="ui-sheet-actions">
            <Button
              variant="ghost"
              className="ui-button--danger"
              onClick={() => {
                setWipeConfirmationInput('');
                setIsWipeModalOpen(true);
              }}
            >
              {t('settings.deleteAccount')}
            </Button>
          </div>
        </Card>
      </div>

      <Sheet
        open={isWipeModalOpen}
        onClose={() => setIsWipeModalOpen(false)}
        title={t('settings.wipeConfirmTitle')}
      >
        <form onSubmit={handleWipeAccount} className="ui-form">
          <p className="ui-danger-note">{t('settings.wipeConfirmWarning')}</p>
          <p className="ui-card-body">{t('settings.wipeConfirmInputPrompt')}</p>

          <Field label={t('settings.wipeConfirmInputPrompt')} htmlFor="wipe-confirmation-input">
            <TextInput
              id="wipe-confirmation-input"
              placeholder="DELETE_ACCOUNT"
              value={wipeConfirmationInput}
              onChange={(e) => setWipeConfirmationInput(e.target.value)}
              required
              autoFocus
            />
          </Field>

          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsWipeModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              className="ui-button--danger-solid"
              disabled={wipeConfirmationInput !== 'DELETE_ACCOUNT' || isWiping}
            >
              {t('settings.confirmWipeButton')}
            </Button>
          </div>
        </form>
      </Sheet>
    </Page>
  );
}
