// Life OS Mobile — Search
// Standards: FR-SEARCH-001, NFR-A11Y-002
//
// Grouped results across every record type, recent records on an empty
// query, and every result opens the record it names.

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { routeForEntity, type RelatedItem, type SearchGroup } from '../src/lib/connected';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';
import { LoadError } from '../src/components/ui/LoadError';
import { Loading } from '../src/components/design';
import { apiClient } from '../src/services/api';

export default function SearchScreen() {
  const router = useRouter();
  const { colors, spacing, typography, radii } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();

  const [term, setTerm] = useState('');
  const [groups, setGroups] = useState<readonly SearchGroup[]>([]);
  const [recent, setRecent] = useState<readonly RelatedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const loadRecent = useCallback(async () => {
    try {
      const result = await apiClient.connected.searchRecent();
      setRecent(result.items);
    } catch {
      setRecent([]);
    }
  }, []);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  const run = useCallback(async (value: string) => {
    const query = value.trim();
    if (query.length < 2) {
      setGroups([]);
      setFailed(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const response = await apiClient.connected.searchGrouped(query, 6);
      setGroups(response.groups.filter((group) => group.items.length > 0));
    } catch {
      try {
        const legacy = await apiClient.search.query(query);
        const byType = new Map<string, RelatedItem[]>();
        for (const item of legacy.results) {
          const entry = item as unknown as RelatedItem;
          byType.set(entry.type, [...(byType.get(entry.type) ?? []), entry]);
        }
        setGroups([...byType.entries()].map(([type, items]) => ({ type, items })));
      } catch {
        setFailed(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void run(term), 250);
    return () => clearTimeout(timer);
  }, [term, run]);

  const open = (item: RelatedItem) => {
    const route = routeForEntity(item.type, item.id);
    if (route) router.push(route as never);
  };

  const labelFor = (type: string) => {
    const label = t(`connected.entity.${type}`);
    return label === `connected.entity.${type}` ? type : label;
  };

  const resultRow = (item: RelatedItem) => (
    <Pressable
      key={`${item.type}-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${labelFor(item.type)}: ${item.title}`}
      onPress={() => open(item)}
      style={{
        flexDirection: rowDirection,
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing[3],
        minHeight: 52,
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
          {[labelFor(item.type), item.meta, item.context].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </Pressable>
  );

  const showingRecent = term.trim().length < 2;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.canvas }}>
      <ScreenHeader title={t('search.title')} />
      <View style={{ padding: spacing[4], paddingBottom: spacing[2] }}>
        <Input
          value={term}
          onChangeText={setTerm}
          placeholder={t('connected.search.placeholder')}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => void run(term)}
          accessibilityLabel={t('connected.search.placeholder')}
        />
      </View>

      {failed ? (
        <LoadError onRetry={() => void run(term)} />
      ) : loading && groups.length === 0 && !showingRecent ? (
        <Loading />
      ) : showingRecent ? (
        recent.length > 0 ? (
          <ScrollView contentContainerStyle={{ padding: spacing[4], gap: spacing[2] }}>
            <Text style={{ color: colors.text.secondary, fontSize: typography.xs.fontSize, fontWeight: '700', textAlign }}>
              {t('connected.search.recent')}
            </Text>
            {recent.map(resultRow)}
          </ScrollView>
        ) : (
          <EmptyState title={t('connected.search.startTitle')} description={t('connected.search.startBody')} />
        )
      ) : groups.length === 0 ? (
        <EmptyState title={t('connected.search.noneTitle')} description={t('connected.search.noneBody')} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing[4], gap: spacing[3] }}>
          {groups.map((group) => (
            <View key={group.type} style={{ gap: spacing[2] }}>
              <Text style={{ color: colors.text.secondary, fontSize: typography.xs.fontSize, fontWeight: '700', textAlign }}>
                {labelFor(group.type)} · {group.items.length}
              </Text>
              {group.items.map(resultRow)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
