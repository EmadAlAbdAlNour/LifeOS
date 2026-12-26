// Life OS Mobile — Notes
// Standards: FR-NOTE-001..006, full-text search, multi-tag filtering
//
// A notes screen is a list of notes. Every note is one row of the same weight,
// newest first, and tapping a row opens that note on its own page. There is no
// featured note at the top: the note you touched last is already the first row,
// which is where it belongs.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { NoteDto } from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import { formatDate, formatHashtag } from '../../../src/lib/receipt-format';
import {
  Screen,
  PageHead,
  Card,
  Row,
  Button,
  Pill,
  FilterRow,
  SearchField,
  EmptyState,
} from '../../../src/components/design';
import { StickyNote } from 'lucide-react-native';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { connectedOf, contextMeta } from '../../../src/lib/connected';
import { AreaFilter, matchesArea, useAreas, type AreaFilterValue } from '../../../src/components/connected/bits';

export default function NotesScreen() {
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, textAlign } = useTranslation();
  const router = useRouter();
  const { quickAdd } = useLocalSearchParams<{ quickAdd?: string }>();
  const quickAddHandled = useRef(false);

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
  const { areas } = useAreas();
  const [areaFilter, setAreaFilter] = useState<AreaFilterValue>(null);

  const loadNotes = useCallback(async () => {
    try {
      const res = await apiClient.notes.list({ isArchived: showArchived });
      setNotes(res);
      setLoadFailed(false);
    } catch {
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

  const openNote = useCallback((id: string) => {
    router.push(`/note/${id}`);
  }, [router]);

  useEffect(() => {
    if (quickAdd !== 'note') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    openNote('new');
    router.setParams({ quickAdd: undefined });
  }, [quickAdd, router, openNote]);

  const allTags = Array.from(new Set(notes.flatMap((note) => note.tags || [])));

  const filteredNotes = notes.filter((note) => {
    if (!matchesArea(note, areaFilter)) return false;
    if (selectedTag && !note.tags?.includes(selectedTag)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = note.title.toLowerCase().includes(q);
      const matchContent = note.content.toLowerCase().includes(q);
      if (!matchTitle && !matchContent) return false;
    }
    return true;
  });

  // Pinned notes lead; recency orders notes within each group.
  const sortedNotes = [...filteredNotes].sort(
    (a, b) => Number(b.isPinned) - Number(a.isPinned)
      || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <PageHead
          title={t('notes.title')}
          icon={<StickyNote size={20} />}
          tone="accent"
          subtitle={t('notes.total', { count: notes.length })}
          action={<Button label={t('notes.newNote')} onPress={() => openNote('new')} />}
        />

        <SearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t('notes.searchPlaceholder')}
        />

        <FilterRow>
          <Pill
            label={t('notes.allNotes')}
            active={!showArchived}
            onPress={() => setShowArchived(false)}
          />
          <Pill
            label={t('notes.archived')}
            active={showArchived}
            onPress={() => setShowArchived(true)}
          />
        </FilterRow>

        <AreaFilter value={areaFilter} onChange={setAreaFilter} areas={areas} />

        {allTags.length > 0 ? (
          <View style={{ gap: 6 }}>
            <Text style={{ color: home.textMuted, fontSize: 11.5, textAlign }}>{t('common.tags')}</Text>
            {/* No "all" pill: with no tag chosen every note is already shown, so a
                second selected "all" would compete with the archive switch. */}
            <FilterRow>
              {allTags.map((tag) => (
                <Pill
                  key={tag}
                  // The hash is neutral, so without a right-to-left mark the pill
                  // paints it at the wrong end of the word.
                  label={formatHashtag(tag)}
                  active={selectedTag === tag}
                  onPress={() => setSelectedTag(selectedTag === tag ? null : tag)}
                />
              ))}
            </FilterRow>
          </View>
        ) : null}

        {!hasLoaded ? null : loadFailed && notes.length === 0 ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button
                label={t('common.retry')}
                variant="secondary"
                onPress={() => {
                  setHasLoaded(false);
                  void loadNotes();
                }}
              />
            </View>
          </Card>
        ) : notes.length === 0 ? (
          <Card>
            <EmptyState title={t('notes.emptyTitle')} description={t('notes.emptyDescription')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('notes.newNote')} onPress={() => openNote('new')} />
            </View>
          </Card>
        ) : sortedNotes.length === 0 ? (
          <Card>
            <EmptyState title={t('notes.noNotes')} description={t('notes.searchPlaceholder')} />
            <View style={{ marginTop: 12 }}>
              <Button
                label={t('common.all')}
                variant="secondary"
                onPress={() => {
                  setSearchQuery('');
                  setSelectedTag(null);
                }}
              />
            </View>
          </Card>
        ) : (
          <Card>
            {sortedNotes.map((note, index) => (
              <Row
                key={note.id}
                first={index === 0}
                title={note.title}
                chip={
                  note.isPinned ? (
                    <Pill label={t('notes.isPinned')} active />
                  ) : connectedOf(note).inboxAt ? (
                    <Pill label={t('connected.inbox.inInbox')} active />
                  ) : undefined
                }
                meta={[
                  formatDate(note.updatedAt, locale),
                  note.tags && note.tags.length > 0
                    ? note.tags.map((tag) => formatHashtag(tag)).join('  ')
                    : null,
                  contextMeta(note),
                ]
                  .filter(Boolean)
                  .join('  ·  ')}
                onOpen={() => openNote(note.id)}
              />
            ))}
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}
