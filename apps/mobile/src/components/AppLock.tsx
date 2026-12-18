// Life OS Mobile — the app lock
// Standards: NFR-SEC-002, FR-DATA-002
//
// When the app lock is on, the app opens behind a cover that only a successful
// device unlock takes away. The cover sits over the screens rather than replacing
// them, so the page the user left is still there when they come back.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useTranslation } from '../lib/i18n';
import { storage } from '../services/storage';
import { biometricService, onAppLockChanged } from '../services/biometrics';
import { Icon } from './ui/Icon';
import { Button } from './ui/Button';
import { lockIsShowing, shouldCloseSession, unlockOutcome } from '../lib/app-lock';

export function AppLock() {
  const { colors, spacing, radii } = useTheme();
  const { t, textAlign } = useTranslation();
  const insets = useSafeAreaInsets();

  const [enabled, setEnabled] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    void storage.getBiometricEnabled().then((on) => {
      if (!mounted.current) return;
      setEnabled(on);
      // A launch with the lock on starts closed; otherwise the app is already open.
      setSessionOpen(!on);
    });
    const unsubscribe = onAppLockChanged((on) => {
      if (!mounted.current) return;
      setEnabled(on);
      // Turning the lock on does not close the session the user is already in;
      // the next time the app leaves the foreground, it closes.
      if (!on) setSessionOpen(true);
    });
    return () => {
      mounted.current = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (shouldCloseSession(next) && enabled) setSessionOpen(false);
    });
    return () => subscription.remove();
  }, [enabled]);

  const attemptUnlock = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await biometricService.authenticateWithResult(t('settings.biometricsPrompt'));
      const outcome = unlockOutcome(result);
      if (outcome === 'unlock') {
        setSessionOpen(true);
      } else if (outcome === 'unlock-and-turn-off') {
        // The device cannot authenticate any more. Opening the app and turning
        // the lock off is better than holding the user out of their own data.
        await biometricService.setEnabled(false);
        setEnabled(false);
        setSessionOpen(true);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [busy, t]);

  const showing = lockIsShowing(enabled, sessionOpen);

  // Ask as soon as the cover appears, so the usual way in is the device prompt.
  useEffect(() => {
    if (!showing) return;
    void attemptUnlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);

  if (!showing) return null;

  return (
    <View
      style={[
        styles.cover,
        {
          backgroundColor: colors.bg.canvas,
          paddingTop: insets.top + spacing[8],
          paddingBottom: insets.bottom + spacing[6],
          paddingHorizontal: spacing[6],
        },
      ]}
    >
      <View
        style={[
          styles.badge,
          { backgroundColor: colors.bg.surfaceRaised, borderRadius: radii.full },
        ]}
      >
        <Icon name="lock" size={22} color={colors.text.secondary} />
      </View>
      <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
        {t('settings.appLocked')}
      </Text>
      <Text style={[styles.desc, { color: colors.text.secondary, textAlign }]}>
        {t('settings.appLockedDesc')}
      </Text>
      <Pressable onPress={() => void attemptUnlock()} disabled={busy} accessibilityRole="button">
        <View style={{ marginTop: spacing[6], minWidth: 200 }}>
          <Button variant="primary" size="lg" onPress={() => void attemptUnlock()} loading={busy}>
            {t('settings.unlock')}
          </Button>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  desc: {
    fontSize: 14,
  },
});
