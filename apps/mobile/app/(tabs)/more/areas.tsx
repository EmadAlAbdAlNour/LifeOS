// Life OS Mobile — Life Areas management: create, rename, colour, icon,
// reorder, archive, hard-delete. Suggested set one tap when empty.

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, Compass, Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import {
  AREA_COLORS,
  AREA_ICONS,
  SUGGESTED_AREAS,
  areaTone,
  type LifeArea,
} from '../../../src/lib/connected';
import {
  Button,
  Card,
  EmptyState,
  Field,
  FilterRow,
  IconTile,
  Loading,
  PageHead,
  Pill,
  Row,
  Screen,
  Sheet,
  TextField,
} from '../../../src/components/design';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';

export default function AreasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home } = useTheme();
  const { t, textAlign, rowDirection } = useTranslation();
  const [areas, setAreas] = useState<LifeArea[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<LifeArea | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [colorTag, setColorTag] = useState<string>('blue');
  const [iconTag, setIconTag] = useState<string>('compass');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await apiClient.connected.listAreas(true);
      setAreas([...result].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = (areas ?? []).filter((area) => !area.archivedAt);
  const archived = (areas ?? []).filter((area) => !!area.archivedAt);

  const openEditor = (area: LifeArea | null) => {
    setEditing(area);
    setCreating(area === null);
    setName(area?.name ?? '');
    setColorTag(area?.colorTag ?? 'blue');
    setIconTag(area?.iconTag ?? 'compass');
    setError('');
  };

  const close = () => {
    setEditing(null);
    setCreating(false);
    setError('');
  };

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!name.trim()) {
      setError(t('common.required'));
      return;
    }
    void run(async () => {
      if (editing) {
        await apiClient.connected.updateArea(editing.id, { name: name.trim(), colorTag, iconTag });
      } else {
        await apiClient.connected.createArea({
          name: name.trim(),
          colorTag,
          iconTag,
          sortOrder: active.length,
        });
      }
      close();
    });
  };

  const addSuggested = () =>
    void run(async () => {
      for (const [index, suggested] of SUGGESTED_AREAS.entries()) {
        await apiClient.connected.createArea({
          name: t(`connected.areas.suggestedNames.${suggested.key}`),
          colorTag: suggested.colorTag,
          iconTag: suggested.iconTag,
          sortOrder: index,
        });
      }
    });

  const move = (area: LifeArea, direction: -1 | 1) => {
    const index = active.findIndex((item) => item.id === area.id);
    const neighbour = active[index + direction];
    if (!neighbour) return;
    void run(async () => {
      await apiClient.connected.updateArea(area.id, { sortOrder: neighbour.sortOrder ?? index + direction });
      await apiClient.connected.updateArea(neighbour.id, { sortOrder: area.sortOrder ?? index });
    });
  };

  const archive = (area: LifeArea) =>
    void run(async () => {
      await apiClient.connected.deleteArea(area.id);
      close();
    });

  const restore = (area: LifeArea) =>
    void run(async () => {
      await apiClient.connected.updateArea(area.id, { archived: false });
      close();
    });

  const hardDelete = (area: LifeArea) => {
    Alert.alert(t('connected.areas.hardDelete'), t('connected.areas.hardDeleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          void run(async () => {
            await apiClient.connected.deleteArea(area.id, true);
            close();
          }),
      },
    ]);
  };

  const areaRow = (area: LifeArea, index: number, list: LifeArea[]) => (
    <Row
      key={area.id}
      first={index === 0}
      title={area.name}
      meta={
        area.counts
          ? t('connected.areas.counts', { ...area.counts })
          : undefined
      }
      check={
        <IconTile tone={areaTone(area.colorTag)} size={34}>
          <Compass size={17} />
        </IconTile>
      }
      trailing={
        <View style={{ flexDirection: rowDirection, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('connected.areas.moveUp')}: ${area.name}`}
            disabled={busy || index === 0}
            onPress={() => move(area, -1)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: index === 0 ? 0.3 : 1 }}
          >
            <ChevronUp size={17} color={home.textMuted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('connected.areas.moveDown')}: ${area.name}`}
            disabled={busy || index === list.length - 1}
            onPress={() => move(area, 1)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: index === list.length - 1 ? 0.3 : 1 }}
          >
            <ChevronDown size={17} color={home.textMuted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('connected.areas.edit')}: ${area.name}`}
            disabled={busy}
            onPress={() => openEditor(area)}
            style={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}
          >
            <Text style={{ color: home.accent, fontSize: 12.5, fontWeight: '600' }}>{t('common.edit')}</Text>
          </Pressable>
        </View>
      }
      onOpen={() => router.push(`/more/area/${area.id}` as never)}
    />
  );

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}>
        <PageHead
          title={t('connected.areas.title')}
          subtitle={t('connected.areas.subtitle')}
          icon={<Compass size={20} />}
          tone="teal"
          action={
            <Button
              label={t('connected.areas.new')}
              icon={<Plus size={15} color={home.accentText} />}
              onPress={() => openEditor(null)}
            />
          }
        />

        {areas === null && !failed ? (
          <Loading />
        ) : failed ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
            </View>
          </Card>
        ) : active.length === 0 && archived.length === 0 ? (
          <Card>
            <EmptyState title={t('connected.areas.emptyTitle')} description={t('connected.areas.emptyBody')} />
            <View style={{ gap: 8, marginTop: 12 }}>
              <Button label={t('connected.areas.suggested')} disabled={busy} onPress={addSuggested} />
              <Button label={t('connected.areas.new')} variant="secondary" onPress={() => openEditor(null)} />
            </View>
          </Card>
        ) : (
          <>
            {active.length > 0 ? <Card>{active.map((area, index) => areaRow(area, index, active))}</Card> : null}
            {archived.length > 0 ? (
              <Card label={t('connected.areas.archived')}>
                <Text style={{ color: home.textMuted, fontSize: 11.5, fontWeight: '700', textAlign, marginBottom: 6 }}>
                  {t('connected.areas.archived')}
                </Text>
                {archived.map((area, index) => areaRow(area, index, archived))}
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>

      <Sheet
        open={creating || !!editing}
        onClose={close}
        title={editing ? t('connected.areas.edit') : t('connected.areas.new')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={close} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('common.save')} disabled={busy} onPress={save} />
            </View>
          </>
        }
      >
        <Field label={t('connected.areas.name')}>
          <TextField value={name} onChangeText={setName} placeholder={t('connected.areas.namePlaceholder')} />
        </Field>
        <Field label={t('connected.areas.color')}>
          <FilterRow>
            {AREA_COLORS.map((color) => (
              <Pill key={color} label={t(`connected.areas.colorNames.${color}`)} active={colorTag === color} onPress={() => setColorTag(color)} />
            ))}
          </FilterRow>
        </Field>
        <Field label={t('connected.areas.icon')}>
          <FilterRow>
            {AREA_ICONS.map((icon) => (
              <Pill key={icon} label={t(`connected.areas.iconNames.${icon}`)} active={iconTag === icon} onPress={() => setIconTag(icon)} />
            ))}
          </FilterRow>
        </Field>
        {editing ? (
          <View style={{ gap: 8 }}>
            {editing.archivedAt ? (
              <Button label={t('connected.areas.restore')} variant="secondary" disabled={busy} onPress={() => restore(editing)} />
            ) : (
              <Button label={t('connected.areas.archive')} variant="secondary" disabled={busy} onPress={() => archive(editing)} />
            )}
            <Button label={t('connected.areas.hardDelete')} variant="danger" disabled={busy} onPress={() => hardDelete(editing)} />
          </View>
        ) : null}
        {error ? <Text style={{ color: home.danger, fontSize: 12 }}>{error}</Text> : null}
      </Sheet>
    </Screen>
  );
}
