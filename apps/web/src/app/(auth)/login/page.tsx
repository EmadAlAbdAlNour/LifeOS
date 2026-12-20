'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';
import { useToast } from '@/components/ui/toast';
import { Button, Card, Field, TextInput } from '@/components/design';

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
    <Card className="ui-auth-card">
      <div className="ui-auth-head">
        <h1 className="ui-auth-title">{t('auth.login')}</h1>
        <p className="ui-auth-sub">{t('auth.loginSubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="ui-form">
        {generalError ? (
          <p className="ui-danger-note" role="alert">
            {generalError}
          </p>
        ) : null}

        <Field label={t('auth.email')} htmlFor="login-email">
          <TextInput
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            autoFocus
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email ? <span className="ui-field-error">{fieldErrors.email}</span> : null}
        </Field>

        <Field label={t('auth.password')} htmlFor="login-password">
          <TextInput
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            aria-invalid={Boolean(fieldErrors.password)}
          />
          {fieldErrors.password ? (
            <span className="ui-field-error">{fieldErrors.password}</span>
          ) : null}
        </Field>

        <Button type="submit" disabled={isSubmitting} className="ui-button--block">
          {t('auth.loginButton')}
        </Button>

        <p className="ui-auth-alt">
          {t('auth.dontHaveAccount')} <Link href="/register">{t('auth.register')}</Link>
        </p>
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
