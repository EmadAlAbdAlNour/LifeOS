'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';
import { useToast } from '@/components/ui/toast';
import { Button, Card, Field, TextInput } from '@/components/design';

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
      <Card className="ui-auth-card">
        <div className="ui-auth-head">
          <h1 className="ui-auth-title">{t('auth.registerSuccess')}</h1>
          <p className="ui-auth-sub">{t('auth.registerSuccessDesc')}</p>
        </div>
        <Button onClick={() => window.location.assign('/')} className="ui-button--block">
          {t('auth.continueToDashboard')}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="ui-auth-card">
      <div className="ui-auth-head">
        <h1 className="ui-auth-title">{t('auth.register')}</h1>
        <p className="ui-auth-sub">{t('auth.registerSubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="ui-form">
        {generalError ? (
          <p className="ui-danger-note" role="alert">
            {generalError}
          </p>
        ) : null}

        <Field label={t('auth.name')} htmlFor="register-name">
          <TextInput
            id="register-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            autoFocus
          />
        </Field>

        <Field label={t('auth.email')} htmlFor="register-email">
          <TextInput
            id="register-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email ? <span className="ui-field-error">{fieldErrors.email}</span> : null}
        </Field>

        <Field label={t('auth.password')} htmlFor="register-password">
          <TextInput
            id="register-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            aria-invalid={Boolean(fieldErrors.password)}
          />
          {fieldErrors.password ? (
            <span className="ui-field-error">{fieldErrors.password}</span>
          ) : (
            <span className="ui-field-hint">{t('auth.passwordHint')}</span>
          )}
        </Field>

        <Field label={t('auth.confirmPassword')} htmlFor="register-confirm-password">
          <TextInput
            id="register-confirm-password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
          />
          {fieldErrors.confirmPassword ? (
            <span className="ui-field-error">{fieldErrors.confirmPassword}</span>
          ) : null}
        </Field>

        <Button type="submit" disabled={isSubmitting} className="ui-button--block">
          {t('auth.registerButton')}
        </Button>

        <p className="ui-auth-alt">
          {t('auth.alreadyHaveAccount')} <Link href="/login">{t('auth.login')}</Link>
        </p>
      </form>
    </Card>
  );
}
