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
} from 'react-native';
import type { NoteDto } from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Modal } from '../../src/components/ui/Modal';
import { Icon } from '../../src/components/ui/Icon';

export default function NotesScreen() {
  const { colors, spacing, radii } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();

  const [notes, setNotes] = useState<NoteDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // New Note modal
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTags, setNoteTags] = useState('');
  const [formError, setFormError] = useState('');

  const loadNotes = useCallback(async () => {
    try {
      const res = await apiClient.notes.list();
      setNotes(res);
    } catch {
      // Offline fallback
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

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

  const pinnedNotes = filteredNotes.filter((n) => n.isPinned);
  const regularNotes = filteredNotes.filter((n) => !n.isPinned);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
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
              {notes.length} {t('notes.title').toLowerCase()}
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

        {/* Tag Filters (FR-NOTE-004) */}
        {allTags.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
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

        {/* Pinned Notes Section (FR-NOTE-005) */}
        {pinnedNotes.length > 0 ? (
          <View style={{ marginBottom: spacing[3] }}>
            <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginBottom: spacing[2] }]}>
              <Icon name="pin" size={13} color={colors.text.secondary} />
              <Text
                style={[
                  styles.sectionLabel,
                  { color: colors.text.secondary, marginStart: 4 },
                ]}
              >
                {t('notes.pinned')}
              </Text>
            </View>
            {pinnedNotes.map((note) => (
              <Card key={note.id} style={{ marginBottom: spacing[2] }}>
                <Text
                  style={[
                    styles.noteTitle,
                    { color: colors.text.primary, textAlign, fontWeight: '600' },
                  ]}
                >
                  {note.title}
                </Text>
                {note.content ? (
                  <Text
                    style={[
                      styles.noteContent,
                      { color: colors.text.secondary, textAlign, marginTop: spacing[1] },
                    ]}
                    numberOfLines={3}
                  >
                    {note.content}
                  </Text>
                ) : null}
                {note.tags && note.tags.length > 0 ? (
                  <View
                    style={[
                      styles.noteTagsRow,
                      { flexDirection: rowDirection, marginTop: spacing[2] },
                    ]}
                  >
                    {note.tags.map((tag) => (
                      <Badge key={tag} label={`#${tag}`} style={{ marginEnd: spacing[1] }} />
                    ))}
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        ) : null}

        {/* Regular Notes Section */}
        {notes.length === 0 ? (
          <EmptyState
            iconName="notes"
            title={t('notes.noNotes')}
            description={t('notes.emptyDescription')}
            actionLabel={t('notes.newNote')}
            onAction={() => setCreateModalVisible(true)}
          />
        ) : regularNotes.length === 0 && pinnedNotes.length === 0 ? (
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
        ) : (
          regularNotes.map((note) => (
            <Card key={note.id} style={{ marginBottom: spacing[2] }}>
              <Text
                style={[
                  styles.noteTitle,
                  { color: colors.text.primary, textAlign, fontWeight: '600' },
                ]}
              >
                {note.title}
              </Text>
              {note.content ? (
                <Text
                  style={[
                    styles.noteContent,
                    { color: colors.text.secondary, textAlign, marginTop: spacing[1] },
                  ]}
                  numberOfLines={3}
                >
                  {note.content}
                </Text>
              ) : null}
              {note.tags && note.tags.length > 0 ? (
                <View
                  style={[
                    styles.noteTagsRow,
                    { flexDirection: rowDirection, marginTop: spacing[2] },
                  ]}
                >
                  {note.tags.map((tag) => (
                    <Badge key={tag} label={`#${tag}`} style={{ marginEnd: spacing[1] }} />
                  ))}
                </View>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>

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
          placeholder="Markdown supported..."
          value={noteContent}
          onChangeText={setNoteContent}
          multiline
          numberOfLines={6}
          style={{ minHeight: 120, textAlignVertical: 'top' }}
        />

        <Input
          label={t('common.tags')}
          placeholder="e.g. personal, idea, finance (comma separated)"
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
});
