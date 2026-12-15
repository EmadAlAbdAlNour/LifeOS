'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth/auth-context';
import { apiClient } from '@/lib/api';
import { formatCurrencyLabel, SUPPORTED_CURRENCIES, type SupportedCurrency, type ThemeMode, type Locale } from '@lifeos/contracts';
type WeekStartsOn = 0 | 1 | 6;
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { AlertTriangle } from 'lucide-react';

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
  const [prefWeekStart, setPrefWeekStart] = useState<WeekStartsOn>(user?.preferences?.weekStartsOn ?? 0);
  const [prefTimezone, setPrefTimezone] = useState(user?.preferences?.timezone ?? 'UTC');
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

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
        timezone: prefTimezone.trim() || 'UTC',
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
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)', maxWidth: '800px' }}>
      {/* Header */}
      <div>
        <h1
          style={{
            fontSize: 'var(--font-size-2xl)',
            fontWeight: 'var(--font-weight-bold)',
            letterSpacing: '-0.02em',
            color: 'var(--color-text-primary)',
          }}
        >
          {t('settings.title')}
        </h1>
        <p
          style={{
            fontSize: 'var(--font-size-sm)',
            color: 'var(--color-text-secondary)',
            marginTop: 'var(--space-1)',
          }}
        >
          {t('settings.subtitle')}
        </p>
      </div>

      {/* User Preferences Card */}
      <Card>
        <CardHeader>
          <CardTitle>{t('settings.preferences')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePreferences} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div className="settings-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)', marginBottom: 'var(--space-1)', color: 'var(--color-text-secondary)' }}>
                  {t('auth.email')}
                </label>
                <div style={{ padding: 'var(--space-2) var(--space-3)', backgroundColor: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-tertiary)' }}>
                  {user?.email || '—'}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)', marginBottom: 'var(--space-1)', color: 'var(--color-text-secondary)' }}>
                  {t('auth.name')}
                </label>
                <div style={{ padding: 'var(--space-2) var(--space-3)', backgroundColor: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-tertiary)' }}>
                  {user?.name || '—'}
                </div>
              </div>
            </div>

            <div className="settings-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <Select
                id="pref-locale-select"
                label={t('settings.language')}
                value={prefLocale}
                onChange={(e) => setPrefLocale(e.target.value as Locale)}
                options={[
                  { value: 'en', label: 'English (LTR)' },
                  { value: 'ar', label: 'العربية (RTL)' },
                ]}
              />

              <Select
                id="pref-theme-select"
                label={t('settings.theme')}
                value={prefTheme}
                onChange={(e) => setPrefTheme(e.target.value as ThemeMode)}
                options={[
                  { value: 'LIGHT', label: t('theme.light') },
                  { value: 'DARK', label: t('theme.dark') },
                  { value: 'SYSTEM', label: t('theme.system') },
                ]}
              />
            </div>

            <div className="settings-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-4)' }}>
              <Select
                id="pref-currency-select"
                label={t('settings.defaultCurrency')}
                value={prefCurrency}
                onChange={(e) => setPrefCurrency(e.target.value as SupportedCurrency)}
                options={SUPPORTED_CURRENCIES.map((code) => ({
                  value: code,
                  label: formatCurrencyLabel(code, locale),
                }))}
              />

              <Select
                id="pref-week-select"
                label={t('settings.weekStartsOn')}
                value={String(prefWeekStart)}
                onChange={(e) => setPrefWeekStart(Number(e.target.value) as WeekStartsOn)}
                options={[
                  { value: '0', label: 'Sunday' },
                  { value: '1', label: 'Monday' },
                  { value: '6', label: 'Saturday' },
                ]}
              />

              <Input
                id="pref-timezone-input"
                label={t('settings.timezone')}
                value={prefTimezone}
                onChange={(e) => setPrefTimezone(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-2)' }}>
              <Button type="submit" variant="primary" isLoading={isSavingPrefs}>
                {t('common.save')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Data Ownership & Export Card (FR-DATA-001, FR-DATA-002) */}
      <Card>
        <CardHeader>
          <CardTitle>{t('settings.dataOwnership')}</CardTitle>
        </CardHeader>
        <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            {t('settings.dataOwnershipDesc')}
          </p>

          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <Button variant="secondary" onClick={handleExportData} isLoading={isExporting}>
              ⬇ {t('settings.exportData')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone: Account Erasure (FR-DATA-003) */}
      <Card style={{ border: '1px solid var(--color-status-danger)', backgroundColor: 'rgba(255, 69, 58, 0.03)' }}>
        <CardHeader>
          <CardTitle style={{ color: 'var(--color-status-danger)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} />
            <span>{t('settings.dangerZone')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            {t('settings.dangerZoneDesc')}
          </p>

          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <Button
              variant="danger"
              onClick={() => {
                setWipeConfirmationInput('');
                setIsWipeModalOpen(true);
              }}
            >
              {t('settings.deleteAccount')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Account Erasure Confirmation Dialog */}
      <Dialog
        isOpen={isWipeModalOpen}
        onClose={() => setIsWipeModalOpen(false)}
        title={t('settings.wipeConfirmTitle')}
      >
        <form onSubmit={handleWipeAccount} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div
            style={{
              padding: 'var(--space-3)',
              backgroundColor: 'rgba(255, 69, 58, 0.1)',
              border: '1px solid var(--color-status-danger)',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-status-danger)',
              lineHeight: 1.5,
            }}
          >
            <strong>Warning: </strong>
            This action cannot be undone. All tasks, projects, goals, habits, transactions, budgets, savings, notes, and profile settings will be permanently wiped.
          </div>

          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-primary)' }}>
            To confirm permanent deletion, type <strong>DELETE_ACCOUNT</strong> below:
          </p>

          <Input
            id="wipe-confirmation-input"
            placeholder="DELETE_ACCOUNT"
            value={wipeConfirmationInput}
            onChange={(e) => setWipeConfirmationInput(e.target.value)}
            required
            autoFocus
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsWipeModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={wipeConfirmationInput !== 'DELETE_ACCOUNT'}
              isLoading={isWiping}
            >
              {t('settings.confirmWipeButton')}
            </Button>
          </div>
        </form>
      </Dialog>
      </div>
    </div>
  );
}
