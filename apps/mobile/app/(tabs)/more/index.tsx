// Life OS Mobile — "More" tab
// Standards: FR-NAV, NFR-A11Y-002, apple-design
//
// Four primary tabs, and everything else behind this screen. Money, notes,
// projects, goals and settings live here so the bottom bar never has to squeeze
// seven labels onto a phone.

import React, { useCallback, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Banknote, CalendarCheck, CalendarDays, Compass, FileText, FolderKanban, Inbox, LayoutGrid, Settings, Sparkles, Target } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { Screen, PageHead, Card, Pill, Row, IconTile } from '../../../src/components/design';
import { apiClient } from '../../../src/services/api';

interface MoreItem {
  readonly key: string;
  readonly labelKey: string;
  readonly tone: 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';
  readonly icon: React.ReactNode;
  readonly href: string;
  readonly badge?: number;
}

export default function MoreScreen() {
  const router = useRouter();
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [inboxCount, setInboxCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      apiClient.connected
        .listInbox()
        .then((result) => {
          if (alive) setInboxCount(result.count);
        })
        .catch(() => undefined);
      return () => {
        alive = false;
      };
    }, [])
  );

  const ITEMS: readonly MoreItem[] = [
    // The weekly review is the point of the app, and it had no door at all.
    { key: 'review', labelKey: 'nav.weeklyReview', tone: 'purple', icon: <CalendarCheck size={18} />, href: '/more/review' },
    { key: 'finances', labelKey: 'nav.finances', tone: 'teal', icon: <Banknote size={18} />, href: '/more/finances' },
    { key: 'notes', labelKey: 'nav.notes', tone: 'accent', icon: <FileText size={18} />, href: '/more/notes' },
    { key: 'projects', labelKey: 'nav.projects', tone: 'warning', icon: <FolderKanban size={18} />, href: '/more/projects' },
    { key: 'goals', labelKey: 'nav.goals', tone: 'purple', icon: <Target size={18} />, href: '/more/goals' },
    { key: 'inbox', labelKey: 'connected.nav.inbox', tone: 'accent', icon: <Inbox size={18} />, href: '/more/inbox', badge: inboxCount },
    { key: 'areas', labelKey: 'connected.nav.areas', tone: 'teal', icon: <Compass size={18} />, href: '/more/areas' },
    { key: 'calendar', labelKey: 'connected.nav.calendar', tone: 'warning', icon: <CalendarDays size={18} />, href: '/more/calendar' },
    { key: 'organize', labelKey: 'connected.nav.organize', tone: 'purple', icon: <Sparkles size={18} />, href: '/more/organize' },
    { key: 'settings', labelKey: 'nav.settings', tone: 'teal', icon: <Settings size={18} />, href: '/more/settings' },
  ];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
      >
        <PageHead
          title={t('more.title')}
          subtitle={t('more.subtitle')}
          icon={<LayoutGrid size={20} />}
          tone="accent"
        />

        <Card>
          {ITEMS.map((item, index) => (
            <Row
              key={item.key}
              first={index === 0}
              title={t(item.labelKey)}
              check={
                <IconTile tone={item.tone} size={34}>
                  {item.icon}
                </IconTile>
              }
              trailing={item.badge ? <Pill label={String(item.badge)} active /> : undefined}
              onOpen={() => router.push(item.href as never)}
            />
          ))}
        </Card>
      </ScrollView>
    </Screen>
  );
}
