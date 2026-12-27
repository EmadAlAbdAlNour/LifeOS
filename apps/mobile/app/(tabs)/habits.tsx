// Life OS Mobile — Habits
// Standards: FR-HABIT-001..015, Non-Punitive Architecture, Medical Disclaimer

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, Alert } from 'react-native';
import { ChevronDown, ChevronUp, Flame } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type {
  HabitWithScheduleDto,
  HabitType,
  HabitRecordType,
} from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { formatNumber, formatPercent } from '../../src/lib/receipt-format';
import { apiClient } from '../../src/services/api';
import {
  Screen,
  PageHead,
  Card,
  CardHead,
  Row,
  Button,
  Pill,
  FilterRow,
  Sheet,
  Field,
  TextField,
  EmptyState,
  Loading,
  Figure,
} from '../../src/components/design';
import { emptyLink, habitDraftFrom, habitUpdateFrom, type HabitDraft, type LinkDraft } from '../../src/lib/edit-forms';
import { contextMeta } from '../../src/lib/connected';
import { EntityPicker } from '../../src/components/connected/EntityPicker';
import { AreaFilter, matchesArea, useAreas, type AreaFilterValue } from '../../src/components/connected/bits';
import { useCacheStamp } from '../../src/lib/use-cache-stamp';
import { CachedAt } from '../../src/components/ui/CachedAt';

type TypeFilter = 'ALL' | 'POSITIVE' | 'UNWANTED';

