// Life OS Mobile — One note, on its own page
// Standards: FR-NOTE-001..006, NFR-A11Y-002, FR-I18N-004
//
// The list is a list; a note opens here, full screen, and is edited in place.
// There is no Save button: the page writes as the text settles and on the way
// out, and says so in the bar. The body is markdown, the same markdown the web
// client stores and renders, so the toolbar only ever types characters that
// already mean something.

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
import { FormatToolbar, type NoteFormatAction } from '../../src/components/notes/FormatToolbar';
import { applyFormat, type TextRange } from '../../src/lib/markdown-format';
import { formatDate } from '../../src/lib/receipt-format';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Long enough that a normal sentence is one write, short enough to feel live. */
const SAVE_DELAY_MS = 700;

export default function NoteScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const routeId = typeof params.id === 'string' ? params.id : '';
  const isNew = !routeId || routeId === 'new';

  const router = useRouter();
  const { colors, spacing, radii } = useTheme();
  const { t, locale, textAlign, rowDirection } = useTranslation();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<readonly string[]>([]);
  const [isArchived, setIsArchived] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!isNew);
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const [sheetVisible, setSheetVisible] = useState(false);
  const [tagsVisible, setTagsVisible] = useState(false);
  const [tagsDraft, setTagsDraft] = useState('');

  const [bodySelection, setBodySelection] = useState<TextRange>({ start: 0, end: 0 });
  const [pendingSelection, setPendingSelection] = useState<TextRange | undefined>(undefined);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const bodyRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const titleRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const noteIdRef = useRef<string | null>(isNew ? null : routeId);
  const latest = useRef({ title: '', content: '', tags: [] as readonly string[] });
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
      if (noteIdRef.current) {
        const saved = await apiClient.notes.update(noteIdRef.current, {
          title: trimmedTitle,
          content: snapshot.content,
          tags: snapshot.tags,
        });
        if (alive.current) setUpdatedAt(saved.updatedAt);
      } else {
        const created = await apiClient.notes.create({
          title: trimmedTitle,
          content: snapshot.content,
          tags: snapshot.tags,
        });
        noteIdRef.current = created.id;
        if (alive.current) setUpdatedAt(created.updatedAt);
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
        setContent(note.content);
        setTags(note.tags ?? []);
        setIsArchived(note.isArchived);
        setUpdatedAt(note.updatedAt);
        latest.current = { title: note.title, content: note.content, tags: note.tags ?? [] };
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
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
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

  const handleContentChange = (value: string) => {
    setContent(value);
    latest.current = { ...latest.current, content: value };
    scheduleSave();
  };

  const handleSelectionChange = (range: TextRange) => {
    setBodySelection(range);
    if (pendingSelection) setPendingSelection(undefined);
  };

  const handleFormat = (action: NoteFormatAction) => {
    const result = applyFormat(latest.current.content, bodySelection, action);
    setContent(result.text);
    latest.current = { ...latest.current, content: result.text };
    setBodySelection(result.selection);
    setPendingSelection(result.selection);
    scheduleSave();
    bodyRef.current?.focus();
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

  const sheetActions: readonly SheetAction[] = [
    { key: 'tags', label: t('common.tags'), icon: 'edit' },
    { key: 'archive', label: isArchived ? t('notes.unarchive') : t('notes.archive'), icon: 'archive' },
    { key: 'delete', label: t('notes.deleteNote'), icon: 'trash', destructive: true },
  ];

  const handleSheetAction = (key: string) => {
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
                    {
                      color:
                        saveState === 'error' ? colors.feedback.error : colors.text.tertiary,
                    },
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
            onSubmitEditing={() => bodyRef.current?.focus()}
            accessibilityLabel={t('notes.noteTitle')}
            style={[
              styles.titleInput,
              {
                color: colors.text.primary,
                textAlign,
                paddingHorizontal: spacing[4],
                paddingTop: spacing[3],
              },
            ]}
          />

          {tags.length > 0 || updatedAt ? (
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
              {tags.length > 0 && updatedAt ? (
                <Text style={[styles.meta, { color: colors.text.tertiary }]}>·</Text>
              ) : null}
              {updatedAt ? (
                <Text style={[styles.meta, { color: colors.text.tertiary }]}>
                  {formatDate(updatedAt, locale)}
                </Text>
              ) : null}
            </View>
          ) : null}

          <TextInput
            ref={bodyRef}
            value={content}
            onChangeText={handleContentChange}
            onSelectionChange={(event) => handleSelectionChange(event.nativeEvent.selection)}
            selection={pendingSelection}
            placeholder={t('notes.placeholderContent')}
            placeholderTextColor={colors.text.tertiary}
            multiline
            textAlignVertical="top"
            accessibilityLabel={t('notes.noteContent')}
            style={[
              styles.bodyInput,
              {
                color: colors.text.primary,
                textAlign,
                paddingHorizontal: spacing[4],
                paddingTop: spacing[2],
              },
            ]}
          />

          <FormatToolbar
            onFormat={handleFormat}
            bottomInset={keyboardVisible ? 0 : insets.bottom}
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
  bodyInput: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    paddingBottom: 8,
  },
});
