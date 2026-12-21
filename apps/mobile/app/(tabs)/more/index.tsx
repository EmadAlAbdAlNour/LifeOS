// Life OS Mobile — "More" tab
// Standards: FR-NAV, NFR-A11Y-002, apple-design
//
// Four primary tabs, and everything else behind this screen. Money, notes,
// projects, goals and settings live here so the bottom bar never has to squeeze
// seven labels onto a phone.

import React from 'react';
import { View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Banknote, CalendarCheck, FileText, FolderKanban, LayoutGrid, Settings, Target } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { Screen, PageHead, Card, Row, IconTile } from '../../../src/components/design';

interface MoreItem {
  readonly key: string;
  readonly labelKey: string;
  readonly tone: 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';
  readonly icon: React.ReactNode;
  readonly href: string;
}

export default function MoreScreen() {
  const router = useRouter();
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const ITEMS: readonly MoreItem[] = [
    // The weekly review is the point of the app, and it had no door at all.
    { key: 'review', labelKey: 'nav.weeklyReview', tone: 'purple', icon: <CalendarCheck size={18} />, href: '/more/review' },
    { key: 'finances', labelKey: 'nav.finances', tone: 'teal', icon: <Banknote size={18} />, href: '/more/finances' },
    { key: 'notes', labelKey: 'nav.notes', tone: 'accent', icon: <FileText size={18} />, href: '/more/notes' },
    { key: 'projects', labelKey: 'nav.projects', tone: 'warning', icon: <FolderKanban size={18} />, href: '/more/projects' },
    { key: 'goals', labelKey: 'nav.goals', tone: 'purple', icon: <Target size={18} />, href: '/more/goals' },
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
              onOpen={() => router.push(item.href as never)}
            />
          ))}
        </Card>
      </ScrollView>
    </Screen>
  );
}
