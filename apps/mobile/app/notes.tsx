// Life OS Mobile — Notes Screen
// Standards: FR-NOTE-001..006, Full-Text Search, Pinned Notes, Entity Linking

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  Alert,
} from 'react-native';
import type { NoteDto } from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { apiClient } from '../src/services/api';
import { FocusCard } from '../src/components/ui/FocusCard';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';
import { Modal } from '../src/components/ui/Modal';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { formatDate } from '../src/lib/receipt-format';
import { noteDraftFrom, noteUpdateFrom, type NoteDraft } from '../src/lib/edit-forms';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';

export default function NotesScreen() {
  const { colors, spacing, radii } = useTheme();
  const { t, locale, textAlign, rowDirection } = useTranslation();

  const [notes, setNotes] = useState<NoteDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Archiving a note has to leave a way back to it, or the note is gone from
  // the phone for good. The web has the same two-way switch.
  const [showArchived, setShowArchived] = useState(false);

  // New Note modal
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTags, setNoteTags] = useState('');
  const [formError, setFormError] = useState('');
  const [viewingNote, setViewingNote] = useState<NoteDto | null>(null);

  // Edit, archive and delete live on the note itself, in the sheet that opens
  // it: the row's job is to open the note, and the actions belong to what the
  // note is.
  const [editingNote, setEditingNote] = useState<NoteDto | null>(null);
  const [editDraft, setEditDraft] = useState<NoteDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const res = await apiClient.notes.list({ isArchived: showArchived });
      setNotes(res);
    } catch {
      // Offline fallback
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showArchived]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadNotes();
  };

  const handleCreateNote = async () => {
    if (!noteTitle.trim()) {
      setFormError(t('common.required'));
      return;
    }
    setFormError('');

    const parsedTags = noteTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await apiClient.notes.create({
        title: noteTitle.trim(),
        content: noteContent.trim() || '',
        tags: parsedTags,
      });
      setNoteTitle('');
      setNoteContent('');
      setNoteTags('');
      setCreateModalVisible(false);
      loadNotes();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error creating note');
    }
  };

  const openNoteEdit = (note: NoteDto) => {
    setViewingNote(null);
    setEditingNote(note);
    setEditDraft(noteDraftFrom(note));
    setEditError('');
  };

  const closeNoteEdit = () => {
    setEditingNote(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveNoteEdit = async () => {
    if (!editingNote || !editDraft) return;
    if (!editDraft.title.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.notes.update(editingNote.id, noteUpdateFrom(editDraft));
      closeNoteEdit();
      await loadNotes();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleArchive = async (note: NoteDto) => {
    setViewingNote(null);
    try {
      await apiClient.notes.update(note.id, { isArchived: !note.isArchived });
      await loadNotes();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const deleteNote = async (note: NoteDto) => {
    try {
      await apiClient.notes.delete(note.id);
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
      await loadNotes();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteNote = (note: NoteDto) => {
    Alert.alert(t('notes.deleteNote'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteNote(note) },
    ]);
  };

  // Collect all unique tags
  const allTags = Array.from(
    new Set(notes.flatMap((n) => n.tags || []))
  );

  // Filter notes (Search & Tag)
  const filteredNotes = notes.filter((note) => {
    if (selectedTag && !note.tags?.includes(selectedTag)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = note.title.toLowerCase().includes(q);
      const matchContent = note.content.toLowerCase().includes(q);
      if (!matchTitle && !matchContent) return false;
    }
    return true;
  });

  // The same order the web app uses: pinned first, then the note touched most
  // recently. The first one leads the screen, the rest are rows under it.
  const sortedNotes = [...filteredNotes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
  const focusNote = sortedNotes[0] ?? null;
  const listNotes = focusNote ? sortedNotes.slice(1) : sortedNotes;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={[styles.content, { padding: spacing[4], paddingBottom: 80 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.action.primary}
          />
        }
      >
        {/* Header */}
        <View style={[styles.header, { flexDirection: rowDirection, marginBottom: spacing[3] }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
              {t('notes.title')}
            </Text>
            <Text
              style={[
                styles.subtitle,
                { color: colors.text.secondary, textAlign, marginTop: 2 },
              ]}
            >
              {t('notes.total', { count: notes.length })}
            </Text>
          </View>
          <Button
            variant="primary"
            size="sm"
            onPress={() => setCreateModalVisible(true)}
            accessibilityLabel={t('notes.newNote')}
          >
            {t('notes.newNote')}
          </Button>
        </View>

        {/* Full-Text Search Input (FR-NOTE-003) */}
        <Input
          placeholder={t('notes.searchPlaceholder')}
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
          containerStyle={{ marginBottom: spacing[2] }}
        />

        {/* All notes / archived notes: the way back to anything archived here. */}
        <SegmentedControl
          options={[
            { value: 'all', label: t('notes.allNotes') },
            { value: 'archived', label: t('notes.archived') },
          ]}
          value={showArchived ? 'archived' : 'all'}
          onChange={(value) => setShowArchived(value === 'archived')}
          style={{ marginBottom: spacing[2] }}
        />

        {/* Tag Filters (FR-NOTE-004) */}
        {allTags.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            /* Without this the row takes the free height of the column it sits
               in, leaving a band of empty space between the chips and the note
               below them. It is a row of chips: it should be as tall as them. */
            style={{ flexGrow: 0, flexShrink: 0 }}
            contentContainerStyle={[styles.tagFilterRow, { marginBottom: spacing[3] }]}
          >
            <Pressable
              onPress={() => setSelectedTag(null)}
              style={[
                styles.tagChip,
                {
                  backgroundColor:
                    selectedTag === null ? colors.action.primary : colors.bg.surfaceRaised,
                  borderRadius: radii.full,
                  paddingVertical: spacing[1],
                  paddingHorizontal: spacing[3],
                  marginEnd: spacing[2],
                },
              ]}
            >
              <Text
                style={[
                  styles.tagText,
                  {
                    color: selectedTag === null ? colors.text.inverse : colors.text.secondary,
                  },
                ]}
              >
                {t('common.all')}
              </Text>
            </Pressable>

            {allTags.map((tag) => (
              <Pressable
                key={tag}
                onPress={() => setSelectedTag(selectedTag === tag ? null : tag)}
                style={[
                  styles.tagChip,
                  {
                    backgroundColor:
                      selectedTag === tag ? colors.action.primary : colors.bg.surfaceRaised,
                    borderRadius: radii.full,
                    paddingVertical: spacing[1],
                    paddingHorizontal: spacing[3],
                    marginEnd: spacing[2],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tagText,
                    {
                      color: selectedTag === tag ? colors.text.inverse : colors.text.secondary,
                    },
                  ]}
                >
                  #{tag}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {/* One focus per screen: the note touched most recently. */}
        {focusNote ? (
          <FocusCard
            label={t('notes.focusLabel')}
            title={focusNote.title}
            meta={[focusNote.isPinned ? t('notes.isPinned') : null, formatDate(focusNote.updatedAt, locale)]
              .filter(Boolean)
              .join(' · ')}
            actionLabel={t('notes.open')}
            onAction={() => setViewingNote(focusNote)}
          />
        ) : null}

        {notes.length === 0 ? (
          <EmptyState
            iconName="notes"
            title={t('notes.noNotes')}
            description={t('notes.emptyDescription')}
            actionLabel={t('notes.newNote')}
            onAction={() => setCreateModalVisible(true)}
          />
        ) : sortedNotes.length === 0 ? (
          <EmptyState
            iconName="search"
            title={t('notes.noNotes')}
            description={t('notes.searchPlaceholder')}
            actionLabel={t('common.all')}
            onAction={() => {
              setSearchQuery('');
              setSelectedTag(null);
            }}
          />
        ) : listNotes.length > 0 ? (
          <View>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.text.secondary, textAlign, marginBottom: spacing[2] },
              ]}
            >
              {t('notes.otherNotes', { count: listNotes.length })}
            </Text>
            {listNotes.map((note) => (
              <Pressable
                key={note.id}
                onPress={() => setViewingNote(note)}
                accessibilityRole="button"
                accessibilityLabel={note.title}
                style={{
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border.subtle,
                  paddingVertical: spacing[3],
                }}
              >
                <Text
                  style={[styles.noteTitle, { color: colors.text.primary, textAlign }]}
                  numberOfLines={2}
                >
                  {note.title}
                </Text>
                <View
                  style={[
                    styles.noteTagsRow,
                    { flexDirection: rowDirection, alignItems: 'center', marginTop: spacing[1] },
                  ]}
                >
                  {note.isPinned ? (
                    <Text
                      style={[
                        styles.rowMeta,
                        { color: colors.action.primary, marginEnd: spacing[2] },
                      ]}
                    >
                      {t('notes.isPinned')}
                    </Text>
                  ) : null}
                  <Text style={[styles.rowMeta, { color: colors.text.tertiary }]}>
                    {formatDate(note.updatedAt, locale)}
                  </Text>
                  {note.tags && note.tags.length > 0 ? (
                    <>
                      <Text style={[styles.rowMeta, { color: colors.text.tertiary }]}> · </Text>
                      <Text style={[styles.rowMeta, { color: colors.text.secondary }]}>
                        {note.tags.map((tag) => `#${tag}`).join(' ')}
                      </Text>
                    </>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* The note itself, read-only: the mobile app has no editor, so the
          focus and the rows open the text instead of a dead control. */}
      <Modal
        visible={viewingNote !== null}
        onClose={() => setViewingNote(null)}
        title={viewingNote?.title ?? ''}
      >
        <Text style={{ color: colors.text.secondary, textAlign, lineHeight: 22 }}>
          {viewingNote?.content}
        </Text>
        {viewingNote?.tags && viewingNote.tags.length > 0 ? (
          <Text style={{ color: colors.text.tertiary, textAlign, marginTop: spacing[3] }}>
            {viewingNote.tags.map((tag) => `#${tag}`).join(' ')}
          </Text>
        ) : null}

        {viewingNote ? (
          <View
            style={{
              flexDirection: rowDirection,
              flexWrap: 'wrap',
              gap: spacing[2],
              marginTop: spacing[4],
              paddingTop: spacing[3],
              borderTopWidth: 1,
              borderTopColor: colors.border.subtle,
            }}
          >
            <Button variant="secondary" size="sm" onPress={() => openNoteEdit(viewingNote)}>
              {t('notes.editNote')}
            </Button>
            <Button variant="outline" size="sm" onPress={() => void handleToggleArchive(viewingNote)}>
              {viewingNote.isArchived ? t('notes.unarchive') : t('notes.archive')}
            </Button>
            <Button variant="outline" size="sm" onPress={() => confirmDeleteNote(viewingNote)}>
              {t('notes.deleteNote')}
            </Button>
          </View>
        ) : null}
      </Modal>

      {/* Edit Note Modal */}
      <Modal
        visible={editingNote !== null}
        onClose={closeNoteEdit}
        title={t('notes.editNote')}
      >
        {editDraft ? (
          <>
            <Input
              label={t('notes.noteTitle')}
              value={editDraft.title}
              onChangeText={(value) => setEditDraft({ ...editDraft, title: value })}
              error={editError}
            />

            <Input
              label={t('notes.noteContent')}
              placeholder={t('notes.placeholderContent')}
              value={editDraft.content}
              onChangeText={(value) => setEditDraft({ ...editDraft, content: value })}
              multiline
              numberOfLines={8}
              style={{ minHeight: 160, textAlignVertical: 'top' }}
            />

            <Input
              label={t('common.tags')}
              placeholder={t('notes.placeholderTags')}
              value={editDraft.tags}
              onChangeText={(value) => setEditDraft({ ...editDraft, tags: value })}
            />

            <Button
              variant="primary"
              size="lg"
              onPress={handleSaveNoteEdit}
              loading={isSavingEdit}
              style={{ marginTop: spacing[3] }}
            >
              {t('common.save')}
            </Button>
          </>
        ) : null}
      </Modal>

      {/* Create Note Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title={t('notes.newNote')}
      >
        <Input
          label={t('notes.noteTitle')}
          value={noteTitle}
          onChangeText={setNoteTitle}
          error={formError}
          autoFocus
        />

        <Input
          label={t('notes.noteContent')}
          placeholder={t('notes.placeholderContent')}
          value={noteContent}
          onChangeText={setNoteContent}
          multiline
          numberOfLines={6}
          style={{ minHeight: 120, textAlignVertical: 'top' }}
        />

        <Input
          label={t('common.tags')}
          placeholder={t('notes.placeholderTags')}
          value={noteTags}
          onChangeText={setNoteTags}
        />

        <Button
          variant="primary"
          size="lg"
          onPress={handleCreateNote}
          style={{ marginTop: spacing[3] }}
        >
          {t('common.create')}
        </Button>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
  },
  tagFilterRow: {
    alignItems: 'center',
  },
  tagChip: {
    alignItems: 'center',
    justifyContent: 'center',
    // A chip is a small pill by design; the target around it is not small.
    minHeight: 32,
  },
  tagText: {
    fontSize: 13,
    fontWeight: '500',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  noteTitle: {
    fontSize: 16,
  },
  noteContent: {
    fontSize: 14,
    lineHeight: 20,
  },
  noteTagsRow: {
    flexWrap: 'wrap',
  },
  rowMeta: {
    fontSize: 12,
  },
});
