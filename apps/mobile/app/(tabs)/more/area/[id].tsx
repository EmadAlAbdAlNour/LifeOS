// Life OS Mobile — Life Area overview.

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../../src/theme';
import { useTranslation } from '../../../../src/lib/i18n';
import { apiClient } from '../../../../src/services/api';
import { routeForEntity, type AreaOverview, type RelatedItem } from '../../../../src/lib/connected';
import {
  Button,
  Card,
  CardHead,
  EmptyState,
  Loading,
  PageHead,
  Row,
  Screen,
} from '../../../../src/components/design';
import { ScreenHeader } from '../../../../src/components/ui/ScreenHeader';

export default function AreaOverviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, textAlign } = useTranslation();
  const [overview, setOverview] = useState<AreaOverview | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setOverview(await apiClient.connected.areaOverview(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const section = (titleKey: string, items: readonly RelatedItem[]) =>
    items.length === 0 ? null : (
      <Card key={titleKey} label={t(titleKey)}>
        <CardHead title={t(titleKey)} icon={<Compass size={16} />} tone="teal" />
        {items.map((item, index) => {
          const route = routeForEntity(item.type, item.id);
          return (
            <Row
              key={`${item.type}-${item.id}`}
              first={index === 0}
              title={item.title}
              meta={[item.meta, item.context].filter(Boolean).join(' · ') || undefined}
              onOpen={route ? () => router.push(route as never) : undefined}
            />
          );
        })}
      </Card>
    );

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        {!overview && !failed ? (
          <Loading />
        ) : !overview ? (
          <Card>
            <EmptyState title={t('connected.detail.notFound')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : (
          <>
            <PageHead
              title={overview.area.name}
              subtitle={t('connected.areas.overview')}
              icon={<Compass size={20} />}
              tone="teal"
            />
            <Text style={{ color: home.textMuted, fontSize: 12, textAlign }}>
              {t('connected.areas.counts', { ...overview.counts })}
            </Text>
            {section('connected.areas.todayTasks', overview.todayTasks)}
            {section('connected.areas.activeGoals', overview.activeGoals)}
            {section('connected.areas.activeProjects', overview.activeProjects)}
            {section('connected.areas.habits', overview.habits)}
            {section('connected.areas.recentNotes', overview.recentNotes)}
            {overview.todayTasks.length === 0 &&
            overview.activeGoals.length === 0 &&
            overview.activeProjects.length === 0 &&
            overview.habits.length === 0 &&
            overview.recentNotes.length === 0 ? (
              <Card>
                <EmptyState title={t('connected.related.empty')} />
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
