// Life OS Mobile — Weekly review: "كشف الأسبوع" (design direction A)
// Standards: FR-HOME-006, FR-PROJ-005, NFR-A11Y-002
//
// The same four answers as the web, stacked for a phone: the week strip scrolls
// horizontally instead of being hidden, and the stalled project's archive/drop
// actions sit under the row they belong to.

import { isolateBidiRuns } from '../../src/lib/bidi';
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type { ProjectMovementDto, WeeklyReviewDto } from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { readCached, wasServedFromCache } from '../../src/services/offline';
import { LoadError } from '../../src/components/ui/LoadError';
import { formatDate, formatRatio, formatSlipCount, weekdayKey } from '../../src/lib/receipt-format';
import { useRtlScrollStart } from '../../src/components/ui/useRtlScrollStart';

export default function WeeklyReviewScreen() {
  const { colors, spacing, radii, typography } = useTheme();
  const { t, locale, rowDirection, textAlign, isRTL } = useTranslation();
  const { ref: stripRef, onContentSizeChange: onStripContentSizeChange } = useRtlScrollStart(isRTL);

  const [review, setReview] = useState<WeeklyReviewDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReview(await apiClient.review.getWeekly());
      setIsStale(wasServedFromCache('review.getWeekly'));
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
    void readCached<WeeklyReviewDto>('review.getWeekly').then((cached) => {
      if (!alive || !cached) return;
      setReview((current) => current ?? cached);
      setIsStale(true);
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

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.receipt.ground }]}>
        <ActivityIndicator color={colors.receipt.accent} />
      </View>
    );
  }

  if (!review) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.receipt.ground, padding: spacing[4] }}>
        <LoadError
          title={t('review.error')}
          description=""
          onRetry={() => {
            setIsLoading(true);
            void load();
          }}
        />
      </View>
    );
  }

  const rate = review.actual.planned > 0 ? Math.round((review.actual.done / review.actual.planned) * 100) : 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.receipt.ground }}
      contentContainerStyle={{ padding: spacing[4], paddingBottom: 48 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            setIsRefreshing(true);
            void load();
          }}
          tintColor={colors.receipt.accent}
        />
      }
    >
      {isStale ? (
        <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.xs.fontSize, marginBottom: spacing[2] }}>
          {t('common.showingSaved')}
        </Text>
      ) : null}

      <View style={[styles.head, { flexDirection: rowDirection }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.receipt.groundText, fontSize: typography.xl.fontSize, fontWeight: '700', textAlign }}>
            {t('review.title')}
          </Text>
          <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize, textAlign }}>
            {t('review.subtitle', {
              start: formatDate(review.weekStart, locale),
              end: formatDate(review.weekEnd, locale),
              closed: review.daysClosed,
              total: review.daysInWeek,
            })}
          </Text>
        </View>
      </View>

      <ScrollView
        ref={stripRef}
        onContentSizeChange={onStripContentSizeChange}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: spacing[4] }}
      >
        <View style={{ flexDirection: rowDirection, gap: 8 }}>
          {review.days.map((day) => (
            <View
              key={day.date}
              style={[styles.weekDay, { borderColor: colors.border.subtle, borderRadius: radii.md }]}
            >
              <Text style={{ color: colors.receipt.groundMuted, fontSize: 10 }}>
                {t(weekdayKey(day.dayOfWeek))}
              </Text>
              <Text
                style={{
                  color: day.completedCount === 0 ? colors.receipt.late : colors.receipt.groundText,
                  fontWeight: '700',
                  fontVariant: ['tabular-nums'],
                }}
              >
                {day.completedCount}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <Text style={[styles.heading, { color: colors.receipt.groundText, textAlign }]}>
        {t('review.actual')}
      </Text>
      <View style={[styles.actualCard, { borderColor: colors.border.subtle, borderRadius: radii.lg }]}>
        <ActualCell value={review.actual.planned} label={t('review.planned')} color={colors.receipt.groundText} />
        <ActualCell value={review.actual.done} label={t('review.done')} color={colors.receipt.done} />
        <ActualCell value={review.actual.late} label={t('review.late')} color={colors.receipt.late} />
      </View>

      <View style={[styles.paper, { backgroundColor: colors.receipt.paper, borderRadius: radii.xs }]}>
        <View style={[styles.paperHead, { flexDirection: rowDirection }]}>
          <Text style={{ color: colors.receipt.ink, fontWeight: '700' }}>{t('review.movement')}</Text>
          <Text style={{ color: colors.receipt.inkMuted, fontSize: 11 }}>{t('review.movementHint')}</Text>
        </View>

        {review.projects.map((project) => (
          <View
            key={project.id}
            testID={`review-project-${project.id}`}
            style={[
              styles.project,
              project.isStalled ? { backgroundColor: colors.receipt.stalledBg, marginHorizontal: -18, paddingHorizontal: 18 } : null,
            ]}
          >
            <View style={[styles.projectHead, { flexDirection: rowDirection }]}>
              <Text style={{ color: colors.receipt.ink, fontWeight: '600' }}>{project.name}</Text>
              <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 8 }}>
                {project.isStalled ? (
                  <Text style={{ color: colors.receipt.lateInk, fontSize: 11 }}>
                    {t('review.stalled', { days: project.stallDays })}
                  </Text>
                ) : null}
                <Text style={{ color: colors.receipt.inkMuted, fontSize: typography.sm.fontSize }}>
                  {formatRatio(t, project.done, project.planned)}
                </Text>
              </View>
            </View>

            <View style={styles.bar}>
              <View
                style={{
                  width: `${project.progressPercentage}%`,
                  height: 3,
                  backgroundColor: colors.receipt.ink,
                  borderRadius: 2,
                }}
              />
            </View>

            {project.isStalled ? (
              <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 12 }}>
                <Pressable
                  onPress={() => void setStatus(project, 'ARCHIVED')}
                  disabled={busyProjectId === project.id}
                  accessibilityRole="button"
                  style={[styles.projectAction, { backgroundColor: colors.receipt.ink, borderColor: colors.receipt.ink }]}
                >
                  <Text style={{ color: colors.receipt.paper, fontWeight: '600', fontSize: typography.sm.fontSize }}>
                    {t('review.archive')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void setStatus(project, 'DROPPED')}
                  disabled={busyProjectId === project.id}
                  accessibilityRole="button"
                  style={[styles.projectAction, { borderColor: colors.receipt.ink }]}
                >
                  <Text style={{ color: colors.receipt.ink, fontWeight: '600', fontSize: typography.sm.fontSize }}>
                    {t('review.drop')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
      </View>

      <View style={[styles.sectionHead, { flexDirection: rowDirection }]}>
        <Text style={[styles.heading, { color: colors.receipt.groundText }]}>{t('review.slipped')}</Text>
        <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize }}>
          {t('review.slippedCount', { count: review.slipped.length })}
        </Text>
      </View>

      {review.slipped.length === 0 ? (
        <Text style={{ color: colors.receipt.groundMuted }}>{t('review.noSlipped')}</Text>
      ) : (
        review.slipped.map((item) => (
          <View
            key={item.id}
            style={[styles.slipRow, { flexDirection: rowDirection, borderBottomColor: colors.border.subtle }]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: colors.receipt.groundText, flexShrink: 1 }} numberOfLines={2}>
                {item.title}
              </Text>
              {item.projectName ? (
                <Text style={{ color: colors.receipt.groundMuted, fontSize: 11 }}>{item.projectName}</Text>
              ) : null}
            </View>
            <Text style={{ color: colors.receipt.late, fontWeight: '600', flexShrink: 0, marginStart: 8 }}>
              {formatSlipCount(t, item.slipCount)}
            </Text>
          </View>
        ))
      )}

      <View style={[styles.sectionHead, { flexDirection: rowDirection }]}>
        <Text style={[styles.heading, { color: colors.receipt.groundText }]}>
          {t('review.nextWeek', { count: review.nextWeek.length })}
        </Text>
        <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize }}>
          {t('review.nextWeekRange', {
            start: formatDate(review.nextWeekStart, locale),
            end: formatDate(review.nextWeekEnd, locale),
          })}
        </Text>
      </View>

      {review.nextWeek.length === 0 ? (
        <Text style={{ color: colors.receipt.groundMuted }}>{t('review.noNextWeek')}</Text>
      ) : (
        review.nextWeek.map((item) => (
          <View key={item.taskId} style={[styles.nextItem, { flexDirection: rowDirection }]}>
            <Text style={{ color: colors.receipt.accent, fontWeight: '700', width: 16 }}>{item.rank}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.receipt.groundText, fontWeight: '600' }}>{item.title}</Text>
              <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize }}>
                {t(weekdayKey(item.dayOfWeek))} · {item.startTime}
                {item.projectName ? ` · ${item.projectName}` : ''}
              </Text>
            </View>
          </View>
        ))
      )}

      <View style={[styles.rateCard, { borderColor: colors.border.subtle, borderRadius: radii.lg, flexDirection: rowDirection }]}>
        <Text style={{ color: colors.receipt.groundText, fontSize: 30, fontWeight: '700' }}>{isolateBidiRuns(`${rate}%`)}</Text>
        <Text style={{ color: colors.receipt.groundMuted, flex: 1, fontSize: typography.sm.fontSize }}>
          {t('review.weekRate', { rate })}
        </Text>
      </View>
    </ScrollView>
  );
}

function ActualCell({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 18 }}>
      <Text style={{ color, fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={{ color, opacity: 0.7, fontSize: 12, marginTop: 4 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'flex-start', gap: 12 },
  back: { width: 40, height: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  weekDay: { minWidth: 56, borderWidth: 1, alignItems: 'center', paddingVertical: 6 },
  heading: { fontSize: 22, fontWeight: '700', marginTop: 24, marginBottom: 12 },
  actualCard: { flexDirection: 'row', borderWidth: 1, overflow: 'hidden' },
  paper: { padding: 18, marginTop: 24 },
  paperHead: { justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 10 },
  project: { paddingVertical: 14 },
  projectHead: { justifyContent: 'space-between', alignItems: 'baseline' },
  bar: { height: 3, backgroundColor: '#DCD0B6', borderRadius: 2, marginTop: 10, overflow: 'hidden' },
  projectAction: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: { justifyContent: 'space-between', alignItems: 'baseline' },
  slipRow: { justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  nextItem: { alignItems: 'flex-start', gap: 8, paddingVertical: 12 },
  rateCard: { alignItems: 'center', gap: 16, borderWidth: 1, padding: 16, marginTop: 24 },
});
