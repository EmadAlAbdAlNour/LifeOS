// Life OS Mobile — Home: the day as a receipt (design direction A)
// Standards: FR-HOME-001..006, NFR-A11Y-002, animate-expo
//
// Built for one hand on a phone during a long day: a 48px line with a 44px hit
// target to tick, the countdown in large tabular type where the eye lands, and
// the stamp pinned at the bottom of the screen inside thumb reach.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import type { DayReceiptDto, ReceiptLineDto } from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { readCached, wasServedFromCache } from '../../src/services/offline';
import { Icon } from '../../src/components/ui/Icon';
import { LoadError } from '../../src/components/ui/LoadError';
import { Modal } from '../../src/components/ui/Modal';
import { Button } from '../../src/components/ui/Button';
import {
  formatDate,
  formatCountdown,
  formatLineDuration,
  formatStampHint,
  localTodayString,
  millisecondsUntil,
} from '../../src/lib/receipt-format';

const ROW_HEIGHT = 48;
const HIT_TARGET = 44;

export default function HomeReceiptScreen() {
  const router = useRouter();
  const { colors, spacing, radii, typography } = useTheme();
  const { t, rowDirection, textAlign, locale } = useTranslation();

  const [receipt, setReceipt] = useState<DayReceiptDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // A failed load is a state of its own. Without it the screen cannot tell
  // "nothing is here" from "nothing arrived", and it used to say the first
  // when it meant the second.
  const [error, setError] = useState<string | null>(null);
  // True when what is on screen came from the cache and the refresh failed.
  const [isStale, setIsStale] = useState(false);
  const [isStamping, setIsStamping] = useState(false);
  const [busyLineId, setBusyLineId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiClient.home.getReceipt();
      // Whatever the cache held, a completed fetch repaints the screen.
      setReceipt(data);
      setIsStale(wasServedFromCache('home.getReceipt'));
      setError(null);
    } catch (err: unknown) {
      // The receipt that was here stays here; if there was none, the screen
      // says the load failed instead of pretending the day is empty.
      setError(err instanceof Error ? err.message : 'load-failed');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    // The last receipt paints first, so a second open shows the day at once
    // instead of a spinner. The refresh below replaces it when it lands.
    void readCached<DayReceiptDto>('home.getReceipt').then((cached) => {
      if (!alive || !cached) return;
      setReceipt((current) => current ?? cached);
      setIsStale(true);
      setIsLoading(false);
    });
    void load();
    return () => {
      alive = false;
    };
  }, [load]);

  // One minute is enough resolution for a countdown shown in hours and minutes,
  // and it costs nothing while the phone is in a pocket.
  useEffect(() => {
    tick.current = setInterval(() => setNow(new Date()), 30_000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, []);

  const toggleLine = async (line: ReceiptLineDto) => {
    setBusyLineId(line.id);
    try {
      if (line.kind === 'TASK') {
        if (line.isDone) {
          await apiClient.tasks.update(line.id, { status: 'TODO' });
        } else {
          await apiClient.tasks.complete(line.id);
        }
        await load();
      } else if (!line.isDone) {
        await apiClient.habits.records.create({
          habitDefinitionId: line.id,
          recordType: 'REGULAR_COMPLETION',
        });
        await load();
      }
    } catch {
      // The line stays as it was; the next pull-to-refresh reconciles.
    } finally {
      setBusyLineId(null);
    }
  };

  const stampDay = async () => {
    setIsStamping(true);
    try {
      setReceipt(await apiClient.home.closeDay());
    } catch {
      // Leave the receipt open; stamping again is always safe.
    } finally {
      setIsStamping(false);
    }
  };

  const reopenDay = async () => {
    setIsStamping(true);
    try {
      setReceipt(await apiClient.home.reopenDay());
    } catch {
      // Nothing changes if the server refuses.
    } finally {
      setIsStamping(false);
    }
  };

  const createQuickTask = async () => {
    if (!quickTitle.trim()) return;
    setQuickSaving(true);
    try {
      await apiClient.tasks.create({
        title: quickTitle.trim(),
        dueDate: new Date().toISOString().slice(0, 10),
      });
      setQuickTitle('');
      setQuickOpen(false);
      await load();
    } catch {
      // Keep the typed title so nothing is lost.
    } finally {
      setQuickSaving(false);
    }
  };

  const remaining = receipt ? millisecondsUntil(receipt.dayEndsAt, now) : 0;
  const openCount = receipt ? receipt.totalCount - receipt.closedCount : 0;
  // The date in the header is the receipt's own day once it is here, and the
  // device's today until then: the header is chrome, so it is on screen in
  // every state, not only when data has arrived.
  const headerDate = receipt ? receipt.date : localTodayString();
  // On screen from the cache, or here from before a refresh that failed: either
  // way what is shown may not be today's, and the screen says so.
  const showingSaved = receipt !== null && (isStale || error !== null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.receipt.ground }}>
      <ScrollView
        contentContainerStyle={{ padding: spacing[4], paddingBottom: 120 }}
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
        <View style={[styles.topline, { flexDirection: rowDirection }]}>
          <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize }}>
            {formatDate(headerDate, locale)}
          </Text>
          <Text style={{ color: colors.receipt.accent, fontWeight: '700' }}>LifeOS</Text>
        </View>

        {showingSaved ? (
          <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.xs.fontSize, marginTop: spacing[1] }}>
            {t('common.showingSaved')}
          </Text>
        ) : null}

        {!receipt ? (
          isLoading ? (
            <View style={styles.loadingBlock}>
              <ActivityIndicator color={colors.receipt.accent} />
            </View>
          ) : (
            <LoadError
              title={t('common.loadFailed')}
              onRetry={() => {
                setIsLoading(true);
                void load();
              }}
            />
          )
        ) : receipt.isClosed ? (
          <>
            <Text
              style={{
                color: colors.receipt.groundMuted,
                textAlign: 'center',
                marginTop: spacing[6],
                fontSize: typography.sm.fontSize,
              }}
            >
              {t('receipt.dayClosed', { date: formatDate(receipt.date, locale) })}
            </Text>

            <View
              style={[
                styles.paper,
                { backgroundColor: colors.receipt.paper, borderRadius: radii.xs, marginTop: spacing[4] },
              ]}
            >
              <View style={styles.stamp}>
                <Text style={[styles.stampWord, { color: colors.receipt.stamp }]}>
                  {t('receipt.stamped')}
                </Text>
                <Text style={[styles.stampTime, { color: colors.receipt.stamp }]}>
                  {receipt.closedAt ? new Date(receipt.closedAt).toLocaleTimeString() : ''}
                </Text>
              </View>

              <Text style={[styles.eyebrow, { color: colors.receipt.inkMuted }]}>
                {t('receipt.title')}
              </Text>
              <View style={[styles.scoreRow, { flexDirection: rowDirection }]}>
                <Text style={[styles.score, { color: colors.receipt.ink }]}>{receipt.closedCount}</Text>
                <Text style={{ color: colors.receipt.inkMuted, fontSize: typography.lg.fontSize }}>
                  {t('receipt.closedOf', { total: receipt.totalCount })}
                </Text>
              </View>

              <View style={{ marginTop: spacing[4] }}>
                <TallyRow
                  label={t('receipt.tallyDone')}
                  value={t('receipt.tallyDoneValue', { count: receipt.tally.itemsDone })}
                  colors={colors}
                  rowDirection={rowDirection}
                />
                <TallyRow
                  label={t('receipt.tallyFree')}
                  value={formatCountdown(t, receipt.tally.freeMinutes * 60_000)}
                  colors={colors}
                  rowDirection={rowDirection}
                />
                <TallyRow
                  label={t('receipt.tallyProjects')}
                  value={String(receipt.tally.projectsMoved)}
                  colors={colors}
                  rowDirection={rowDirection}
                />
              </View>
            </View>

            <View
              style={[
                styles.nextDay,
                { flexDirection: rowDirection, borderColor: colors.receipt.paperEdge, marginTop: spacing[4] },
              ]}
            >
              <View>
                <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.xs.fontSize }}>
                  {t('receipt.nextDay', { date: formatDate(receipt.nextDay.date, locale) })}
                </Text>
                <Text style={{ color: colors.receipt.groundText, fontSize: typography.xl.fontSize, fontWeight: '700' }}>
                  {receipt.nextDay.firstDueTime ?? '—'}
                </Text>
              </View>
              <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize }}>
                {t('receipt.nextDayReady', { count: receipt.nextDay.readyCount })}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push('/(tabs)/review')}
              accessibilityRole="button"
              style={[
                styles.primaryButton,
                { backgroundColor: colors.receipt.accent, borderRadius: radii.lg, marginTop: spacing[4] },
              ]}
            >
              <Text style={{ color: colors.receipt.accentText, fontWeight: '700', fontSize: typography.base.fontSize }}>
                {t('receipt.viewReview')}
              </Text>
            </Pressable>

            <Pressable
              onPress={reopenDay}
              disabled={isStamping}
              accessibilityRole="button"
              style={{ minHeight: HIT_TARGET, justifyContent: 'center', marginTop: spacing[3] }}
            >
              <Text style={{ color: colors.receipt.groundMuted, textAlign: 'center', textDecorationLine: 'underline' }}>
                {t('receipt.undoStamp')}
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={{ marginTop: spacing[5] }}>
              <Text style={{ color: colors.receipt.groundText, fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {formatCountdown(t, remaining)}
              </Text>
              <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize, marginTop: 2 }}>
                {t('receipt.countdownLabel')}
              </Text>
            </View>

            <View style={{ marginTop: spacing[5] }}>
              <Text style={{ color: colors.receipt.groundText, fontSize: typography.xl.fontSize, fontWeight: '700', textAlign }}>
                <Text style={{ color: colors.receipt.accent }}>{receipt.closedCount}</Text>{' '}
                {t('receipt.ofTotal', { total: receipt.totalCount })}
              </Text>
              <Text style={{ color: colors.receipt.groundMuted, fontSize: typography.sm.fontSize, marginTop: 2, textAlign }}>
                {openCount > 0 ? t('receipt.remaining', { count: openCount }) : t('receipt.allClosed')}
              </Text>
            </View>

            <View style={[styles.segments, { flexDirection: rowDirection }]}>
              {Array.from({ length: Math.max(receipt.totalCount, 1) }, (_, index) => (
                <View
                  key={index}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor:
                      index < receipt.closedCount ? colors.receipt.accent : colors.border.subtle,
                  }}
                />
              ))}
            </View>

            <View style={[styles.paper, { backgroundColor: colors.receipt.paper, borderRadius: radii.xs }]}>
              <View style={[styles.paperHead, { flexDirection: rowDirection }]}>
                <Text style={{ color: colors.receipt.ink, fontWeight: '700', fontSize: typography.base.fontSize }}>
                  {t('receipt.title')}
                </Text>
                <Text style={{ color: colors.receipt.inkMuted, fontSize: typography.sm.fontSize }}>
                  {formatDate(receipt.date, locale)}
                </Text>
              </View>
              <View style={styles.rule} />

              {receipt.lines.length === 0 ? (
                <Text style={{ color: colors.receipt.inkMuted, paddingVertical: spacing[4] }}>
                  {t('receipt.empty')}
                </Text>
              ) : (
                receipt.lines.map((line) => (
                  <Pressable
                    key={`${line.kind}-${line.id}`}
                    onPress={() => void toggleLine(line)}
                    disabled={busyLineId === line.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: line.isDone }}
                    accessibilityLabel={line.title}
                    style={[styles.line, { flexDirection: rowDirection, minHeight: ROW_HEIGHT }]}
                  >
                    <View
                      style={[
                        styles.check,
                        line.isDone
                          ? { backgroundColor: colors.receipt.ink, borderColor: colors.receipt.ink }
                          : { borderColor: colors.receipt.lateInk, borderStyle: 'dashed' },
                      ]}
                    >
                      {line.isDone ? <Icon name="check" size={14} color={colors.receipt.paper} /> : null}
                    </View>

                    <View style={{ flex: 1, paddingHorizontal: spacing[2] }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: line.isDone ? colors.receipt.inkMuted : colors.receipt.ink,
                          fontSize: typography.base.fontSize,
                          fontWeight: line.isDone ? '400' : '600',
                          textDecorationLine: line.isDone ? 'line-through' : 'none',
                          textAlign,
                        }}
                      >
                        {line.title}
                      </Text>
                      {line.projectName ? (
                        <Text numberOfLines={1} style={{ color: colors.receipt.inkMuted, fontSize: 11, textAlign }}>
                          {line.projectName}
                        </Text>
                      ) : null}
                    </View>

                    <Text
                      style={{
                        color: colors.receipt.inkMuted,
                        fontSize: typography.sm.fontSize,
                        fontVariant: ['tabular-nums'],
                        textDecorationLine: line.isDone ? 'line-through' : 'none',
                      }}
                    >
                      {formatLineDuration(t, line.durationMinutes)}
                    </Text>
                  </Pressable>
                ))
              )}

              <View style={[styles.foot, { flexDirection: rowDirection }]}>
                <Text style={{ color: colors.receipt.ink, fontWeight: '700' }}>
                  {t('receipt.countdownLabel')}
                </Text>
                <Text style={{ color: colors.receipt.ink, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                  {formatCountdown(t, remaining)}
                </Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {receipt && !receipt.isClosed ? (
        <View
          style={[
            styles.bottomBar,
            { backgroundColor: colors.receipt.ground, borderTopColor: colors.border.subtle },
          ]}
        >
          <Pressable
            onPress={() => setQuickOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('receipt.quickAdd')}
            style={[styles.addButton, { borderColor: colors.receipt.groundMuted, borderRadius: radii.md }]}
          >
            <Icon name="plus" size={22} color={colors.receipt.groundText} />
          </Pressable>

          <Pressable
            onPress={stampDay}
            disabled={isStamping}
            accessibilityRole="button"
            style={[
              styles.stampButton,
              { borderColor: colors.receipt.accent, borderRadius: radii.md },
            ]}
          >
            <Text style={{ color: colors.receipt.accent, fontWeight: '700', fontSize: typography.base.fontSize }}>
              {t('receipt.stampAction')}
            </Text>
            <Text style={{ color: colors.receipt.groundMuted, fontSize: 11 }}>
              {formatStampHint(t, openCount, remaining)}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Modal visible={quickOpen} onClose={() => setQuickOpen(false)} title={t('home.quickTask')}>
        <TextInput
          value={quickTitle}
          onChangeText={setQuickTitle}
          placeholder={t('home.quickTaskPlaceholder')}
          placeholderTextColor={colors.text.muted}
          returnKeyType="done"
          onSubmitEditing={createQuickTask}
          blurOnSubmit={false}
          style={[
            styles.input,
            {
              color: colors.text.primary,
              backgroundColor: colors.bg.surfaceInset,
              borderColor: colors.border.subtle,
              borderRadius: radii.md,
              textAlign,
            },
          ]}
          autoFocus
        />
        <View style={{ flexDirection: rowDirection, gap: spacing[2], marginTop: spacing[4] }}>
          <Button variant="ghost" onPress={() => setQuickOpen(false)} style={{ flex: 1 }}>
            {t('common.cancel')}
          </Button>
          <Button onPress={createQuickTask} loading={quickSaving} style={{ flex: 1 }}>
            {t('common.save')}
          </Button>
        </View>
      </Modal>
    </View>
  );
}

function TallyRow({
  label,
  value,
  colors,
  rowDirection,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useTheme>['colors'];
  rowDirection: 'row' | 'row-reverse';
}) {
  return (
    <View
      style={{
        flexDirection: rowDirection,
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: colors.receipt.ruleDashed,
        borderStyle: 'dashed',
      }}
    >
      <Text style={{ color: colors.receipt.inkMuted }}>{label}</Text>
      <Text style={{ color: colors.receipt.ink, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The scroll view's content has no height of its own, so a spinner laid out
  // with flex would sit at the top edge with nothing under it.
  loadingBlock: { minHeight: 320, alignItems: 'center', justifyContent: 'center' },
  topline: { justifyContent: 'space-between', alignItems: 'center' },
  paper: { padding: 18, marginTop: 16, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  paperHead: { justifyContent: 'space-between', alignItems: 'baseline' },
  rule: { height: 2, backgroundColor: '#2A2520', marginTop: 10 },
  line: { alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#C9BFA9', borderStyle: 'dashed' },
  check: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 2,
    borderTopColor: '#2A2520',
  },
  stamp: {
    position: 'absolute',
    top: 14,
    start: 14,
    borderWidth: 2,
    borderColor: '#B23A2E',
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    transform: [{ rotate: '-7deg' }],
  },
  stampWord: { fontWeight: '700', fontSize: 14 },
  stampTime: { fontSize: 10 },
  eyebrow: { fontSize: 11, textAlign: 'center', marginTop: 24, letterSpacing: 1 },
  scoreRow: { alignItems: 'baseline', justifyContent: 'center', gap: 6 },
  score: { fontSize: 52, fontWeight: '700', fontVariant: ['tabular-nums'] },
  nextDay: {
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  primaryButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  segments: { gap: 6, marginTop: 16, marginBottom: 4 },
  bottomBar: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
  },
  addButton: {
    width: 56,
    minHeight: 56,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampButton: {
    flex: 1,
    minHeight: 56,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  input: { borderWidth: 1, paddingHorizontal: 12, minHeight: 44 },
});
