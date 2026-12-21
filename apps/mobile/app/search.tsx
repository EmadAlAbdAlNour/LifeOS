// Life OS Mobile — Search
// Standards: FR-SEARCH-001, NFR-A11Y-002
//
// One field over the three things a person looks for from the shell: tasks,
// notes and projects. The web shell searches the same three through the same
// route, so the answer is the same on both platforms.
//
// A result opens the thing it names. A task opens the tasks screen, a note
// opens the note itself, a project opens projects.

import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { SearchResultDto } from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { enumLabel, TASK_PRIORITY_KEYS } from '../src/lib/enums';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';
import { LoadError } from '../src/components/ui/LoadError';
import { apiClient } from '../src/services/api';

export default function SearchScreen() {
  const router = useRouter();
  const { colors, spacing, typography, radii } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();

  const [term, setTerm] = useState('');
  const [results, setResults] = useState<readonly SearchResultDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = useCallback(async (value: string) => {
    const query = value.trim();
    if (query.length < 2) {
      setResults([]);
      setFailed(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const response = await apiClient.search.query(query);
      setResults(response.results);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // One request per pause in typing, not one per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => void run(term), 250);
    return () => clearTimeout(timer);
  }, [term, run]);

  const open = (result: SearchResultDto) => {
    if (result.type === 'note') router.push(`/note/${result.id}`);
    else if (result.type === 'project') router.push('/(tabs)/projects');
    else router.push('/(tabs)/tasks');
  };

  // The route hands back the priority code for a task; the app translates its
  // own enums rather than printing them, the same as every other list.
  const metaFor = (result: SearchResultDto) =>
    result.type === 'task' && result.meta !== 'done'
      ? enumLabel(t, result.meta, TASK_PRIORITY_KEYS)
      : result.meta;

  const labelFor = (type: SearchResultDto['type']) =>
    type === 'note' ? t('search.notes') : type === 'project' ? t('search.projects') : t('search.tasks');

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.canvas }}>
      <ScreenHeader title={t('search.title')} />
      <View style={{ padding: spacing[4], paddingBottom: spacing[2] }}>
        <Input
          value={term}
          onChangeText={setTerm}
          placeholder={t('search.placeholder')}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => void run(term)}
          accessibilityLabel={t('search.placeholder')}
        />
      </View>

      {failed ? (
        <LoadError onRetry={() => void run(term)} />
      ) : term.trim().length < 2 ? (
        <EmptyState title={t('search.startTitle')} description={t('search.startBody')} />
      ) : !loading && results.length === 0 ? (
        <EmptyState title={t('search.noneTitle')} description={t('search.noneBody')} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => `${item.type}-${item.id}`}
          contentContainerStyle={{ padding: spacing[4], gap: spacing[2] }}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${labelFor(item.type)}: ${item.title}`}
              onPress={() => open(item)}
              style={{
                flexDirection: rowDirection,
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing[3],
                padding: spacing[3],
                borderRadius: radii.lg,
                backgroundColor: colors.bg.surface,
                borderWidth: 1,
                borderColor: colors.border.subtle,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ color: colors.text.primary, fontSize: typography.base.fontSize, fontWeight: '600', textAlign }}>
                  {item.title}
                </Text>
                <Text numberOfLines={1} style={{ color: colors.text.secondary, fontSize: typography.xs.fontSize, textAlign, marginTop: 2 }}>
                  {labelFor(item.type)} · {metaFor(item)}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
