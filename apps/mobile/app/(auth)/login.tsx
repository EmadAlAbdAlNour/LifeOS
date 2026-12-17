// Life OS Mobile — Login Screen
// Standards: NFR-SEC-001, NFR-SEC-002, NFR-A11Y-002, FR-I18N-004

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useAuth } from '../../src/context/auth-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';

export default function LoginScreen() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, error, clearError } = useAuth();
  const { colors, spacing, radii } = useTheme();
  const { t, textAlign, rowDirection, locale, setLocale } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState('');

  if (!isLoading && isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  const handleLogin = async () => {
    setValidationError('');
    clearError();
    if (!email.trim()) {
      setValidationError(t('auth.validation.emailRequired'));
      return;
    }
    if (!password) {
      setValidationError(t('auth.validation.passwordRequired'));
      return;
    }

    const ok = await login({ email: email.trim(), password });
    if (ok) {
      router.replace('/(tabs)');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.bg.canvas }]}
    >
      <ScrollView contentContainerStyle={[styles.content, { padding: spacing[6] }]}>
        {/* Language switch at top */}
        <View style={[styles.langRow, { flexDirection: rowDirection, marginBottom: spacing[4] }]}>
          <Button
            variant="ghost"
            size="sm"
            onPress={() => setLocale(locale === 'en' ? 'ar' : 'en')}
            accessibilityLabel={t('language.switchLanguage')}
          >
            {locale === 'en' ? 'العربية' : 'English'}
          </Button>
        </View>

        {/* Brand identity header */}
        <View style={styles.brandHeader}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.brandLogo}
            accessibilityLabel="Life OS Logo"
          />
          <Text style={[styles.brandName, { color: colors.text.primary }]}>Life OS</Text>
        </View>

        {/* Title & Subtitle */}
        <View style={[styles.header, { marginBottom: spacing[6] }]}>
          <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
            {t('auth.loginTitle')}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.text.secondary, textAlign, marginTop: spacing[1] },
            ]}
          >
            {t('auth.loginSubtitle')}
          </Text>
        </View>

        {/* Error banner */}
        {error || validationError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                borderColor: colors.feedback.error,
                borderRadius: radii.md,
                padding: spacing[3],
                marginBottom: spacing[4],
              },
            ]}
          >
            <Text style={[styles.errorText, { color: colors.feedback.error, textAlign }]}>
              {validationError || error}
            </Text>
          </View>
        ) : null}

        {/* Form */}
        <Input
          label={t('auth.email')}
          placeholder={t('auth.emailPlaceholder')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          testID="login-email"
        />

        <Input
          label={t('auth.password')}
          placeholder={t('auth.passwordPlaceholder')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          testID="login-password"
        />

        <Button
          variant="primary"
          size="lg"
          onPress={handleLogin}
          loading={isLoading}
          style={{ marginTop: spacing[3] }}
          testID="login-submit"
        >
          {t('auth.loginButton')}
        </Button>

        {/* Switch to Register */}
        <View
          style={[
            styles.footer,
            { flexDirection: rowDirection, marginTop: spacing[6], justifyContent: 'center' },
          ]}
        >
          <Text style={{ color: colors.text.secondary, marginEnd: spacing[2] }}>
            {t('auth.dontHaveAccount')}
          </Text>
          <Button
            variant="ghost"
            size="sm"
            onPress={() => router.push('/(auth)/register')}
            accessibilityLabel={t('auth.register')}
          >
            {t('auth.register')}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  langRow: {
    justifyContent: 'flex-end',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandLogo: {
    width: 64,
    height: 64,
    borderRadius: 16,
    marginBottom: 8,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  header: {
    alignItems: 'stretch',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 15,
  },
  errorBanner: {
    borderWidth: 1,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
  },
});
