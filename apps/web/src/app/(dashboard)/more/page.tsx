// LifeOS — More
// The phone's fourth tab is a hub of six destinations, not settings. The web
// had no such page, so its fourth item opened settings while calling itself
// «المزيد». This is the same hub, in the same order, so the two platforms end
// up in the same place and the label is honest on both.

'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Banknote, CalendarCheck, CalendarDays, FileText, FolderKanban, Inbox, Layers, LayoutGrid, Settings, Sparkles, Target } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { Card, List, Page, PageHead, Row } from '@/components/design';

interface MoreItem {
  readonly key: string;
  readonly label: string;
  readonly tone: 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';
  readonly icon: React.ReactNode;
  readonly href: string;
}

export default function MorePage() {
  const { t } = useTranslation();
  const router = useRouter();

  const items: readonly MoreItem[] = [
    {
      key: 'review',
      label: t('nav.review'),
      tone: 'purple',
      icon: <CalendarCheck size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/review',
    },
    {
      key: 'finances',
      label: t('nav.finances'),
      tone: 'teal',
      icon: <Banknote size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/finances',
    },
    {
      key: 'notes',
      label: t('nav.notes'),
      tone: 'accent',
      icon: <FileText size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/notes',
    },
    {
      key: 'projects',
      label: t('nav.projects'),
      tone: 'warning',
      icon: <FolderKanban size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/projects',
    },
    {
      key: 'goals',
      label: t('nav.goals'),
      tone: 'purple',
      icon: <Target size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/goals',
    },
    {
      key: 'inbox',
      label: t('connected.nav.inbox'),
      tone: 'accent',
      icon: <Inbox size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/inbox',
    },
    {
      key: 'areas',
      label: t('connected.nav.areas'),
      tone: 'teal',
      icon: <Layers size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/areas',
    },
    {
      key: 'calendar',
      label: t('connected.nav.calendar'),
      tone: 'warning',
      icon: <CalendarDays size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/calendar',
    },
    {
      key: 'organize',
      label: t('connected.nav.organize'),
      tone: 'purple',
      icon: <Sparkles size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/organize',
    },
    {
      key: 'settings',
      label: t('nav.settings'),
      tone: 'teal',
      icon: <Settings size={18} strokeWidth={1.9} aria-hidden="true" />,
      href: '/settings',
    },
  ];

  return (
    <Page>
      <PageHead
        title={t('more.title')}
        subtitle={t('more.subtitle')}
        icon={<LayoutGrid size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="accent"
      />
      <Card>
        <List>
          {items.map((item) => (
            <Row
              key={item.key}
              check={
                <span className={`ui-tile ui-tile--${item.tone}`} aria-hidden="true">
                  {item.icon}
                </span>
              }
              title={item.label}
              onOpen={() => router.push(item.href)}
            />
          ))}
        </List>
      </Card>
    </Page>
  );
}
