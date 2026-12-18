// Life OS Mobile — Notes list
// Standards: FR-NOTE-001..006, Full-Text Search, multi-tag filtering
//
// A notes screen is a list of notes. Every note is one row of the same weight,
// newest first, and tapping a row opens that note on its own page. There is no
// featured note at the top: the note you touched last is already the first row,
// which is where it belongs.

import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import type { NoteDto } from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { apiClient } from '../src/services/api';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';
import { LoadError } from '../src/components/ui/LoadError';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { useRtlScrollStart } from '../src/components/ui/useRtlScrollStart';
import { formatDate } from '../src/lib/receipt-format';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';

export default function NotesScreen() {
  const { colors, spacing, radii } = useTheme();
  const { t, locale, textAlign, rowDirection, isRTL } = useTranslation();
  const router = useRouter();
  // A horizontal row of chips opens at the reading start, which is the right
  // end in Arabic. Same fix the review strip uses.
  const { ref: tagRowRef, onContentSizeChange: onTagRowContentSizeChange } = useRtlScrollStart(isRTL);

  const [notes, setNotes] = useState<NoteDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  // Until the first answer arrives the list is unknown, not empty: painting the
  // empty state first reads as if every note had gone.
  const [hasLoaded, setHasLoaded] = useState(false);
  // Archiving a note has to leave a way back to it, or the note is gone from
  // the phone for good. The web has the same two-way switch.
  const [showArchived, setShowArchived] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const res = await apiClient.notes.list({ isArchived: showArchived });
      setNotes(res);
      setLoadFailed(false);
    } catch {
      // Offline fallback. If the cache had nothing, the list is unknown.
      setLoadFailed(true);
    } finally {
      setIsRefreshing(false);
      setHasLoaded(true);
    }
  }, [showArchived]);

  // Reloaded on focus, so a note written on its own page is in the list the
  // moment the user comes back to it.
  useFocusEffect(
    useCallback(() => {
      void loadNotes();
    }, [loadNotes])
  );

  const onRefresh = () => {
    setIsRefreshing(true);
    void loadNotes();
  };

  const openNote = (id: string) => {
    router.push(`/note/${id}`);
  };

  // Collect all unique tags
  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags || [])));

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

  // Newest first, every note the same weight.
  const sortedNotes = [...filteredNotes].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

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
              style={[styles.subtitle, { color: colors.text.secondary, textAlign, marginTop: 2 }]}
            >
              {t('notes.total', { count: notes.length })}
            </Text>
          </View>
          <Button
            variant="primary"
            size="sm"
            onPress={() => openNote('new')}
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
            ref={tagRowRef}
            onContentSizeChange={onTagRowContentSizeChange}
            horizontal
            showsHorizontalScrollIndicator={false}
            /* Without this the row takes the free height of the column it sits
               in, leaving a band of empty space between the chips and the notes
               below them. It is a row of chips: it should be as tall as them. */
            style={{ flexGrow: 0, flexShrink: 0 }}
            contentContainerStyle={[styles.tagFilterRow, { marginBottom: spacing[3] }]}
          >
            <View style={{ flexDirection: rowDirection, alignItems: 'center' }}>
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
            </View>
          </ScrollView>
        ) : null}

        {!hasLoaded ? null : loadFailed && notes.length === 0 ? (
          <LoadError
            onRetry={() => {
              setHasLoaded(false);
              void loadNotes();
            }}
          />
        ) : notes.length === 0 ? (
          <EmptyState
            iconName="notes"
            title={t('notes.noNotes')}
            description={t('notes.emptyDescription')}
            actionLabel={t('notes.newNote')}
            onAction={() => openNote('new')}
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
        ) : (
          <View>
            {sortedNotes.map((note) => (
              <Pressable
                key={note.id}
                onPress={() => openNote(note.id)}
                accessibilityRole="button"
                accessibilityLabel={note.title}
                style={({ pressed }) => [
                  styles.row,
                  {
                    borderBottomColor: colors.border.subtle,
                    backgroundColor: pressed ? colors.bg.surfaceRaised : 'transparent',
                    paddingVertical: spacing[3],
                  },
                ]}
              >
                <Text
                  style={[styles.noteTitle, { color: colors.text.primary, textAlign }]}
                  numberOfLines={2}
                >
                  {note.title}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.rowMeta, { color: colors.text.tertiary, textAlign, marginTop: 4 }]}
                >
                  {[
                    formatDate(note.createdAt, locale),
                    note.tags && note.tags.length > 0
                      ? note.tags.map((tag) => `#${tag}`).join('  ')
                      : null,
                  ]
                    .filter(Boolean)
                    .join('  ·  ')}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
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
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  rowMeta: {
    fontSize: 12,
  },
});
