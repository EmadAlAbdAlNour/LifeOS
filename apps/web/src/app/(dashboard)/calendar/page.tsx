'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/i18n/format-date';
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  EmptyLine,
  EmptyState,
  FilterChip,
  List,
  Page,
  PageHead,
  Row,
} from '@/components/design';
import { connectedApi, entityHref, type CalendarItem } from '@/lib/connected';

function toKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export default function CalendarPage() {
  const { t, locale } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const weekStartsOn = user?.preferences?.weekStartsOn ?? 6;
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [anchor, setAnchor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => toKey(new Date()));
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => {
    if (mode === 'week') {
      const start = addDays(anchor, -((anchor.getDay() - weekStartsOn + 7) % 7));
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const start = addDays(first, -((first.getDay() - weekStartsOn + 7) % 7));
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [anchor, mode, weekStartsOn]);

  const from = toKey(days[0]);
  const to = toKey(days[days.length - 1]);

  const load = useCallback(() => {
    setLoading(true);
    connectedApi
      .calendar(from, to)
      .then((res) => {
        setItems(res.items ?? []);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.calendar.error')))
      .finally(() => setLoading(false));
  }, [from, to, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const key = String(item.date).slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [items]);

  const move = (delta: number) => {
    setAnchor((prev) =>
      mode === 'week' ? addDays(prev, delta * 7) : new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  const title = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    month: 'long',
    year: 'numeric',
  }).format(anchor);
  const weekdayNames = days.slice(0, 7).map((day) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short' }).format(day)
  );
  const todayKey = toKey(new Date());
  const selectedItems = byDate.get(selected) ?? [];

  const openItem = (item: CalendarItem) => {
    if (item.type === 'milestone') router.push('/goals');
    else router.push(entityHref(item.type, item.id));
  };

  return (
    <Page>
      <PageHead
        title={t('connected.calendar.title')}
        subtitle={t('connected.calendar.subtitle')}
        icon={<CalendarDays size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="accent"
      >
        <span className="cx-detail-actions">
          <FilterChip active={mode === 'month'} onClick={() => setMode('month')}>
            {t('connected.calendar.month')}
          </FilterChip>
          <FilterChip active={mode === 'week'} onClick={() => setMode('week')}>
            {t('connected.calendar.week')}
          </FilterChip>
        </span>
      </PageHead>

      <Card label={title}>
        <div className="cx-calendar-head">
          <CardTitle>{title}</CardTitle>
          <span className="cx-detail-actions">
            <Button variant="ghost" onClick={() => move(-1)}>
              <ChevronLeft className="ui-arrow" size={15} aria-hidden="true" /> {t('connected.calendar.previous')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setAnchor(new Date());
                setSelected(todayKey);
              }}
            >
              {t('connected.calendar.today')}
            </Button>
            <Button variant="ghost" onClick={() => move(1)}>
              {t('connected.calendar.next')} <ChevronRight className="ui-arrow" size={15} aria-hidden="true" />
            </Button>
          </span>
        </div>

        {error ? (
          <EmptyState title={t('connected.calendar.error')} description={error} action={<Button onClick={load}>{t('connected.common.retry')}</Button>} />
        ) : (
          <>
            <div className="cx-calendar-grid" aria-label={title}>
              {weekdayNames.map((name, index) => (
                <span key={index} className="cx-calendar-weekday">
                  {name}
                </span>
              ))}
              {days.map((day) => {
                const key = toKey(day);
                const dayItems = byDate.get(key) ?? [];
                const outside = mode === 'month' && day.getMonth() !== anchor.getMonth();
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected === key}
                    aria-label={`${formatDate(key, locale)} · ${dayItems.length}`}
                    className={`cx-calendar-day${outside ? ' cx-calendar-day--outside' : ''}${key === todayKey ? ' cx-calendar-day--today' : ''}`}
                    onClick={() => setSelected(key)}
                  >
                    <span className="cx-calendar-num">{day.getDate()}</span>
                    {dayItems.slice(0, 3).map((item) => (
                      <span key={`${item.type}-${item.id}-${item.kind}`} className="cx-calendar-item">
                        <bdi>{item.title}</bdi>
                      </span>
                    ))}
                    {dayItems.length > 3 ? <span className="cx-calendar-more">+{dayItems.length - 3}</span> : null}
                  </button>
                );
              })}
            </div>
            {loading ? <EmptyLine>{t('connected.common.loading')}</EmptyLine> : null}
          </>
        )}
      </Card>

      <Card label={formatDate(selected, locale)}>
        <CardHead>
          <CardTitle>{formatDate(selected, locale)}</CardTitle>
        </CardHead>
        {selectedItems.length === 0 ? (
          <EmptyLine>{t('connected.calendar.emptyDay')}</EmptyLine>
        ) : (
          <List>
            {selectedItems.map((item) => (
              <Row
                key={`${item.type}-${item.id}-${item.kind}`}
                title={item.title}
                meta={
                  <>
                    <span>{t(`connected.calendar.kind.${item.kind}`)}</span>
                    <span>{t(`connected.entity.${item.type}`) === `connected.entity.${item.type}` ? item.type : t(`connected.entity.${item.type}`)}</span>
                    {item.meta ? <span><bdi>{item.meta}</bdi></span> : null}
                  </>
                }
                onOpen={() => openItem(item)}
              />
            ))}
          </List>
        )}
      </Card>
    </Page>
  );
}
