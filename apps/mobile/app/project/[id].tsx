// Life OS Mobile — Project detail: fields, timeline, per-currency spend, related.

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarRange, FolderKanban, Wallet } from 'lucide-react-native';
import type { ProjectDto, TaskDto } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { connectedOf, formatMoney } from '../../src/lib/connected';
import { enumLabel, PROJECT_STATUS_KEYS } from '../../src/lib/enums';
import { formatDate } from '../../src/lib/receipt-format';
import {
  Button,
  Card,
  CardHead,
  EmptyState,
  Figure,
  Loading,
  PageHead,
  Pill,
  Progress,
  Row,
  Screen,
} from '../../src/components/design';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { RelatedItems } from '../../src/components/connected/RelatedItems';
import { AreaBadge } from '../../src/components/connected/bits';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, locale, textAlign, rowDirection } = useTranslation();
  const [project, setProject] = useState<ProjectDto | null>(null);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [failed, setFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const loaded = await apiClient.projects.get(id);
      setProject(loaded);
      setFailed(false);
      try {
        setTasks(await apiClient.tasks.list({ projectId: id, limit: 100 } as never));
      } catch {
        setTasks([]);
      }
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const linked = project ? connectedOf(project) : {};
  const spend = linked.spendByCurrency ?? [];

  const timeline = project
    ? [
        ...(project.milestones ?? []).map((milestone) => ({
          key: `milestone-${milestone.id}`,
          date: milestone.targetDate ? String(milestone.targetDate).slice(0, 10) : null,
          title: milestone.title,
          meta: t('connected.entity.milestone'),
          route: null as string | null,
        })),
        ...tasks.map((task) => ({
          key: `task-${task.id}`,
          date: task.dueDate ? String(task.dueDate).slice(0, 10) : null,
          title: task.title,
          meta: t('connected.entity.task'),
          route: `/task/${task.id}`,
        })),
      ].sort((a, b) => String(a.date ?? '9999').localeCompare(String(b.date ?? '9999')))
    : [];

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        {!project && !failed ? (
          <Loading />
        ) : !project ? (
          <Card>
            <EmptyState title={t('connected.detail.notFound')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : (
          <>
            <PageHead
              title={project.name}
              icon={<FolderKanban size={20} />}
              tone="warning"
              action={
                <Button
                  label={t('connected.detail.edit')}
                  variant="secondary"
                  onPress={() =>
                    router.push(`/more/projects?focus=${project.id}&open=${Date.now()}` as never)
                  }
                />
              }
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Pill label={enumLabel(t, project.status, PROJECT_STATUS_KEYS)} />
              <AreaBadge area={linked.area} />
              {linked.goal ? <Pill label={linked.goal.title} /> : null}
            </View>

            <Card label={t('connected.detail.fields')}>
              <CardHead title={t('connected.detail.fields')} icon={<FolderKanban size={16} />} tone="warning" />
              {project.description ? (
                <Text style={{ color: home.textPrimary, fontSize: 13.5, lineHeight: 20, textAlign }}>
                  {project.description}
                </Text>
              ) : null}
              <Row
                first={!project.description}
                title={t('connected.detail.targetDate')}
                meta={project.targetDate ? formatDate(project.targetDate, locale) : '—'}
              />
              <Row title={t('connected.link.goal')} meta={linked.goal?.title ?? t('connected.picker.none')} />
              <View style={{ gap: 6, marginTop: 10 }}>
                <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>
                  {t('connected.detail.progress')} · {Math.round(project.progressPercentage)}%
                </Text>
                <Progress value={project.progressPercentage} />
              </View>
            </Card>

            <Card label={t('connected.detail.timeline')}>
              <CardHead title={t('connected.detail.timeline')} icon={<CalendarRange size={16} />} tone="purple" />
              {timeline.length === 0 ? (
                <EmptyState title={t('connected.milestone.empty')} />
              ) : (
                timeline.map((entry, index) => (
                  <Row
                    key={entry.key}
                    first={index === 0}
                    title={entry.title}
                    meta={[entry.meta, entry.date ? formatDate(entry.date, locale) : null]
                      .filter(Boolean)
                      .join(' · ')}
                    onOpen={entry.route ? () => router.push(entry.route as never) : undefined}
                  />
                ))
              )}
            </Card>

            {spend.length > 0 ? (
              <Card label={t('connected.detail.spend')}>
                <CardHead title={t('connected.detail.spend')} icon={<Wallet size={16} />} tone="teal" />
                {spend.map((row) => (
                  <View key={row.currency} style={{ gap: 6, marginTop: 8 }}>
                    <Text style={{ color: home.textMuted, fontSize: 11.5, fontWeight: '700', textAlign }}>
                      {row.currency}
                    </Text>
                    <View style={{ flexDirection: rowDirection, justifyContent: 'space-between', gap: 10 }}>
                      <Figure label={t('connected.detail.income')} value={formatMoney(row.incomeTotal, row.currency, locale)} />
                      <Figure label={t('connected.detail.expense')} value={formatMoney(row.expenseTotal, row.currency, locale)} />
                      <Figure label={t('connected.detail.net')} value={formatMoney(row.netTotal, row.currency, locale)} />
                    </View>
                  </View>
                ))}
              </Card>
            ) : null}

            <RelatedItems
              entityType="project"
              entityId={project.id}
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