export default function HabitsScreen() {
  const router = useRouter();
  const { quickCheckIn, focus, open: openToken } = useLocalSearchParams<{ quickCheckIn?: string; focus?: string; open?: string }>();
  const quickCheckInHandled = useRef(false);
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, textAlign, rowDirection } = useTranslation();

  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const cachedAt = useCacheStamp('habits.list', habits);
  const [filterType, setFilterType] = useState<TypeFilter>('ALL');
  const { areas } = useAreas();
  const [areaFilter, setAreaFilter] = useState<AreaFilterValue>(null);
  // The disclaimer is a legal note, not the first thing to read every visit.
  const [noteOpen, setNoteOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // A load that failed is not a list with nothing in it.
  const [loadFailed, setLoadFailed] = useState(false);

  // Create
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<HabitType>('POSITIVE');
  const [newDesiredOutcome, setNewDesiredOutcome] = useState('');
  const [newTriggers, setNewTriggers] = useState('');
  const [newConsequences, setNewConsequences] = useState('');
  const [newGoal, setNewGoal] = useState<LinkDraft>(emptyLink);
  const [newArea, setNewArea] = useState<LinkDraft>(emptyLink);
  const [newReplacement, setNewReplacement] = useState<LinkDraft>(emptyLink);
  const [formError, setFormError] = useState('');

  // The record's one editor: fields, the check-in, the slip reflection, and
  // the only place a habit is deleted.
  const [editingHabit, setEditingHabit] = useState<HabitWithScheduleDto | null>(null);
  const [editDraft, setEditDraft] = useState<HabitDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipTrigger, setSlipTrigger] = useState('');
  const [slipEmotion, setSlipEmotion] = useState('');
  const [slipRecovery, setSlipRecovery] = useState('');

  const loadHabits = useCallback(async () => {
    try {
      const res = await apiClient.habits.list({ limit: 100 });
      setHabits(res);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  const focusOpened = useRef<string | null>(null);
  useEffect(() => {
    if (!focus || !openToken || focusOpened.current === openToken) return;
    const target = habits.find((habit) => habit.id === focus);
    if (!target) return;
    focusOpened.current = openToken;
    setEditingHabit(target);
    setEditDraft(habitDraftFrom(target));
    setEditError('');
  }, [focus, openToken, habits]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadHabits();
  };

  const handleRecord = useCallback(async (
    habitId: string,
    recordType: HabitRecordType,
    extra?: { contextNote?: string; emotionalState?: string; recoveryAction?: string }
  ) => {
    try {
      await apiClient.habits.records.create({
        habitDefinitionId: habitId,
        recordType,
        ...extra,
      });
      loadHabits();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  }, [loadHabits, t]);

  // The unwanted habit is the one with a slip flow, so it is the branch that
  // has to be named explicitly: an older stored value must not turn a habit
  // that is meant to be built into one that is being given up.
  const isUnwanted = (habit: HabitWithScheduleDto): boolean => habit.type === 'UNWANTED';

  // Plain words for the daily action: the clinical record type belongs in the
  // data, not on a button a person taps every morning.
  const recordLabel = (habit: HabitWithScheduleDto) =>
    isUnwanted(habit) ? t('habits.actionResisted') : t('habits.actionDone');

  const recordType = (habit: HabitWithScheduleDto): HabitRecordType =>
    isUnwanted(habit) ? 'RESISTED_TRIGGER' : 'REGULAR_COMPLETION';

  const handleCreate = async () => {
    if (!newTitle.trim()) {
      setFormError(t('common.required'));
      return;
    }
    setFormError('');
    try {
      await apiClient.habits.create({
        title: newTitle.trim(),
        type: newType,
        desiredOutcome: newDesiredOutcome.trim() || undefined,
        cues: newTriggers.trim() || undefined,
        consequences: newConsequences.trim() || undefined,
        goalId: newGoal.id,
        areaId: newArea.id,
        replacementHabitId: newReplacement.id,
      } as never);
      setNewTitle('');
      setNewDesiredOutcome('');
      setNewTriggers('');
      setNewConsequences('');
      setNewGoal(emptyLink);
      setNewArea(emptyLink);
      setNewReplacement(emptyLink);
      setCreateOpen(false);
      loadHabits();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const openHabit = (habit: HabitWithScheduleDto) => {
    setEditingHabit(habit);
    setEditDraft(habitDraftFrom(habit));
    setEditError('');
  };

  const closeHabit = () => {
    setEditingHabit(null);
    setEditDraft(null);
    setEditError('');
    setSlipOpen(false);
    setSlipTrigger('');
    setSlipEmotion('');
    setSlipRecovery('');
  };

  const handleSaveEdit = async () => {
    if (!editingHabit || !editDraft) return;
    if (!editDraft.title.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.habits.update(editingHabit.id, habitUpdateFrom(editDraft));
      closeHabit();
      loadHabits();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const deleteHabit = async (habit: HabitWithScheduleDto) => {
    try {
      await apiClient.habits.delete(habit.id);
      setHabits((prev) => prev.filter((item) => item.id !== habit.id));
      closeHabit();
      loadHabits();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteHabit = (habit: HabitWithScheduleDto) => {
    Alert.alert(t('habits.deleteHabit'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteHabit(habit) },
    ]);
  };

  const submitSlip = async () => {
    if (!editingHabit) return;
    await handleRecord(editingHabit.id, 'SLIP', {
      contextNote: slipTrigger.trim() || undefined,
      emotionalState: slipEmotion.trim() || undefined,
      recoveryAction: slipRecovery.trim() || undefined,
    });
    setSlipOpen(false);
    setSlipTrigger('');
    setSlipEmotion('');
    setSlipRecovery('');
    closeHabit();
  };

  const doneToday = (habit: HabitWithScheduleDto): boolean => Boolean(habit.todayRecord);

  const filteredHabits = habits.filter(
    (h) =>
      matchesArea(h, areaFilter) &&
      (filterType === 'ALL' || (filterType === 'UNWANTED' ? isUnwanted(h) : !isUnwanted(h)))
  );

  // The habit that most needs attention today leads: not checked in yet, and
  // the weakest week behind it. The rest are rows under it.
  const pendingHabits = filteredHabits.filter((habit) => !doneToday(habit));
  const focusHabit =
    (pendingHabits.length > 0 ? pendingHabits : filteredHabits)
      .slice()
      .sort((a, b) => (a.trends?.consistency7Days ?? 0) - (b.trends?.consistency7Days ?? 0))[0] ?? null;
  const listHabits = focusHabit
    ? filteredHabits.filter((habit) => habit.id !== focusHabit.id)
    : filteredHabits;

  // A generic quick check-in must never imply that an unwanted trigger was resisted.
  useEffect(() => {
    if (quickCheckIn !== '1') {
      quickCheckInHandled.current = false;
      return;
    }
    if (quickCheckInHandled.current || isLoading) return;
    quickCheckInHandled.current = true;
    const target = pendingHabits.find((habit) => habit.type === 'POSITIVE');
    if (target) void handleRecord(target.id, 'REGULAR_COMPLETION');
    router.setParams({ quickCheckIn: undefined });
  }, [quickCheckIn, isLoading, pendingHabits, router, handleRecord]);

  const habitMeta = (habit: HabitWithScheduleDto): string =>
    [
      isUnwanted(habit) ? t('habits.unwanted') : t('habits.positive'),
      // For an unwanted habit the seven-day consistency counts how often it was
      // performed, which is the opposite of the goal. The web app drops the
      // figure for that type; the phone printed it and argued with the habit.
      habit.trends && !isUnwanted(habit)
        ? `${t('habits.span7')} ${formatPercent(habit.trends.consistency7Days, locale)}`
        : null,
      doneToday(habit) ? t('habits.doneToday') : null,
      contextMeta(habit),
    ]
      .filter(Boolean)
      .join(' · ');

  const check = (habit: HabitWithScheduleDto) => (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: doneToday(habit) }}
      accessibilityLabel={recordLabel(habit)}
      hitSlop={10}
      onPress={() => void handleRecord(habit.id, recordType(habit))}
      style={{
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: doneToday(habit) ? home.accent : home.textMuted,
        backgroundColor: doneToday(habit) ? home.accent : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {doneToday(habit) ? <Text style={{ color: home.accentText, fontSize: 11 }}>✓</Text> : null}
    </Pressable>
  );

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <PageHead
          title={t('habits.title')}
          icon={<Flame size={20} />}
          tone="success"
          subtitle={t('habits.total', { count: habits.length })}
          action={<Button tone="success" label={t('habits.newHabit')} onPress={() => setCreateOpen(true)} />}
        />
        <CachedAt cachedAt={cachedAt} style={{ color: home.textMuted, textAlign }} />

        {/* Permanent medical disclaimer (FR-HABIT-015): still on the screen every
            time, as one quiet line that opens for the full wording. */}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: noteOpen }}
          accessibilityLabel={noteOpen ? t('habits.medicalDisclaimer') : t('habits.medicalNote')}
          onPress={() => setNoteOpen((open) => !open)}
          style={{ flexDirection: rowDirection, alignItems: 'center', gap: 4 }}
        >
          <Text
            numberOfLines={noteOpen ? undefined : 1}
            style={{ color: home.textMuted, fontSize: 11.5, lineHeight: 16, textAlign, flexShrink: 1 }}
          >
            {noteOpen ? t('habits.medicalDisclaimer') : t('habits.medicalNote')}
          </Text>
          {noteOpen ? (
            <ChevronUp size={12} color={home.textMuted} />
          ) : (
            <ChevronDown size={12} color={home.textMuted} />
          )}
        </Pressable>

        <FilterRow>
          {(['ALL', 'POSITIVE', 'UNWANTED'] as const).map((value) => (
            <Pill
              key={value}
              label={
                value === 'ALL'
                  ? t('habits.allHabits')
                  : value === 'POSITIVE'
                    ? t('habits.positive')
                    : t('habits.unwanted')
              }
              active={filterType === value}
              onPress={() => setFilterType(value)}
            />
          ))}
        </FilterRow>

        <AreaFilter value={areaFilter} onChange={setAreaFilter} areas={areas} />

        {isLoading ? (
          <Loading />
        ) : loadFailed && habits.length === 0 ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void loadHabits()} />
            </View>
          </Card>
        ) : habits.length === 0 ? (
          <Card>
            <EmptyState title={t('habits.noHabits')} description={t('habits.emptyDescription')} />
            <View style={{ marginTop: 12 }}>
              <Button tone="success" label={t('habits.newHabit')} onPress={() => setCreateOpen(true)} />
            </View>
          </Card>
        ) : (
          <>
            {focusHabit ? (
              <Card label={t('habits.focusLabel')}>
                <CardHead
                  title={t('habits.focusLabel')}
                  icon={<Flame size={17} />}
                  tone="success"
                />
                {/* The card's button is this record's one action; the box would be
                    the same action twice. */}
                <Row
                  first
                  title={focusHabit.title}
                  meta={habitMeta(focusHabit)}
                  onOpen={() => router.push(`/habit/${focusHabit.id}` as never)}
                />
                <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button tone="success"
                      label={recordLabel(focusHabit)}
                      onPress={() => void handleRecord(focusHabit.id, recordType(focusHabit))}
                    />
                  </View>
                </View>
              </Card>
            ) : null}

            {filteredHabits.length === 0 ? (
              <Card>
                <EmptyState title={t('habits.emptyTitle')} description={t('habits.type')} />
                <View style={{ marginTop: 12 }}>
                  <Button
                    label={t('common.all')}
                    variant="secondary"
                    onPress={() => setFilterType('ALL')}
                  />
                </View>
              </Card>
            ) : listHabits.length > 0 ? (
              <Card>
                <CardHead
                  title={t('habits.rowsHeading', { count: listHabits.length })}
                  icon={<Flame size={17} />}
                  tone="success"
                />
                {listHabits.map((habit, index) => (
                    <Row
                      key={habit.id}
                      first={index === 0}
                      title={habit.title}
                      meta={habitMeta(habit)}
                      check={check(habit)}
                      onOpen={() => router.push(`/habit/${habit.id}` as never)}
                    />
                  ))}
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* create */}
      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('habits.newHabit')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setCreateOpen(false)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="success" label={t('common.create')} onPress={() => void handleCreate()} />
            </View>
          </>
        }
      >
        <Field label={t('habits.habitTitle')}>
          <TextField value={newTitle} onChangeText={setNewTitle} autoFocus />
        </Field>
        <Field label={t('habits.habitType')}>
          <View style={{ flexDirection: rowDirection, gap: 8 }}>
            {(['POSITIVE', 'UNWANTED'] as const).map((value) => (
              <Pill
                key={value}
                label={value === 'POSITIVE' ? t('habits.positive') : t('habits.unwanted')}
                active={newType === value}
                onPress={() => setNewType(value)}
              />
            ))}
          </View>
        </Field>
        <Field label={t('habits.desiredOutcome')}>
          <TextField
            value={newDesiredOutcome}
            onChangeText={setNewDesiredOutcome}
            placeholder={t('habits.placeholderOutcome')}
          />
        </Field>
        {newType === 'UNWANTED' ? (
          <>
            <Field label={t('habits.cues')}>
              <TextField
                value={newTriggers}
                onChangeText={setNewTriggers}
                placeholder={t('habits.placeholderCues')}
                multiline
              />
            </Field>
            <Field label={t('habits.consequences')}>
              <TextField
                value={newConsequences}
                onChangeText={setNewConsequences}
                placeholder={t('habits.placeholderRelapse')}
                multiline
              />
            </Field>
          </>
        ) : null}
        <EntityPicker label={t('connected.link.goal')} type="goal" value={newGoal} onChange={setNewGoal} />
        <EntityPicker label={t('connected.link.area')} type="area" value={newArea} onChange={setNewArea} />
        <EntityPicker label={t('connected.link.replacement')} type="habit" value={newReplacement} onChange={setNewReplacement} />
        {formError ? <Text style={{ color: home.danger, fontSize: 12 }}>{formError}</Text> : null}
      </Sheet>

      {/* the record's editor */}
      <Sheet
        open={!!editingHabit}
        onClose={closeHabit}
        title={editingHabit?.title ?? t('habits.editHabit')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button
                label={t('habits.deleteHabit')}
                variant="danger"
                onPress={() => editingHabit && confirmDeleteHabit(editingHabit)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="success"
                label={t('common.save')}
                disabled={isSavingEdit}
                onPress={() => void handleSaveEdit()}
              />
            </View>
          </>
        }
      >
        {editingHabit ? (
          <>
            <View style={{ flexDirection: rowDirection, gap: 20 }}>
              <Figure
                label={t('habits.consistency7d')}
                value={formatPercent(editingHabit.trends?.consistency7Days ?? 0, locale)}
              />
              <Figure
                label={t('habits.consistency30d')}
                value={formatPercent(editingHabit.trends?.consistency30Days ?? 0, locale)}
              />
            </View>

            <View style={{ flexDirection: rowDirection, gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label={recordLabel(editingHabit)}
                  variant={doneToday(editingHabit) ? 'secondary' : 'primary'}
                  onPress={() => void handleRecord(editingHabit.id, recordType(editingHabit))}
                />
              </View>
              {isUnwanted(editingHabit) && !slipOpen ? (
                <View style={{ flex: 1 }}>
                  <Button
                    label={t('habits.logSlip')}
                    variant="secondary"
                    onPress={() => setSlipOpen(true)}
                  />
                </View>
              ) : null}
            </View>

            {slipOpen ? (
              <View style={{ gap: 12 }}>
                <Text style={{ color: home.textSecondary, fontSize: 12, textAlign }}>
                  {t('habits.slipTitle')}
                </Text>
                <Field label={t('habits.slipTrigger')}>
                  <TextField
                    value={slipTrigger}
                    onChangeText={setSlipTrigger}
                    placeholder={t('habits.placeholderTrigger')}
                    multiline
                  />
                </Field>
                <Field label={t('habits.slipEmotion')}>
                  <TextField
                    value={slipEmotion}
                    onChangeText={setSlipEmotion}
                    placeholder={t('habits.placeholderEmotion')}
                  />
                </Field>
                <Field label={t('habits.slipRecovery')}>
                  <TextField
                    value={slipRecovery}
                    onChangeText={setSlipRecovery}
                    placeholder={t('habits.placeholderRecovery')}
                    multiline
                  />
                </Field>
                <View style={{ flexDirection: rowDirection, gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={t('common.cancel')}
                      variant="secondary"
                      onPress={() => setSlipOpen(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button tone="success" label={t('common.save')} onPress={() => void submitSlip()} />
                  </View>
                </View>
              </View>
            ) : null}

            {editDraft ? (
              <>
                <Field label={t('habits.habitTitle')}>
                  <TextField
                    value={editDraft.title}
                    onChangeText={(next) => setEditDraft({ ...editDraft, title: next })}
                  />
                </Field>
                <Field label={t('habits.desiredOutcome')}>
                  <TextField
                    value={editDraft.desiredOutcome}
                    onChangeText={(next) => setEditDraft({ ...editDraft, desiredOutcome: next })}
                    placeholder={t('habits.placeholderOutcome')}
                  />
                </Field>
                <Field label={t('habits.cues')}>
                  <TextField
                    value={editDraft.cues}
                    onChangeText={(next) => setEditDraft({ ...editDraft, cues: next })}
                    placeholder={t('habits.placeholderCues')}
                    multiline
                  />
                </Field>
                <Field label={t('habits.consequences')}>
                  <TextField
                    value={editDraft.consequences}
                    onChangeText={(next) => setEditDraft({ ...editDraft, consequences: next })}
                    placeholder={t('habits.placeholderRelapse')}
                    multiline
                  />
                </Field>
                <EntityPicker label={t('connected.link.goal')} type="goal" value={editDraft.goal} onChange={(goal) => setEditDraft({ ...editDraft, goal })} />
                <EntityPicker label={t('connected.link.area')} type="area" value={editDraft.area} onChange={(area) => setEditDraft({ ...editDraft, area })} />
                <EntityPicker label={t('connected.link.replacement')} type="habit" value={editDraft.replacement} excludeIds={editingHabit ? [editingHabit.id] : undefined} onChange={(replacement) => setEditDraft({ ...editDraft, replacement })} />
                {editError ? <Text style={{ color: home.danger, fontSize: 12 }}>{editError}</Text> : null}
              </>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
