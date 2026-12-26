// Life OS Mobile — Calendar: month and week, weekStartsOn honoured,
// tap a day to see its items, tap an item to open it.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { useAuth } from '../../../src/context/auth-context';
import { apiClient } from '../../../src/services/api';
import {
  addDays,
  isoDay,
  monthGrid,
  routeForEntity,
  startOfWeek,
  type CalendarItem,
} from '../../../src/lib/connected';
import {
  Button,
  Card,
  EmptyState,
  FilterRow,
  Loading,
  PageHead,
  Pill,
  Row,
  Screen,
} from '../../../src/components/design';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';

export default function CalendarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, locale, textAlign, rowDirection, isRTL } = useTranslation();
  const { user } = useAuth();
  const weekStartsOn = user?.preferences?.weekStartsOn ?? 6;

  const today = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [anchor, setAnchor] = useState<Date>(today);
  const [selected, setSelected] = useState<string>(isoDay(today));
  const [items, setItems] = useState<CalendarItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const days = useMemo(
    () =>
      mode === 'month'
        ? monthGrid(anchor.getFullYear(), anchor.getMonth(), weekStartsOn)
        : Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(anchor, weekStartsOn), index)),
    [mode, anchor, weekStartsOn]
  );

  const load = useCallback(async () => {
    try {
      const result = await apiClient.connected.getCalendar(isoDay(days[0]), isoDay(days[days.length - 1]));
      setItems([...result.items]);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items ?? []) {
      const key = String(item.date).slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [items]);

  const move = (direction: -1 | 1) => {
    setAnchor((current) =>
      mode === 'month'
        ? new Date(current.getFullYear(), current.getMonth() + direction, 1)
        : addDays(current, direction * 7)
    );
  };

  const title = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    month: 'long',
    year: 'numeric',
    numberingSystem: 'latn',
  }).format(anchor);

  const weekdayLabel = (date: Date) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
      weekday: 'narrow',
      numberingSystem: 'latn',
    }).format(date);

  const kindLabel = (kind: CalendarItem['kind']) =>
    t(
      kind === 'due'
        ? 'connected.calendar.kindDue'
        : kind === 'target'
          ? 'connected.calendar.kindTarget'
          : kind === 'milestone'
            ? 'connected.calendar.kindMilestone'
            : 'connected.calendar.kindHabit'
    );

  const selectedItems = byDay.get(selected) ?? [];
  const PrevIcon = isRTL ? ChevronRight : ChevronLeft;
  const NextIcon = isRTL ? ChevronLeft : ChevronRight;

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        <PageHead
          title={t('connected.calendar.title')}
          subtitle={title}
          icon={<CalendarDays size={20} />}
          tone="accent"
        />

        <FilterRow>
          <Pill label={t('connected.calendar.month')} active={mode === 'month'} onPress={() => setMode('month')} />
          <Pill label={t('connected.calendar.week')} active={mode === 'week'} onPress={() => setMode('week')} />
          <Pill
            label={t('connected.calendar.today')}
            onPress={() => {
              setAnchor(today);
              setSelected(isoDay(today));
            }}
          />
        </FilterRow>

        <Card>
          <View style={{ flexDirection: rowDirection, alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('connected.calendar.previous')}
              onPress={() => move(-1)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <PrevIcon size={18} color={home.textMuted} />
            </Pressable>
            <Text style={{ color: home.textPrimary, fontSize: 14, fontWeight: '700', textAlign }}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('connected.calendar.next')}
              onPress={() => move(1)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <NextIcon size={18} color={home.textMuted} />
            </Pressable>
          </View>

          <View style={{ flexDirection: rowDirection }}>
            {days.slice(0, 7).map((day) => (
              <Text
                key={`head-${isoDay(day)}`}
                style={{ flex: 1, textAlign: 'center', color: home.textMuted, fontSize: 11, fontWeight: '700' }}
              >
                {weekdayLabel(day)}
              </Text>
            ))}
          </View>

          {Array.from({ length: days.length / 7 }, (_, week) => (
            <View key={week} style={{ flexDirection: rowDirection }}>
              {days.slice(week * 7, week * 7 + 7).map((day) => {
                const key = isoDay(day);
                const count = byDay.get(key)?.length ?? 0;
                const inMonth = mode === 'week' || day.getMonth() === anchor.getMonth();
                const isSelected = key === selected;
                const isToday = key === isoDay(today);
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={`${key}${count ? ` · ${count}` : ''}`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => setSelected(key)}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                      borderRadius: 10,
                      backgroundColor: isSelected ? home.accent : 'transparent',
                      opacity: inMonth ? 1 : 0.35,
                    }}
                  >
                    <Text
                      style={{
                        color: isSelected ? home.accentText : isToday ? home.accent : home.textPrimary,
                        fontSize: 13,
                        fontWeight: isToday || isSelected ? '700' : '500',
                      }}
                    >
                      {day.getDate()}
                    </Text>
                    {count > 0 ? (
                      <View
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 999,
                          backgroundColor: isSelected ? home.accentText : home.accent,
                        }}
                      />
                    ) : (
                      <View style={{ width: 5, height: 5 }} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Card>

        {items === null && !failed ? (
          <Loading />
        ) : failed ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : (
          <Card label={selected}>
            <Text style={{ color: home.textMuted, fontSize: 11.5, fontWeight: '700', textAlign, marginBottom: 6 }}>
              {selected}
            </Text>
            {selectedItems.length === 0 ? (
              <EmptyState title={t('connected.calendar.emptyDay')} />
            ) : (
              selectedItems.map((item, index) => {
                const route = routeForEntity(item.type, item.id);
                return (
                  <Row
                    key={`${item.type}-${item.id}-${item.kind}`}
                    first={index === 0}
                    title={item.title}
                    meta={[kindLabel(item.kind), item.meta].filter(Boolean).join(' · ')}
                    onOpen={route ? () => router.push(route as never) : undefined}
                  />
                );
              })
            )}
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}
