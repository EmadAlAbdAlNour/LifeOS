'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Layers } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  Button,
  Card,
  EmptyLine,
  EmptyState,
  Field,
  List,
  Page,
  PageHead,
  Row,
  RowAction,
  Sheet,
  TextInput,
} from '@/components/design';
import { useToast } from '@/components/ui/toast';
import {
  AREA_COLORS,
  AREA_ICONS,
  areaTileClass,
  connectedApi,
  type LifeArea,
} from '@/lib/connected';
import { AreaIcon } from '@/components/connected/shared';

const SUGGESTED: { key: string; colorTag: string; iconTag: string }[] = [
  { key: 'health', colorTag: 'green', iconTag: 'heart' },
  { key: 'work', colorTag: 'blue', iconTag: 'briefcase' },
  { key: 'family', colorTag: 'amber', iconTag: 'users' },
  { key: 'learning', colorTag: 'purple', iconTag: 'book' },
  { key: 'finance', colorTag: 'teal', iconTag: 'wallet' },
  { key: 'home', colorTag: 'red', iconTag: 'home' },
];

export default function AreasPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { showToast } = useToast();
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<LifeArea | 'new' | null>(null);
  const [name, setName] = useState('');
  const [colorTag, setColorTag] = useState<string>('blue');
  const [iconTag, setIconTag] = useState<string>('sparkles');
  const [confirmDelete, setConfirmDelete] = useState<LifeArea | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    connectedApi.areas
      .list(true)
      .then((rows) => {
        setAreas(Array.isArray(rows) ? rows : []);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : t('connected.common.error')))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const fail = (err: unknown) =>
    showToast({ type: 'error', title: t('common.error'), message: err instanceof Error ? err.message : undefined });

  const sorted = [...areas].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const visible = sorted.filter((area) => showArchived || !area.archivedAt);

  const openEditor = (area: LifeArea | 'new') => {
    setEditing(area);
    setName(area === 'new' ? '' : area.name);
    setColorTag(area === 'new' ? 'blue' : area.colorTag ?? 'blue');
    setIconTag(area === 'new' ? 'sparkles' : area.iconTag ?? 'sparkles');
  };

  const save = async () => {
    if (!editing || !name.trim()) return;
    setBusy(true);
    try {
      if (editing === 'new') {
        await connectedApi.areas.create({ name: name.trim(), colorTag, iconTag, sortOrder: areas.length });
        showToast({ type: 'success', title: t('connected.area.created') });
      } else {
        await connectedApi.areas.update(editing.id, { name: name.trim(), colorTag, iconTag });
        showToast({ type: 'success', title: t('connected.area.updated') });
      }
      setEditing(null);
      load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const move = async (area: LifeArea, delta: number) => {
    const index = sorted.findIndex((row) => row.id === area.id);
    const other = sorted[index + delta];
    if (!other) return;
    try {
      await connectedApi.areas.update(area.id, { sortOrder: other.sortOrder ?? index + delta });
      await connectedApi.areas.update(other.id, { sortOrder: area.sortOrder ?? index });
      load();
    } catch (err) {
      fail(err);
    }
  };

  const addSuggested = async () => {
    setBusy(true);
    try {
      for (const [index, item] of SUGGESTED.entries()) {
        await connectedApi.areas.create({
          name: t(`connected.area.suggested.${item.key}`),
          colorTag: item.colorTag,
          iconTag: item.iconTag,
          sortOrder: index,
        });
      }
      showToast({ type: 'success', title: t('connected.area.created') });
      load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHead
        title={t('connected.area.manage')}
        subtitle={t('connected.area.subtitle')}
        icon={<Layers size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="teal"
      >
        <span className="cx-detail-actions">
          <Button variant="ghost" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? t('connected.area.hideArchived') : t('connected.area.showArchived')}
          </Button>
          <Button onClick={() => openEditor('new')}>+ {t('connected.area.create')}</Button>
        </span>
      </PageHead>

      {loading ? (
        <Card>
          <EmptyLine>{t('connected.common.loading')}</EmptyLine>
        </Card>
      ) : error ? (
        <Card role="alert">
          <EmptyState title={t('connected.common.error')} description={error} action={<Button onClick={load}>{t('connected.common.retry')}</Button>} />
        </Card>
      ) : areas.length === 0 ? (
        <Card>
          <EmptyState
            title={t('connected.area.emptyTitle')}
            description={`${t('connected.area.emptyBody')} ${t('connected.area.suggestedBody')}`}
            action={
              <span className="cx-detail-actions">
                <Button onClick={() => void addSuggested()} disabled={busy}>
                  {t('connected.area.addSuggested')}
                </Button>
                <Button variant="ghost" onClick={() => openEditor('new')}>
                  + {t('connected.area.create')}
                </Button>
              </span>
            }
          />
          <p className="ui-empty-desc">
            {SUGGESTED.map((item) => t(`connected.area.suggested.${item.key}`)).join(' · ')}
          </p>
        </Card>
      ) : (
        <Card>
          <List>
            {visible.map((area) => (
              <Row
                key={area.id}
                check={
                  <span className={areaTileClass(area.colorTag)} aria-hidden="true">
                    <AreaIcon iconTag={area.iconTag} size={17} />
                  </span>
                }
                title={area.name}
                meta={
                  <>
                    {area.archivedAt ? <span>{t('connected.area.archived')}</span> : null}
                    {area.counts ? (
                      <span>
                        {t('connected.area.counts', {
                          tasks: area.counts.tasks,
                          projects: area.counts.projects,
                          goals: area.counts.goals,
                          habits: area.counts.habits,
                          notes: area.counts.notes,
                        })}
                      </span>
                    ) : null}
                  </>
                }
                onOpen={() => router.push(`/areas/${area.id}`)}
                actions={
                  <>
                    <RowAction onClick={() => void move(area, -1)}>{t('connected.area.moveUp')}</RowAction>
                    <RowAction onClick={() => void move(area, 1)}>{t('connected.area.moveDown')}</RowAction>
                    <RowAction onClick={() => openEditor(area)}>{t('connected.detail.edit')}</RowAction>
                    {area.archivedAt ? (
                      <RowAction
                        onClick={() =>
                          void connectedApi.areas.update(area.id, { archived: false }).then(load).catch(fail)
                        }
                      >
                        {t('connected.area.restore')}
                      </RowAction>
                    ) : (
                      <RowAction
                        onClick={() =>
                          void connectedApi.areas
                            .archive(area.id)
                            .then(() => {
                              showToast({ type: 'success', title: t('connected.area.archivedDone') });
                              load();
                            })
                            .catch(fail)
                        }
                      >
                        {t('connected.area.archive')}
                      </RowAction>
                    )}
                    <RowAction danger onClick={() => setConfirmDelete(area)}>
                      {t('connected.area.hardDelete')}
                    </RowAction>
                  </>
                }
              />
            ))}
          </List>
          {visible.length === 0 ? <EmptyLine>{t('connected.area.emptyTitle')}</EmptyLine> : null}
        </Card>
      )}

      <Sheet
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? t('connected.area.create') : t('connected.area.edit')}
        footer={
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void save()} disabled={busy || !name.trim()}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <form className="ui-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <Field label={t('connected.area.name')} htmlFor="area-name">
            <TextInput id="area-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          </Field>
          <Field label={t('connected.area.color')}>
            <div className="cx-swatch-row" role="group" aria-label={t('connected.area.color')}>
              {AREA_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`cx-swatch ui-tile ui-tile--${color}`}
                  aria-pressed={colorTag === color}
                  aria-label={t(`connected.area.colors.${color}`)}
                  onClick={() => setColorTag(color)}
                >
                  <span className={`cx-badge-dot cx-badge-dot--${color}`} aria-hidden="true" />
                </button>
              ))}
            </div>
          </Field>
          <Field label={t('connected.area.icon')}>
            <div className="cx-swatch-row" role="group" aria-label={t('connected.area.icon')}>
              {AREA_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  className="cx-icon-choice"
                  aria-pressed={iconTag === icon}
                  aria-label={t(`connected.area.icons.${icon}`)}
                  onClick={() => setIconTag(icon)}
                >
                  <AreaIcon iconTag={icon} size={18} />
                </button>
              ))}
            </div>
          </Field>
        </form>
      </Sheet>

      <Sheet
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={t('connected.area.hardDeleteTitle')}
        footer={
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                if (!confirmDelete) return;
                setBusy(true);
                void connectedApi.areas
                  .hardDelete(confirmDelete.id)
                  .then(() => {
                    showToast({ type: 'success', title: t('connected.area.deleted') });
                    setConfirmDelete(null);
                    load();
                  })
                  .catch(fail)
                  .finally(() => setBusy(false));
              }}
            >
              {t('connected.area.hardDelete')}
            </Button>
          </div>
        }
      >
        <p className="ui-empty-desc">
          <bdi>{confirmDelete?.name}</bdi> — {t('connected.area.hardDeleteBody')}
        </p>
      </Sheet>
    </Page>
  );
}
