'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';
import { useToast } from '@/components/ui/toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError('');
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (!email.trim()) {
      errors.email = t('auth.emailRequired');
    }
    if (!password) {
      errors.password = t('auth.passwordRequired');
    } else if (password.length < 8) {
      errors.password = t('auth.passwordLengthError');
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = t('auth.passwordMismatch');
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim() || undefined,
        email: email.trim(),
        password,
      });
      showToast({
        type: 'success',
        title: t('auth.registerSuccess'),
      });
      // Show the confirmation instead of dropping the user straight into the
      // app; the dashboard button below is a document load, so the proxy sees
      // the new session cookie.
      setIsRegistered(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.registerFailed');
      setGeneralError(msg);
      showToast({
        type: 'error',
        title: t('auth.registerFailed'),
        message: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRegistered) {
    return (
      <Card elevation="elevated" style={{ width: '100%' }}>
        <CardHeader>
          <CardTitle as="h1" style={{ textAlign: 'center' }}>
            {t('auth.registerSuccess')}
          </CardTitle>
          <CardDescription style={{ textAlign: 'center' }}>
            {t('auth.registerSuccessDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="primary"
            size="lg"
            style={{ width: '100%' }}
            onClick={() => window.location.assign('/')}
          >
            {t('auth.continueToDashboard')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card elevation="elevated" style={{ width: '100%' }}>
      <CardHeader>
        <CardTitle as="h1" style={{ textAlign: 'center' }}>{t('auth.register')}</CardTitle>
        <CardDescription style={{ textAlign: 'center' }}>
          {t('auth.registerSubtitle')}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit} noValidate>
        <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {generalError && (
            <div
              role="alert"
              style={{
                backgroundColor: 'rgba(255, 69, 58, 0.1)',
                border: '1px solid var(--color-status-danger)',
                color: 'var(--color-status-danger)',
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-md)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              {generalError}
            </div>
          )}

          <Input
            id="register-name"
            type="text"
            label={t('auth.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            autoFocus
          />

          <Input
            id="register-email"
            type="email"
            label={t('auth.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            autoComplete="email"
            required
          />

          <Input
            id="register-password"
            type="password"
            label={t('auth.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            hint={t('auth.passwordHint')}
            autoComplete="new-password"
            required
          />

          <Input
            id="register-confirm-password"
            type="password"
            label={t('auth.confirmPassword')}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
            autoComplete="new-password"
            required
          />
        </CardContent>

        <CardFooter
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
            marginTop: 'var(--space-2)',
          }}
        >
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            style={{ width: '100%' }}
          >
            {t('auth.registerButton')}
          </Button>

          <div
            style={{
              textAlign: 'center',
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
            }}
          >
            {t('auth.alreadyHaveAccount')}{' '}
            <Link
              href="/login"
              style={{
                color: 'var(--color-accent-primary)',
                fontWeight: 'var(--font-weight-medium)',
                textDecoration: 'none',
              }}
            >
              {t('auth.login')}
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
