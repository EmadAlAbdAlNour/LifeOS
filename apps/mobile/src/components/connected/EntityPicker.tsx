// Life OS Mobile — EntityPicker: one deterministic selector for every link
//
// Searchable, paged through GET /api/entities/options, with an explicit
// None/clear choice. Bottom-sheet style, following the app's Sheet. No
// inference: the user picks, or picks nothing.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { apiClient } from '../../services/api';
import type { EntityOption, PickerType } from '../../lib/connected';
import type { LinkDraft } from '../../lib/edit-forms';
import { Button, EmptyState, Field, Loading, SearchField, Sheet } from '../design';

export interface EntityPickerProps {
  readonly label: string;
  readonly type: PickerType;
  readonly value: LinkDraft;
  readonly onChange: (next: LinkDraft) => void;
  readonly excludeIds?: readonly string[];
  readonly disabled?: boolean;
}

const PAGE_SIZE = 20;

export function EntityPicker({ label, type, value, onChange, excludeIds, disabled }: EntityPickerProps) {
  const { home } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<EntityOption[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(
    async (nextQuery: string, nextPage: number, append: boolean) => {
      const request = ++requestRef.current;
      setLoading(true);
      setFailed(false);
      try {
        const result = await apiClient.connected.entityOptions(type, nextQuery.trim(), nextPage, PAGE_SIZE);
        if (request !== requestRef.current) return;
        const visible = result.items.filter((item) => !excludeIds?.includes(item.id));
        setItems((prev) => (append ? [...prev, ...visible] : visible));
        setPage(result.page);
        setHasMore(result.hasMore);
      } catch {
        if (request === requestRef.current) setFailed(true);
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [type, excludeIds]
  );

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => void load(query, 1, false), 250);
    return () => clearTimeout(timer);
  }, [open, query, load]);

  const choose = (next: LinkDraft) => {
    onChange(next);
    setOpen(false);
    setQuery('');
  };

  const displayTitle = value.title ?? (value.id ? t('connected.picker.selected', { title: value.id }) : null);

  return (
    <Field label={label}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${displayTitle ?? t('connected.picker.none')}`}
        accessibilityState={{ disabled: !!disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: rowDirection,
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minHeight: 44,
          backgroundColor: home.inset,
          borderRadius: 10,
          paddingVertical: 10,
          paddingHorizontal: 12,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        })}
      >
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: displayTitle ? home.textPrimary : home.textMuted,
            fontSize: 13,
            fontWeight: displayTitle ? '600' : '400',
            textAlign,
          }}
        >
          {displayTitle ?? t('connected.picker.none')}
        </Text>
        <ChevronDown size={16} color={home.textMuted} />
      </Pressable>

      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <SearchField value={query} onChange={setQuery} placeholder={t('connected.picker.search')} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('connected.picker.none')}
          accessibilityState={{ selected: !value.id }}
          onPress={() => choose({ id: null, title: null })}
          style={{
            flexDirection: rowDirection,
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 44,
            paddingVertical: 10,
            paddingHorizontal: 4,
          }}
        >
          <Text style={{ color: home.textSecondary, fontSize: 13.5, textAlign }}>
            {t('connected.picker.none')}
          </Text>
          {!value.id ? <Check size={16} color={home.accent} /> : null}
        </Pressable>

        {loading && items.length === 0 ? (
          <Loading />
        ) : failed ? (
          <View style={{ gap: 10 }}>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <Button label={t('common.retry')} variant="secondary" onPress={() => void load(query, 1, false)} />
          </View>
        ) : items.length === 0 ? (
          <EmptyState title={t('connected.picker.empty')} />
        ) : (
          items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              accessibilityState={{ selected: value.id === item.id }}
              onPress={() => choose({ id: item.id, title: item.title })}
              style={{
                flexDirection: rowDirection,
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                minHeight: 44,
                paddingVertical: 10,
                paddingHorizontal: 4,
                borderTopWidth: 1,
                borderTopColor: home.divider,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ color: home.textPrimary, fontSize: 13.5, fontWeight: '600', textAlign }}>
                  {item.title}
                </Text>
                {item.context ? (
                  <Text numberOfLines={1} style={{ color: home.textMeta, fontSize: 11, marginTop: 2, textAlign }}>
                    {item.context}
                  </Text>
                ) : null}
              </View>
              {value.id === item.id ? <Check size={16} color={home.accent} /> : null}
            </Pressable>
          ))
        )}

        {hasMore ? (
          <Button
            label={loading ? t('common.loading') : t('connected.picker.loadMore')}
            variant="secondary"
            disabled={loading}
            onPress={() => void load(query, page + 1, true)}
          />
        ) : null}
        {loading && items.length > 0 ? <ActivityIndicator color={home.accent} /> : null}
      </Sheet>
    </Field>
  );
}
