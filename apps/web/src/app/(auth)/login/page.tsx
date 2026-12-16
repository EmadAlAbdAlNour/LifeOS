'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';
import { useToast } from '@/components/ui/toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

function LoginFormContent() {
  const { t } = useTranslation();
  const { user, isLoading, login } = useAuth();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('from') || '/';

  // Navigating with the client router after sign-in landed back on /login:
  // the router cache still held the pre-auth redirect it had prefetched for
  // the target route, so the push was answered from cache instead of the
  // server. A document load goes through the proxy with the new cookie.
  React.useEffect(() => {
    if (!isLoading && user) {
      window.location.replace(redirectTo);
    }
  }, [isLoading, user, redirectTo]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError('');
    setFieldErrors({});

    // Client-side quick checks
    const errors: Record<string, string> = {};
    if (!email.trim()) {
      errors.email = t('auth.emailRequired');
    }
    if (!password) {
      errors.password = t('auth.passwordRequired');
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      showToast({
        type: 'success',
        title: t('auth.loginSuccess'),
      });
      // Navigation happens once, in the effect above, when `user` is set.
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.loginFailed');
      setGeneralError(msg);
      showToast({
        type: 'error',
        title: t('auth.loginFailed'),
        message: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card elevation="elevated" style={{ width: '100%' }}>
      <CardHeader>
        <CardTitle as="h1" style={{ textAlign: 'center' }}>{t('auth.login')}</CardTitle>
        <CardDescription style={{ textAlign: 'center' }}>
          {t('auth.loginSubtitle')}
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
            id="login-email"
            type="email"
            label={t('auth.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            autoComplete="email"
            required
            autoFocus
          />

          <Input
            id="login-password"
            type="password"
            label={t('auth.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            autoComplete="current-password"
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
            {t('auth.loginButton')}
          </Button>

          <div
            style={{
              textAlign: 'center',
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
            }}
          >
            {t('auth.dontHaveAccount')}{' '}
            <Link
              href="/register"
              style={{
                color: 'var(--color-accent-primary)',
                fontWeight: 'var(--font-weight-medium)',
                textDecoration: 'none',
              }}
            >
              {t('auth.register')}
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
