// Life OS Mobile — Inbox: explicit membership only, processed one by one.
// Link, schedule, convert, complete, archive, remove.

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Inbox as InboxIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import { routeForEntity, type InboxItem } from '../../../src/lib/connected';
import { formatDate } from '../../../src/lib/receipt-format';
import {
  Button,
  Card,
  EmptyState,
  Field,
  FilterRow,
  Loading,
  PageHead,
  Pill,
  Row,
  Screen,
  Sheet,
  TextField,
} from '../../../src/components/design';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { EntityPicker } from '../../../src/components/connected/EntityPicker';
import type { LinkDraft } from '../../../src/lib/edit-forms';

export default function InboxScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, locale } = useTranslation();
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scheduling, setScheduling] = useState<InboxItem | null>(null);
  const [scheduleDate, setScheduleDate] = useState('');
  const [linking, setLinking] = useState<InboxItem | null>(null);
  const [linkProject, setLinkProject] = useState<LinkDraft>({ id: null, title: null });
  const [linkGoal, setLinkGoal] = useState<LinkDraft>({ id: null, title: null });
  const [linkArea, setLinkArea] = useState<LinkDraft>({ id: null, title: null });

  const load = useCallback(async () => {
    try {
      const result = await apiClient.connected.listInbox();
      setItems([...result.items]);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const process = async (
    item: InboxItem,
    action: 'remove' | 'complete' | 'archive' | 'schedule' | 'link' | 'convert',
    extra: Record<string, string | undefined> = {}
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.connected.processInbox({
        entityType: item.type,
        entityId: item.id,
        action,
        ...extra,
      });
      setScheduling(null);
      setLinking(null);
      await load();
    } catch {
      Alert.alert(t('common.error'), t('connected.common.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        <PageHead
          title={t('connected.inbox.title')}
          subtitle={t('connected.inbox.subtitle')}
          icon={<InboxIcon size={20} />}
          tone="accent"
        />

        {items === null && !failed ? (
          <Loading />
        ) : failed ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : items && items.length === 0 ? (
          <Card>
            <EmptyState title={t('connected.inbox.emptyTitle')} description={t('connected.inbox.emptyBody')} />
          </Card>
        ) : (
          (items ?? []).map((item) => {
            const route = routeForEntity(item.type, item.id);
            return (
              <Card key={`${item.type}-${item.id}`}>
                <Row
                  first
                  title={item.title}
                  meta={[
                    t(`connected.entity.${item.type}`),
                    item.inboxAt
                      ? t('connected.inbox.added', { date: formatDate(item.inboxAt, locale) })
                      : null,
                    item.meta,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onOpen={route ? () => router.push(route as never) : undefined}
                />
                <FilterRow>
                  <Pill
                    label={t('connected.inbox.link')}
                    onPress={() => {
                      setLinkProject({ id: null, title: null });
                      setLinkGoal({ id: null, title: null });
                      setLinkArea({ id: null, title: null });
                      setLinking(item);
                    }}
                  />
                  {item.type === 'task' ? (
                    <Pill label={t('connected.inbox.schedule')} onPress={() => setScheduling(item)} />
                  ) : null}
                  <Pill
                    label={item.type === 'task' ? t('connected.inbox.convertToNote') : t('connected.inbox.convertToTask')}
                    onPress={() => void process(item, 'convert')}
                  />
                  {item.type === 'task' ? (
                    <Pill label={t('connected.inbox.complete')} onPress={() => void process(item, 'complete')} />
                  ) : null}
                  <Pill label={t('connected.inbox.archive')} onPress={() => void process(item, 'archive')} />
                  <Pill label={t('connected.inbox.remove')} onPress={() => void process(item, 'remove')} />
                </FilterRow>
              </Card>
            );
          })
        )}
      </ScrollView>

      <Sheet
        open={!!scheduling}
        onClose={() => setScheduling(null)}
        title={t('connected.inbox.schedule')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setScheduling(null)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.save')}
                disabled={busy || !/^\d{4}-\d{2}-\d{2}$/.test(scheduleDate.trim())}
                onPress={() => scheduling && void process(scheduling, 'schedule', { dueDate: scheduleDate.trim() })}
              />
            </View>
          </>
        }
      >
        <Field label={t('connected.inbox.scheduleDate')}>
          <TextField value={scheduleDate} onChangeText={setScheduleDate} placeholder="YYYY-MM-DD" />
        </Field>
      </Sheet>

      <Sheet
        open={!!linking}
        onClose={() => setLinking(null)}
        title={t('connected.inbox.link')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setLinking(null)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.save')}
                disabled={busy || (!linkProject.id && !linkGoal.id && !linkArea.id)}
                onPress={() =>
                  linking &&
                  void process(linking, 'link', {
                    projectId: linkProject.id ?? undefined,
                    goalId: linkGoal.id ?? undefined,
                    areaId: linkArea.id ?? undefined,
                  })
                }
              />
            </View>
          </>
        }
      >
        <EntityPicker label={t('connected.link.project')} type="project" value={linkProject} onChange={setLinkProject} />
        <EntityPicker label={t('connected.link.goal')} type="goal" value={linkGoal} onChange={setLinkGoal} />
        <EntityPicker label={t('connected.link.area')} type="area" value={linkArea} onChange={setLinkArea} />
        <Text style={{ color: home.textMuted, fontSize: 11.5 }}>{t('connected.inbox.subtitle')}</Text>
      </Sheet>
    </Screen>
  );
}
