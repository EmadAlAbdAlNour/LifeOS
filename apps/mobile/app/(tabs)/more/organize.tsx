// Life OS Mobile — Organize: deterministic suggestions, dismissible.

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import { routeForEntity, type OrganizeResponse } from '../../../src/lib/connected';
import {
  Button,
  Card,
  CardHead,
  EmptyState,
  Loading,
  PageHead,
  Pill,
  Row,
  Screen,
} from '../../../src/components/design';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';

export default function OrganizeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, textAlign } = useTranslation();
  const [data, setData] = useState<OrganizeResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiClient.connected.organizeSuggestions());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dismiss = async (ruleId: string, entityType: string, entityId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.connected.dismissSuggestion({ ruleId, entityType, entityId });
      await load();
    } catch {
      Alert.alert(t('common.error'), t('connected.common.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const reason = (reasonKey: string, ruleId: string) => {
    const key = reasonKey || `connected.organize.reason.${ruleId}`;
    const label = t(key);
    return label === key ? t(`connected.organize.reason.${ruleId}`) : label;
  };

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        <PageHead
          title={t('connected.organize.title')}
          subtitle={t('connected.organize.subtitle')}
          icon={<Sparkles size={20} />}
          tone="purple"
        />

        {data === null && !failed ? (
          <Loading />
        ) : failed ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : data && data.total === 0 ? (
          <Card>
            <EmptyState title={t('connected.organize.emptyTitle')} description={t('connected.organize.emptyBody')} />
          </Card>
        ) : (
          (data?.groups ?? [])
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <Card key={group.ruleId} label={reason('', group.ruleId)}>
                <CardHead
                  title={`${reason('', group.ruleId)} · ${group.count}`}
                  icon={<Sparkles size={16} />}
                  tone="purple"
                />
                {group.items.map((item, index) => {
                  const route = routeForEntity(item.entityType, item.entityId);
                  return (
                    <View key={`${item.ruleId}-${item.entityType}-${item.entityId}`}>
                      <Row
                        first={index === 0}
                        title={item.title}
                        meta={[
                          t(`connected.entity.${item.entityType}`) === `connected.entity.${item.entityType}`
                            ? item.entityType
                            : t(`connected.entity.${item.entityType}`),
                          item.ageDays !== undefined
                            ? t('connected.organize.ageDays', { count: item.ageDays })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        onOpen={route ? () => router.push(route as never) : undefined}
                      />
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                        <Pill
                          label={t('connected.organize.dismiss')}
                          onPress={() => void dismiss(item.ruleId, item.entityType, item.entityId)}
                        />
                      </View>
                    </View>
                  );
                })}
                <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>
                  {reason(group.items[0]?.reasonKey ?? '', group.ruleId)}
                </Text>
              </Card>
            ))
        )}
      </ScrollView>
    </Screen>
  );
}
