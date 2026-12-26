// Life OS Mobile — Habit detail: trends, goal/area/replacement links, related.

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Flame, Repeat } from 'lucide-react-native';
import type { HabitWithScheduleDto } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { connectedOf } from '../../src/lib/connected';
import {
  Button,
  Card,
  CardHead,
  EmptyState,
  Figure,
  Loading,
  PageHead,
  Pill,
  Row,
  Screen,
} from '../../src/components/design';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { RelatedItems } from '../../src/components/connected/RelatedItems';
import { AreaBadge } from '../../src/components/connected/bits';

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();
  const [habit, setHabit] = useState<HabitWithScheduleDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setHabit(await apiClient.habits.get(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const linked = habit ? connectedOf(habit) : {};

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        {!habit && !failed ? (
          <Loading />
        ) : !habit ? (
          <Card>
            <EmptyState title={t('connected.detail.notFound')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : (
          <>
            <PageHead
              title={habit.title}
              icon={<Flame size={20} />}
              tone="success"
              action={
                <Button
                  label={t('connected.detail.edit')}
                  variant="secondary"
                  onPress={() =>
                    router.push(`/habits?focus=${habit.id}&open=${Date.now()}` as never)
                  }
                />
              }
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Pill label={habit.type} />
              <AreaBadge area={linked.area} />
              {linked.goal ? <Pill label={linked.goal.title} /> : null}
            </View>

            <Card label={t('connected.detail.fields')}>
              <CardHead title={t('connected.detail.fields')} icon={<Flame size={16} />} tone="success" />
              {habit.desiredOutcome ? (
                <Text style={{ color: home.textPrimary, fontSize: 13.5, lineHeight: 20, textAlign }}>
                  {habit.desiredOutcome}
                </Text>
              ) : null}
              <Row
                first={!habit.desiredOutcome}
                title={t('connected.link.goal')}
                meta={linked.goal?.title ?? t('connected.picker.none')}
                onOpen={linked.goal ? () => router.push(`/goal/${linked.goal!.id}` as never) : undefined}
              />
              <Row
                title={t('connected.link.replacement')}
                meta={habit.replacementHabit?.title ?? t('connected.picker.none')}
                onOpen={
                  habit.replacementHabit
                    ? () => router.push(`/habit/${habit.replacementHabit!.id}` as never)
                    : undefined
                }
              />
              {habit.schedule ? (
                <Row title={t('connected.calendar.kindHabit')} meta={habit.schedule.frequency} />
              ) : null}
              {habit.trends ? (
                <View style={{ flexDirection: rowDirection, justifyContent: 'space-between', gap: 10, marginTop: 12 }}>
                  <Figure label={t('habits.consistency7d')} value={`${Math.round(habit.trends.consistency7Days)}%`} />
                  <Figure label={t('habits.consistency30d')} value={`${Math.round(habit.trends.consistency30Days)}%`} />
                  <Figure label={t('habits.consistency90d')} value={`${Math.round(habit.trends.consistency90Days)}%`} />
                </View>
              ) : null}
            </Card>

            <Card label={t('connected.detail.linkedHabits')}>
              <CardHead title={t('connected.group.records')} icon={<Repeat size={16} />} tone="teal" />
              <Text style={{ color: home.textMuted, fontSize: 12, textAlign }}>
                {habit.trends
                  ? t('connected.detail.consistency', { count: Math.round(habit.trends.consistency30Days) })
                  : t('connected.detail.consistencyUnknown')}
              </Text>
            </Card>

            <RelatedItems
              entityType="habit"
              entityId={habit.id}
              refreshKey={refreshKey}
              onChanged={() => {
                setRefreshKey((key) => key + 1);
                void load();
              }}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
