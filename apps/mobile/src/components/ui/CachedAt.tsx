// Life OS Mobile — when this screen's numbers were taken
// Standards: NFR-ERR-001
//
// A read-through cache paints the last good copy at once. That copy is real but
// it is not current, and a screen that shows it without saying so is claiming
// today's numbers. One quiet line, in words, with the time.

import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { useTranslation } from '../../lib/i18n';

export interface CachedAtProps {
  /** ISO time of the cached copy, or null when the data is fresh. */
  cachedAt: string | null;
  style?: StyleProp<TextStyle>;
}

export function CachedAt({ cachedAt, style }: CachedAtProps) {
  const { t, locale } = useTranslation();
  if (!cachedAt) return null;
  const when = new Date(cachedAt);
  if (Number.isNaN(when.getTime())) return null;
  const time = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  } as Intl.DateTimeFormatOptions & { numberingSystem: string }).format(when);
  return (
    <Text style={[{ fontSize: 12, opacity: 0.7 }, style]} accessibilityRole="text">
      {t('common.lastUpdated', { time })}
    </Text>
  );
}
