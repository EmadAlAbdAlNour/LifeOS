// Life OS Mobile — Task detail: fields, links, checklist, related items.

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, ListChecks } from 'lucide-react-native';
import type { TaskDto } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { connectedOf } from '../../src/lib/connected';
import { enumLabel, TASK_PRIORITY_KEYS, TASK_STATUS_KEYS } from '../../src/lib/enums';
import { formatDate } from '../../src/lib/receipt-format';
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
} from '../../src/components/design';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { RelatedItems } from '../../src/components/connected/RelatedItems';
import { AreaBadge, ToggleRow } from '../../src/components/connected/bits';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, locale, textAlign } = useTranslation();
  const [task, setTask] = useState<TaskDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setTask(await apiClient.tasks.get(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (input: Record<string, unknown>) => {
    if (!task) return;
    try {
      const updated = await apiClient.tasks.update(task.id, input as never);
      setTask(updated);
      setRefreshKey((key) => key + 1);
    } catch {
      Alert.alert(t('common.error'), t('connected.common.saveFailed'));
    }
  };

  const linked = task ? connectedOf(task) : {};

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        {!task && !failed ? (
          <Loading />
        ) : !task ? (
          <Card>
            <EmptyState title={t('connected.detail.notFound')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : (
          <>
            <PageHead
              title={task.title}
              icon={<ListChecks size={20} />}
              tone="accent"
              action={
                <Button
                  label={t('connected.detail.edit')}
                  variant="secondary"
                  onPress={() =>
                    router.push(`/tasks?focus=${task.id}&open=${Date.now()}` as never)
                  }
                />
              }
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Pill label={enumLabel(t, task.status, TASK_STATUS_KEYS)} active={task.status === 'DONE'} />
              <Pill label={enumLabel(t, task.priority, TASK_PRIORITY_KEYS)} />
              <AreaBadge area={linked.area} />
              {linked.inboxAt ? <Pill label={t('connected.inbox.inInbox')} active /> : null}
            </View>

            <Card label={t('connected.detail.fields')}>
              <CardHead title={t('connected.detail.fields')} icon={<ListChecks size={16} />} tone="accent" />
              {task.description ? (
                <Text style={{ color: home.textPrimary, fontSize: 13.5, lineHeight: 20, textAlign }}>
                  {task.description}
                </Text>
              ) : null}
              <Row
                first={!task.description}
                title={t('connected.detail.dueDate')}
                meta={task.dueDate ? formatDate(task.dueDate, locale) : '—'}
              />
              <Row title={t('connected.link.project')} meta={linked.project?.name ?? t('connected.picker.none')} />
              <Row title={t('connected.link.goal')} meta={linked.goal?.title ?? t('connected.picker.none')} />
              <ToggleRow
                label={t('connected.inbox.saveToInbox')}
                value={!!linked.inboxAt}
                onChange={(next) => void patch({ inInbox: next })}
              />
              <View style={{ marginTop: 8 }}>
                <Button
                  label={task.status === 'DONE' ? t('connected.detail.markOpen') : t('connected.detail.markDone')}
                  onPress={() => void patch({ status: task.status === 'DONE' ? 'TODO' : 'DONE' })}
                />
              </View>
            </Card>

            {task.checklist && task.checklist.length > 0 ? (
              <Card label={t('connected.detail.checklist')}>
                <CardHead title={t('connected.detail.checklist')} icon={<Check size={16} />} tone="success" />
                {task.checklist.map((item, index) => (
                  <Row
                    key={item.id}
                    first={index === 0}
                    title={item.title}
                    check={
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: item.isCompleted }}
                        accessibilityLabel={item.title}
                        hitSlop={12}
                        onPress={() => {
                          void (async () => {
                            try {
                              const updated = await apiClient.tasks.updateChecklistItem(task.id, item.id, {
                                isCompleted: !item.isCompleted,
                              });
                              setTask(updated);
                            } catch {
                              Alert.alert(t('common.error'), t('connected.common.saveFailed'));
                            }
                          })();
                        }}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 7,
                          borderWidth: 1.5,
                          borderColor: item.isCompleted ? home.accent : home.textMuted,
                          backgroundColor: item.isCompleted ? home.accent : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {item.isCompleted ? <Check size={14} color={home.accentText} /> : null}
                      </Pressable>
                    }
                  />
                ))}
              </Card>
            ) : null}

            <RelatedItems
              entityType="task"
              entityId={task.id}
              refreshKey={refreshKey}
              onChanged={() => void load()}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
