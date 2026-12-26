// Life OS Mobile — One note, on its own page
// Standards: FR-NOTE-001..006, NFR-A11Y-002, FR-I18N-004
//
// The list is a list; a note opens here, full screen, and is written on the page
// itself: a heading looks like a heading, a bullet like a bullet, bold like bold.
// There is no Save button. The page writes as the text settles and on the way
// out, and says so in the bar. What is stored is markdown, the same markdown the
// web client reads, so the two clients keep sharing one format.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import { Icon } from '../../src/components/ui/Icon';
import { Modal } from '../../src/components/ui/Modal';
import { ActionSheet, type SheetAction } from '../../src/components/ui/ActionSheet';
import { NoteBodyEditor } from '../../src/components/notes/NoteBodyEditor';
import {
  ensureBlocks,
  firstStrongDirection,
  parseNoteBody,
  serializeNoteBody,
  type NoteBlock,
} from '../../src/lib/note-blocks';
import { formatDate } from '../../src/lib/receipt-format';
import { connectedOf } from '../../src/lib/connected';
import { emptyLink, noteParentOf, type LinkDraft } from '../../src/lib/edit-forms';
import { EntityPicker } from '../../src/components/connected/EntityPicker';
import { RelatedItems } from '../../src/components/connected/RelatedItems';
import { ToggleRow } from '../../src/components/connected/bits';
import { FilterRow, Pill } from '../../src/components/design';
import { ScrollView } from 'react-native';
import type { NoteParentType } from '@lifeos/contracts';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Long enough that a normal sentence is one write, short enough to feel live. */
const SAVE_DELAY_MS = 700;

