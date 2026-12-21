// Life OS Mobile — Weekly review: "كشف الأسبوع"
// Standards: FR-HOME-006, FR-PROJ-005, NFR-A11Y-002
//
// The same four answers as the web, stacked for a phone. The numbers sit on the
// design layer's cards; the project movement keeps the receipt's paper, because
// that sheet is what a review is: a printed week you read once and act on.

import { isolateBidiRuns } from '../../../src/lib/bidi';
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Alert, Pressable } from 'react-native';
import type { ProjectMovementDto, WeeklyReviewDto } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import { readCached, readCacheAt, cacheKeyFor, wasServedFromCache } from '../../../src/services/offline';
import { CachedAt } from '../../../src/components/ui/CachedAt';
import {  formatDate, formatRatio, formatSlipCount, weekdayKey, formatPercent } from '../../../src/lib/receipt-format';
import { Button, Card, CardHead, EmptyState, Figure, Loading, PageHead, Pill, Progress, Ring, Row, Screen } from '../../../src/components/design';
import { ArrowLeftRight, CalendarCheck, CalendarPlus, CalendarRange, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react-native';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { useRouter } from 'expo-router';

export default function WeeklyReviewScreen() {
  const router = useRouter();
  const { colors, home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, rowDirection, textAlign, isRTL } = useTranslation();

  // A review opened from the receipt has somewhere to return to; a cold start
  // on this screen does not, and leaving the app is not a way back.
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.push('/');
  };

  // A destination that names a record opens that record, and a fresh token
  // each time so the same row opened twice is not a dead second tap.
  const openRecord = (pathname: '/tasks' | '/more/projects', id: string) =>
    router.push({ pathname, params: { focus: id, open: String(Date.now()) } });

  const [review, setReview] = useState<WeeklyReviewDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReview(await apiClient.review.getWeekly());
      setCachedAt(
        wasServedFromCache('review.getWeekly')
          ? await readCacheAt(cacheKeyFor('review.getWeekly', []))
          : null
      );
    } catch {
      // Keep the last review on screen when offline. With nothing to keep, the
      // screen below says the load failed instead of printing an empty week.
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    // The last review paints first; the refresh replaces it when it lands.
    void readCached<WeeklyReviewDto>('review.getWeekly').then(async (cached) => {
      if (!alive || !cached) return;
      setReview((current) => current ?? cached);
      setCachedAt(await readCacheAt(cacheKeyFor('review.getWeekly', [])));
      setIsLoading(false);
    });
    void load();
    return () => {
      alive = false;
    };
  }, [load]);

  const setStatus = async (project: ProjectMovementDto, status: 'ARCHIVED' | 'DROPPED') => {
    setBusyProjectId(project.id);
    try {
      await apiClient.projects.update(project.id, { status });
      await load();
    } catch {
      Alert.alert(t('common.error'), t('review.retry'));
    } finally {
      setBusyProjectId(null);
    }
  };

  if (isLoading && !review) {
    return (
      <Screen>
      <ScreenHeader onBack={goBack} />
        <Loading />
      </Screen>
    );
  }

  if (!review) {
    return (
      <Screen>
        <ScreenHeader onBack={goBack} />
        <View style={{ padding: 16 }}>
          <Card>
            <EmptyState title={t('review.error')} />
            <View style={{ marginTop: 12 }}>
              <Button
                label={t('common.retry')}
                variant="secondary"
                onPress={() => {
                  setIsLoading(true);
                  void load();
                }}
              />
            </View>
          </Card>
        </View>
      </Screen>
    );
  }

  // Nothing planned is no rate at all: a week with no plan gets a dash, not 0%.
  const rate =
    review.actual.planned > 0
      ? Math.round((review.actual.done / review.actual.planned) * 100)
      : null;

  return (
    <Screen>
      <ScreenHeader onBack={goBack} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              void load();
            }}
          />
        }
      >
        <PageHead
          title={t('review.title')}
          icon={<CalendarRange size={20} />}
          tone="purple"
          subtitle={t('review.subtitle', {
            start: formatDate(review.weekStart, locale),
            end: formatDate(review.weekEnd, locale),
            closed: review.daysClosed,
            total: review.daysInWeek,
          })}
        />

        <CachedAt cachedAt={cachedAt} style={{ color: home.textMuted, textAlign }} />

        {/* The week at a glance: one box a day, the count in it. Seven days
            are the whole week, so the boxes share the width instead of
            scrolling: a strip that overflows hides a day off the edge. */}
        <View style={{ flexDirection: rowDirection, gap: 6 }}>
          {review.days.map((day) => (
            <View
              key={day.date}
              style={{
                flex: 1,
                minWidth: 0,
                alignItems: 'center',
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: home.inset,
              }}
            >
              <Text style={{ color: home.textMuted, fontSize: 10 }}>{t(weekdayKey(day.dayOfWeek))}</Text>
              <Text
                style={{
                  color: day.completedCount === 0 ? home.danger : home.textPrimary,
                  fontWeight: '700',
                  fontSize: 15,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {day.completedCount}
              </Text>
            </View>
          ))}
        </View>

        <Card>
          <CardHead
                  title={t('review.actual')}
                  icon={<CalendarCheck size={17} />}
                  tone="accent"
                />
          <View style={{ flexDirection: rowDirection, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Figure label={t('review.planned')} value={String(review.actual.planned)} />
            </View>
            <View style={{ flex: 1 }}>
              <Figure label={t('review.done')} value={String(review.actual.done)} />
            </View>
            <View style={{ flex: 1 }}>
              <Figure label={t('review.late')} value={String(review.actual.late)} />
            </View>
          </View>
          <View style={{ marginTop: 12, flexDirection: rowDirection, alignItems: 'center', gap: 12 }}>
            {rate === null ? (
              <View
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 999,
                  backgroundColor: home.inset,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: home.textMuted, fontSize: 16, fontWeight: '700' }}>—</Text>
              </View>
            ) : (
              <Ring value={rate} size={62} stroke={7} color={home.ringPurple}>
                <Text style={{ color: home.textPrimary, fontSize: 14, fontWeight: '700' }}>{formatPercent(rate, locale)}</Text>
              </Ring>
            )}
          </View>
        </Card>

        {/* The receipt: where each project moved, and what to do about the ones
            that did not. */}
        <Card>
          <CardHead
                  title={t('review.movement')}
                  icon={<ArrowLeftRight size={17} />}
                  tone="accent"
                />
          <View
            style={{
              backgroundColor: colors.receipt.paper,
              borderRadius: 10,
              padding: 14,
              gap: 2,
            }}
          >
            <Text style={{ color: colors.receipt.inkMuted, fontSize: 11, textAlign }}>
              {t('review.movementHint')}
            </Text>
            {review.projects.map((project) => (
              <View
                key={project.id}
                testID={`review-project-${project.id}`}
                style={{
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderTopColor: 'rgba(0,0,0,0.06)',
                  // The row is not marked red for standing still: not moving is
                  // the fact, and archiving is an option, not a demand. The
                  // fill appears only while the row is being acted on.
                  backgroundColor:
                    busyProjectId === project.id ? colors.receipt.stalledBg : 'transparent',
                  borderRadius: project.isStalled ? 8 : 0,
                  paddingHorizontal: project.isStalled ? 8 : 0,
                }}
              >
                {/* The row opens the project it names: a review that says a
                    project stood still is only useful if the next tap can get
                    to the project. */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={project.name}
                  onPress={() => openRecord('/more/projects', project.id)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                >
                  <View style={{ flexDirection: rowDirection, alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ color: colors.receipt.ink, fontWeight: '600', fontSize: 13, flexShrink: 1, textAlign }}>
                      {project.name}
                    </Text>
                    <Text style={{ color: colors.receipt.inkMuted, fontSize: 12 }}>
                      {project.planned > 0
                        ? formatRatio(t, project.done, project.planned)
                        : t('review.nothingPlanned')}
                    </Text>
                  </View>
                  <View style={{ marginTop: 8 }}>
                    <Progress value={project.progressPercentage} />
                  </View>
                </Pressable>
                {project.isStalled ? (
                  <>
                    <Text style={{ color: colors.receipt.lateInk, fontSize: 11, marginTop: 6, textAlign }}>
                      {t('review.stalled', { days: project.stallDays })}
                    </Text>
                    <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Button
                          label={t('review.archive')}
                          variant="secondary"
                          disabled={busyProjectId === project.id}
                          onPress={() => void setStatus(project, 'ARCHIVED')}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button
                          label={t('review.drop')}
                          variant="ghost"
                          disabled={busyProjectId === project.id}
                          onPress={() => void setStatus(project, 'DROPPED')}
                        />
                      </View>
                    </View>
                  </>
                ) : null}
              </View>
            ))}
            {/* Tasks with no project are part of the week's plan, so they get
                their own row: without it the project rows do not add up to the
                number planned above them. */}
            {review.unassigned ? (
              <View
                testID="review-project-unassigned"
                style={{
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderTopColor: 'rgba(0,0,0,0.06)',
                }}
              >
                <View style={{ flexDirection: rowDirection, alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: colors.receipt.ink, fontWeight: '600', fontSize: 13, flexShrink: 1, textAlign }}>
                    {t('review.noProject')}
                  </Text>
                  <Text style={{ color: colors.receipt.inkMuted, fontSize: 12 }}>
                    {review.unassigned.planned > 0
                      ? formatRatio(t, review.unassigned.done, review.unassigned.planned)
                      : t('review.nothingPlanned')}
                  </Text>
                </View>
                <View style={{ marginTop: 8 }}>
                  <Progress
                    value={
                      (review.unassigned.done / Math.max(1, review.unassigned.planned)) * 100
                    }
                  />
                </View>
              </View>
            ) : null}
          </View>
        </Card>

        <Card>
          <CardHead
                  title={`${t('review.slipped')} · ${formatSlipCount(t, review.slipped.length)}`}
                  icon={<RotateCcw size={17} />}
                  tone="warning"
                />
          {review.slipped.length === 0 ? (
            <EmptyState title={t('review.noSlipped')} />
          ) : (
            review.slipped.map((item, index) => (
              <Row
                key={item.id}
                first={index === 0}
                title={item.title}
                meta={item.projectName ?? undefined}
                onOpen={() => openRecord('/tasks', item.id)}
                trailing={
                  <Text style={{ color: home.danger, fontSize: 12.5, fontWeight: '600' }}>
                    {formatSlipCount(t, item.slipCount)}
                  </Text>
                }
              />
            ))
          )}
        </Card>

        <Card>
          <CardHead
                  title={t('review.nextWeek', { count: review.nextWeek.length })}
                  icon={<CalendarPlus size={17} />}
                  tone="purple"
                />
          {review.nextWeek.length === 0 ? (
            <EmptyState title={t('review.noNextWeek')} />
          ) : (
            review.nextWeek.map((item, index) => (
              <Row
                key={item.taskId}
                first={index === 0}
                title={item.title}
                chip={<Pill label={String(item.rank)} />}
                onOpen={() => openRecord('/tasks', item.taskId)}
                meta={[
                  t(weekdayKey(item.dayOfWeek)),
                  item.startTime,
                  item.projectName,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))
          )}
        </Card>

        {/* The week's rate is the last word on the screen, so it is also the
            last chance to hand the reader the list it counts. */}
        <Card>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              rate === null ? t('review.weekRateNone') : t('review.weekRate', { rate })
            }
            onPress={() => router.push('/tasks')}
            style={({ pressed }) => ({
              flexDirection: rowDirection,
              alignItems: 'center',
              gap: 14,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              style={{
                color: home.textPrimary,
                fontSize: 30,
                fontWeight: '700',
                fontVariant: ['tabular-nums'],
              }}
            >
              {rate === null ? '—' : isolateBidiRuns(`${formatPercent(rate, locale)}`)}
            </Text>
            <Text style={{ color: home.textMuted, fontSize: 12, flex: 1, textAlign }}>
              {rate === null ? t('review.weekRateNone') : t('review.weekRate', { rate })}
            </Text>
            <View style={{ opacity: 0.45 }}>
              {isRTL ? (
                <ChevronLeft size={16} color={home.textMuted} />
              ) : (
                <ChevronRight size={16} color={home.textMuted} />
              )}
            </View>
          </Pressable>
        </Card>
      </ScrollView>
    </Screen>
  );
}
