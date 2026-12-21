// Life OS Mobile — writes the server refused
// Standards: FR-DATA-002, NFR-ERR-001
//
// A queued write that the server rejected is not a log line: it is something
// the person wrote that did not land. It stays on the screen where it was
// made, with what it was and what the server said, until he retries it or
// discards it. Nothing here retries silently and nothing disappears on its own.

import React, { useCallback, useEffect, useState } from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { Button } from './Button';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import {
  failedWrites,
  failedForNamespace,
  retryFailedWrite,
  discardFailedWrite,
  type FailedWrite,
} from '../../services/offline';
import { apiClient } from '../../services/api';

export interface FailedWritesProps {
  /** Only the writes whose call path starts with this, e.g. 'transactions'. */
  namespace: string;
  style?: StyleProp<ViewStyle>;
}

export function FailedWrites({ namespace, style }: FailedWritesProps) {
  const { home } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();
  const [rows, setRows] = useState<FailedWrite[]>([]);

  const refresh = useCallback(() => {
    void failedWrites().then((all) => setRows(failedForNamespace(all, namespace)));
  }, [namespace]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (rows.length === 0) return null;

  const runner = async (path: string, args: readonly unknown[]) => {
    const [ns, method] = path.split('.');
    const target = (apiClient as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>)[ns];
    await target[method](...args);
  };

  return (
    <View style={[{ gap: 8 }, style]}>
      {rows.map((write) => (
        <View
          key={write.id}
          style={{
            backgroundColor: home.card,
            borderWidth: 1,
            borderColor: home.danger,
            borderRadius: 14,
            padding: 12,
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: home.danger, textAlign }}>
            {t('offline.writeFailed')}
          </Text>
          <Text style={{ fontSize: 11.5, color: home.textSecondary, textAlign }}>
            {t('offline.writeFailedBody')}
          </Text>
          <View style={{ flexDirection: rowDirection, gap: 8 }}>
            <Button
              onPress={() => {
                void retryFailedWrite(write.id, runner).then(refresh);
              }}
            >
              {t('common.retry')}
            </Button>
            <Button
              variant="secondary"
              onPress={() => {
                void discardFailedWrite(write.id).then(refresh);
              }}
            >
              {t('offline.discard')}
            </Button>
          </View>
        </View>
      ))}
    </View>
  );
}