export default function NoteScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const routeId = typeof params.id === 'string' ? params.id : '';
  const isNew = !routeId || routeId === 'new';

  const router = useRouter();
  const { colors, spacing, radii } = useTheme();
  const { t, locale, rowDirection, isRTL } = useTranslation();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => ensureBlocks([]));
  const [tags, setTags] = useState<readonly string[]>([]);
  const [isArchived, setIsArchived] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!isNew);
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const [sheetVisible, setSheetVisible] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [area, setArea] = useState<LinkDraft>(emptyLink);
  const [parentType, setParentType] = useState<NoteParentType | null>(null);
  const [parent, setParent] = useState<LinkDraft>(emptyLink);
  const [inInbox, setInInbox] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(isNew ? null : routeId);
  const [tagsVisible, setTagsVisible] = useState(false);
  const [tagsDraft, setTagsDraft] = useState('');
  // The keyboard's height, not just whether it is up: on Android the page makes
  // room for it itself, and the bar and the block being edited move with it.
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const titleRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const noteIdRef = useRef<string | null>(isNew ? null : routeId);
  const latest = useRef({
    title: '',
    content: '',
    tags: [] as readonly string[],
    areaId: null as string | null,
    parentType: null as NoteParentType | null,
    parentId: null as string | null,
    inInbox: false,
  });
  const dirty = useRef(false);
  const saving = useRef(false);
  const queued = useRef(false);
  const alive = useRef(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  const saveNow = useCallback(async () => {
    if (saving.current) {
      queued.current = true;
      return;
    }
    const snapshot = latest.current;
    const trimmedTitle = snapshot.title.trim();
    // A note with no title is not a note yet; it is saved the moment it has one.
    if (!trimmedTitle) return;

    saving.current = true;
    if (alive.current) setSaveState('saving');
    try {
      const linkFields = {
        areaId: snapshot.areaId,
        inInbox: snapshot.inInbox,
        parentType: snapshot.parentId ? snapshot.parentType : null,
        taskId: snapshot.parentType === 'TASK' ? snapshot.parentId : null,
        projectId: snapshot.parentType === 'PROJECT' ? snapshot.parentId : null,
        goalId: snapshot.parentType === 'GOAL' ? snapshot.parentId : null,
        habitDefinitionId: snapshot.parentType === 'HABIT' ? snapshot.parentId : null,
      };
      if (noteIdRef.current) {
        const saved = await apiClient.notes.update(noteIdRef.current, {
          title: trimmedTitle,
          content: snapshot.content,
          tags: snapshot.tags,
          ...linkFields,
        } as never);
        if (alive.current) {
          setCreatedAt(saved.createdAt);
          setUpdatedAt(saved.updatedAt);
        }
      } else {
        const created = await apiClient.notes.create({
          title: trimmedTitle,
          content: snapshot.content,
          tags: snapshot.tags,
          ...linkFields,
        } as never);
        noteIdRef.current = created.id;
        if (alive.current) setSavedNoteId(created.id);
        if (alive.current) {
          setCreatedAt(created.createdAt);
          setUpdatedAt(created.updatedAt);
        }
      }
      dirty.current = false;
      if (alive.current) setSaveState('saved');
    } catch {
      if (alive.current) setSaveState('error');
    } finally {
      saving.current = false;
      if (queued.current) {
        queued.current = false;
        void saveRef.current();
      }
    }
  }, []);
  saveRef.current = saveNow;

  const scheduleSave = useCallback(() => {
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      void saveRef.current();
    }, SAVE_DELAY_MS);
  }, []);

  const flush = useCallback(async () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (dirty.current) await saveRef.current();
  }, []);

  // Load the note itself: the list may be a cached page from another session.
  useEffect(() => {
    if (isNew) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const note = await apiClient.notes.get(routeId);
        if (cancelled) return;
        setTitle(note.title);
        setBlocks(ensureBlocks(parseNoteBody(note.content)));
        setTags(note.tags ?? []);
        setIsArchived(note.isArchived);
        setIsPinned(note.isPinned);
        setCreatedAt(note.createdAt);
        setUpdatedAt(note.updatedAt);
        const linked = connectedOf(note);
        const parentOf = noteParentOf(note);
        setArea({ id: linked.areaId ?? linked.area?.id ?? null, title: linked.area?.name ?? null });
        setParentType(parentOf.parentType);
        setParent({ id: parentOf.parentId, title: null });
        setInInbox(!!linked.inboxAt);
        latest.current = {
          title: note.title,
          content: note.content,
          tags: note.tags ?? [],
          areaId: linked.areaId ?? linked.area?.id ?? null,
          parentType: parentOf.parentType,
          parentId: parentOf.parentId,
          inInbox: !!linked.inboxAt,
        };
        noteIdRef.current = note.id;
      } catch {
        if (!cancelled) setSaveState('error');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeId, isNew]);

  // Leaving the page is a save point, whichever way it is left.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (dirty.current) void saveRef.current();
    };
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) =>
      setKeyboardHeight(event.endCoordinates?.height ?? 0)
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    latest.current = { ...latest.current, title: value };
    scheduleSave();
  };

  const handleBlocksChange = useCallback(
    (next: NoteBlock[]) => {
      setBlocks(next);
      latest.current = { ...latest.current, content: serializeNoteBody(next) };
      scheduleSave();
    },
    [scheduleSave]
  );

  const applyLinks = (patch: Partial<typeof latest.current>) => {
    latest.current = { ...latest.current, ...patch };
    scheduleSave();
  };

  const handleBack = async () => {
    await flush();
    router.back();
  };

  const saveTags = async () => {
    const parsed = tagsDraft
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    setTags(parsed);
    latest.current = { ...latest.current, tags: parsed };
    setTagsVisible(false);
    await saveRef.current();
  };

  const handleArchive = async () => {
    setSheetVisible(false);
    if (!noteIdRef.current) {
      router.back();
      return;
    }
    await flush();
    try {
      const updated = await apiClient.notes.update(noteIdRef.current, { isArchived: !isArchived });
      setIsArchived(updated.isArchived);
      setSaveState('saved');
      router.back();
    } catch {
      setSaveState('error');
    }
  };

  const handleDelete = () => {
    setSheetVisible(false);
    Alert.alert(t('notes.deleteNote'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          const target = noteIdRef.current;
          if (!target) {
            router.back();
            return;
          }
          void (async () => {
            try {
              await apiClient.notes.delete(target);
              noteIdRef.current = null;
              dirty.current = false;
              router.back();
            } catch {
              setSaveState('error');
            }
          })();
        },
      },
    ]);
  };

  const handleTogglePin = async () => {
    // Pinning is an update to a persisted note; don't race the first autosave.
    const targetId = noteIdRef.current;
    if (!targetId) {
      Alert.alert(t('notes.pin'), t('notes.saveBeforePin'));
      return;
    }
    try {
      const updated = await apiClient.notes.update(targetId, { isPinned: !isPinned });
      setIsPinned(updated.isPinned);
      setUpdatedAt(updated.updatedAt);
      setSheetVisible(false);
    } catch {
      setSaveState('error');
    }
  };

  const sheetActions: readonly SheetAction[] = [
    { key: 'pin', label: isPinned ? t('notes.unpin') : t('notes.pin'), icon: 'pin' },
    { key: 'tags', label: t('common.tags'), icon: 'edit' },
    { key: 'archive', label: isArchived ? t('notes.unarchive') : t('notes.archive'), icon: 'archive' },
    { key: 'delete', label: t('notes.deleteNote'), icon: 'trash', destructive: true },
  ];

  const handleSheetAction = (key: string) => {
    if (key === 'pin') {
      void handleTogglePin();
      return;
    }
    if (key === 'tags') {
      setSheetVisible(false);
      setTagsDraft(tags.join(', '));
      setTagsVisible(true);
      return;
    }
    if (key === 'archive') {
      void handleArchive();
      return;
    }
    if (key === 'delete') handleDelete();
  };

  // The title follows its own first strong character too: an English title in an
  // Arabic note should not be laid out from the right.
  // The header shows the date it was written. An edit made on another day is
  // worth naming; an edit made the same day is the same writing, and two dates
  // that read alike are only noise.
  const wasEditedLater =
    createdAt !== null &&
    updatedAt !== null &&
    new Date(updatedAt).toDateString() !== new Date(createdAt).toDateString();

  const titleDirection = firstStrongDirection(title) ?? (isRTL ? 'rtl' : 'ltr');
  const titleAlign = titleDirection === 'rtl' ? ('right' as const) : ('left' as const);

  const statusLabel =
    saveState === 'saving'
      ? t('notes.saving')
      : saveState === 'saved'
      ? t('notes.saved')
      : saveState === 'error'
      ? t('notes.notSaved')
      : '';

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader
        onBack={() => void handleBack()}
        action={
          <View style={[styles.headerAction, { flexDirection: rowDirection, gap: spacing[2] }]}>
            {statusLabel ? (
              <Pressable
                onPress={saveState === 'error' ? () => void saveRef.current() : undefined}
                accessibilityRole={saveState === 'error' ? 'button' : 'text'}
                accessibilityLabel={statusLabel}
                style={[styles.status, { flexDirection: rowDirection, gap: spacing[1] }]}
              >
                {saveState === 'saving' ? (
                  <ActivityIndicator size="small" color={colors.text.tertiary} />
                ) : saveState === 'saved' ? (
                  <Icon name="check" size={14} color={colors.feedback.success} />
                ) : null}
                <Text
                  style={[
                    styles.statusText,
                    { color: saveState === 'error' ? colors.feedback.error : colors.text.tertiary },
                  ]}
                >
                  {statusLabel}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setSheetVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={t('common.actions')}
              hitSlop={8}
              style={[styles.menuButton, { borderRadius: radii.full }]}
            >
              <Icon name="more" size={20} color={colors.text.secondary} />
            </Pressable>
          </View>
        }
      />

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.action.primary} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TextInput
            ref={titleRef}
            value={title}
            onChangeText={handleTitleChange}
            placeholder={t('notes.noteTitle')}
            placeholderTextColor={colors.text.tertiary}
            autoFocus={isNew}
            returnKeyType="next"
            accessibilityLabel={t('notes.noteTitle')}
            style={[
              styles.titleInput,
              {
                color: colors.text.primary,
                textAlign: titleAlign,
                writingDirection: titleDirection,
                paddingHorizontal: spacing[4],
                paddingTop: spacing[3],
              },
            ]}
          />

          {/* The date it was written stays on the page, in the read view and
              while it is being edited. When it has also been edited since, that
              second time appears only if it is far enough from the first to
              mean something. */}
          {createdAt ? (
            <View
              style={[
                styles.metaRow,
                { flexDirection: rowDirection, paddingHorizontal: spacing[4], gap: spacing[1] },
              ]}
            >
              {tags.length > 0 ? (
                <Text numberOfLines={1} style={[styles.meta, { color: colors.text.secondary }]}>
                  {tags.map((tag) => `#${tag}`).join('  ')}
                </Text>
              ) : null}
              {tags.length > 0 ? (
                <Text style={[styles.meta, { color: colors.text.tertiary }]}>·</Text>
              ) : null}
              <Text style={[styles.meta, { color: colors.text.tertiary }]}>
                {formatDate(createdAt, locale)}
              </Text>
              {wasEditedLater ? (
                <Text numberOfLines={1} style={[styles.meta, { color: colors.text.tertiary }]}>
                  · {t('notes.edited', { date: formatDate(updatedAt ?? createdAt, locale) })}
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={{ paddingHorizontal: spacing[4], paddingTop: spacing[2] }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: linksOpen }}
              accessibilityLabel={t('connected.related.title')}
              onPress={() => setLinksOpen((open) => !open)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text style={{ color: colors.action.primary, fontSize: 13, fontWeight: '600' }}>
                {t('connected.related.title')}
                {area.id || parent.id || inInbox ? ' · ●' : ''}
              </Text>
            </Pressable>
            {linksOpen ? (
              <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 10, paddingBottom: 12 }}>
                <FilterRow>
                  {(['TASK', 'PROJECT', 'GOAL', 'HABIT'] as const).map((value) => (
                    <Pill
                      key={value}
                      label={t(`connected.entity.${value.toLowerCase()}`)}
                      active={parentType === value}
                      onPress={() => {
                        setParentType(value);
                        setParent(emptyLink);
                        applyLinks({ parentType: value, parentId: null });
                      }}
                    />
                  ))}
                </FilterRow>
                {parentType ? (
                  <EntityPicker
                    label={t('connected.link.parent')}
                    type={parentType.toLowerCase() as 'task' | 'project' | 'goal' | 'habit'}
                    value={parent}
                    onChange={(next) => {
                      setParent(next);
                      applyLinks({ parentId: next.id });
                    }}
                  />
                ) : null}
                <EntityPicker
                  label={t('connected.link.area')}
                  type="area"
                  value={area}
                  onChange={(next) => {
                    setArea(next);
                    applyLinks({ areaId: next.id });
                  }}
                />
                <ToggleRow
                  label={t('connected.inbox.saveToInbox')}
                  value={inInbox}
                  onChange={(next) => {
                    setInInbox(next);
                    applyLinks({ inInbox: next });
                  }}
                />
                {savedNoteId && !savedNoteId.startsWith('pending-') ? (
                  <RelatedItems entityType="note" entityId={savedNoteId} />
                ) : null}
              </ScrollView>
            ) : null}
          </View>

          <NoteBodyEditor
            blocks={blocks}
            onChange={handleBlocksChange}
            keyboardHeight={keyboardHeight}
            bottomInset={insets.bottom}
          />
        </KeyboardAvoidingView>
      )}

      <ActionSheet
        visible={sheetVisible}
        title={title.trim() || t('notes.noteTitle')}
        actions={sheetActions}
        onSelect={handleSheetAction}
        onClose={() => setSheetVisible(false)}
      />

      <Modal visible={tagsVisible} onClose={() => setTagsVisible(false)} title={t('common.tags')}>
        <Input
          value={tagsDraft}
          onChangeText={setTagsDraft}
          placeholder={t('notes.placeholderTags')}
          autoFocus
        />
        <View style={{ flexDirection: rowDirection, gap: spacing[2] }}>
          <Button variant="primary" onPress={() => void saveTags()}>
            {t('common.save')}
          </Button>
          <Button variant="outline" onPress={() => setTagsVisible(false)}>
            {t('common.cancel')}
          </Button>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAction: {
    alignItems: 'center',
  },
  status: {
    alignItems: 'center',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  menuButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleInput: {
    fontSize: 22,
    fontWeight: '700',
    paddingBottom: 0,
  },
  metaRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingTop: 4,
  },
  meta: {
    fontSize: 12,
  },
});
