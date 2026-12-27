// Life OS Mobile — Goal detail: roadmap (milestones, projects, habits,
// savings, target date), linked-habit consistency, related items.

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Map, Repeat, Target } from 'lucide-react-native';
import type { GoalDto } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { connectedOf } from '../../src/lib/connected';
import { formatDate } from '../../src/lib/receipt-format';
import {
  Button,
  Card,
  CardHead,
  EmptyState,
  Loading,
  PageHead,
  Pill,
  Progress,
  Row,
  Screen,
} from '../../src/components/design';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { RelatedItems } from '../../src/components/connected/RelatedItems';
import { AreaBadge, GoalMilestones } from '../../src/components/connected/bits';

export default function GoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, locale, textAlign } = useTranslation();
  const [goal, setGoal] = useState<GoalDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setGoal(await apiClient.goals.get(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const linked = goal ? connectedOf(goal) : {};
  const linkedHabits = linked.linkedHabits ?? [];

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        {!goal && !failed ? (
          <Loading />
        ) : !goal ? (
          <Card>
            <EmptyState title={t('connected.detail.notFound')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : (
          <>
            <PageHead
              title={goal.title}
              icon={<Target size={20} />}
              tone="purple"
              action={
                <Button
                  label={t('connected.detail.edit')}
                  variant="secondary"
                  onPress={() =>
                    router.push(`/more/goals?focus=${goal.id}&open=${Date.now()}` as never)
                  }
                />
              }
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Pill label={goal.status} />
              {goal.category ? <Pill label={goal.category} /> : null}
              <AreaBadge area={linked.area} />
            </View>

            <Card label={t('connected.detail.fields')}>
              <CardHead title={t('connected.detail.fields')} icon={<Target size={16} />} tone="purple" />
              {goal.description ? (
                <Text style={{ color: home.textPrimary, fontSize: 13.5, lineHeight: 20, textAlign }}>
                  {goal.description}
                </Text>
              ) : null}
              <Row
                first={!goal.description}
                title={t('connected.detail.targetDate')}
                meta={goal.targetDate ? formatDate(goal.targetDate, locale) : '—'}
              />
              {goal.currentValue !== null && goal.currentValue !== undefined ? (
                <Row
                  title={t('connected.detail.progress')}
                  meta={`${goal.currentValue}${goal.targetValue !== null && goal.targetValue !== undefined ? ` / ${goal.targetValue}` : ''}${goal.unit ? ` ${goal.unit}` : ''}`}
                />
              ) : null}
              <View style={{ gap: 6, marginTop: 10 }}>
                <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>
                  {Math.round(goal.progressPercentage)}%
                </Text>
                <Progress value={goal.progressPercentage} />
              </View>
            </Card>

            <Card label={t('connected.detail.roadmap')}>
              <CardHead title={t('connected.detail.roadmap')} icon={<Map size={16} />} tone="purple" />
              <Text style={{ color: home.textMuted, fontSize: 11.5, fontWeight: '700', textAlign }}>
                {t('connected.milestone.title')}
              </Text>
              <GoalMilestones
                goalId={goal.id}
                milestones={(goal.milestones ?? []) as never}
                onChanged={() => {
                  setRefreshKey((key) => key + 1);
                  void load();
                }}
              />
              <Row
                title={t('connected.detail.targetDate')}
                meta={goal.targetDate ? formatDate(goal.targetDate, locale) : '—'}
              />
            </Card>

            {linkedHabits.length > 0 ? (
              <Card label={t('connected.detail.linkedHabits')}>
                <CardHead title={t('connected.detail.linkedHabits')} icon={<Repeat size={16} />} tone="success" />
                {linkedHabits.map((habit, index) => (
                  <Row
                    key={habit.id}
                    first={index === 0}
                    title={habit.title}
                    meta={
                      habit.consistency30d === null
                        ? t('connected.detail.consistencyUnknown')
                        : t('connected.detail.consistency', { count: Math.round(habit.consistency30d) })
                    }
                    onOpen={() => router.push(`/habit/${habit.id}` as never)}
                  />
                ))}
              </Card>
            ) : null}

            <RelatedItems
              entityType="goal"
              entityId={goal.id}
              refreshKey={refreshKey}
              onChanged={() => void load()}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
