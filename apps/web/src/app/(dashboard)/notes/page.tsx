'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { formatHashtag } from '@/lib/i18n/format-duration';
import { keepWordHyphens } from '@/lib/text';
import { apiClient } from '@/lib/api';
import type { NoteDto, ProjectDto, GoalDto, TaskDto, HabitWithScheduleDto } from '@lifeos/contracts';
import {
  Button,
  Card,
  Chip,
  EmptyLine,
  EmptyState,
  Field,
  FilterChip,
  FocusCard,
  List,
  Page,
  PageHead,
  Row,
  RowAction,
  SearchField,
  Sheet,
  TextInput,
} from '@/components/design';
import { StickyNote } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { SafeMarkdown } from '@/lib/markdown/safe-markdown';
import { sanitizeDownloadFilename } from '@/lib/export/filename';
import { DataText } from '@/components/ui/data-text';
import { formatNoteSelection, type NoteFormatAction } from '@/lib/markdown/editor-format';
import { EntityPicker } from '@/components/connected/entity-picker';
import { AreaFilterChips, ContextMeta } from '@/components/connected/shared';
import type { NoteX } from '@/lib/connected';

export default function NotesPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const router = useRouter();

  const [notes, setNotes] = useState<NoteDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [areaFilter, setAreaFilter] = useState('');

  // Modals
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeNote, setActiveNote] = useState<NoteDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Editor State
  const [editorTitle, setEditorTitle] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [editorTags, setEditorTags] = useState('');
  const [editorProjectId, setEditorProjectId] = useState('');
  const [editorGoalId, setEditorGoalId] = useState('');
  const [editorTaskId, setEditorTaskId] = useState('');
  const [editorHabitId, setEditorHabitId] = useState('');
  const [editorIsPinned, setEditorIsPinned] = useState(false);
  const [editorAreaId, setEditorAreaId] = useState('');
  const [editorInInbox, setEditorInInbox] = useState(false);
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const applyEditorFormat = (action: NoteFormatAction) => {
    const editor = editorRef.current;
    if (!editor) return;
    const result = formatNoteSelection(editorContent, editor.selectionStart, editor.selectionEnd, action);
    setEditorContent(result.value);
    requestAnimationFrame(() => {
      editor.focus();
      editor.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  const fetchNotes = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {
        isArchived: showArchived,
      };
      if (searchQuery.trim()) filter.search = searchQuery.trim();
      if (selectedTag !== 'ALL') filter.tag = selectedTag;
    if (areaFilter) filter.areaId = areaFilter;
      if (areaFilter) filter.areaId = areaFilter;

      const [notesData, projs, gls, tsks, hbts] = await Promise.all([
        apiClient.notes.list(filter),
        apiClient.projects.list().catch(() => []),
        apiClient.goals.list().catch(() => []),
        apiClient.tasks.list().catch(() => []),
        apiClient.habits.list().catch(() => []),
      ]);

      setNotes(notesData);
      setProjects(projs);
      setGoals(gls);
      setTasks(tsks);
      setHabits(hbts);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [searchQuery, selectedTag, showArchived, areaFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {
      isArchived: showArchived,
    };
    if (searchQuery.trim()) filter.search = searchQuery.trim();
    if (selectedTag !== 'ALL') filter.tag = selectedTag;
    if (areaFilter) filter.areaId = areaFilter;

    Promise.all([
      apiClient.notes.list(filter),
      apiClient.projects.list().catch(() => []),
      apiClient.goals.list().catch(() => []),
      apiClient.tasks.list().catch(() => []),
      apiClient.habits.list().catch(() => []),
    ])
      .then(([notesData, projs, gls, tsks, hbts]) => {
        if (!active) return;
        setNotes(notesData);
        setProjects(projs);
        setGoals(gls);
        setTasks(tsks);
        setHabits(hbts);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t('common.error'));
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchQuery, selectedTag, showArchived, areaFilter, t]);

  const openCreateNoteModal = () => {
    router.push('/notes/new');
  };

  const openEditNoteModal = (note: NoteDto) => {
    router.push(`/notes/${note.id}`);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorTitle.trim()) return;

    setIsSubmitting(true);
    try {
      const parsedTags = editorTags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (activeNote) {
        await apiClient.notes.update(activeNote.id, {
          title: editorTitle.trim(),
          content: editorContent,
          tags: parsedTags,
          projectId: editorProjectId || null,
          goalId: editorGoalId || null,
          taskId: editorTaskId || null,
          habitDefinitionId: editorHabitId || null,
          areaId: editorAreaId || null,
          inInbox: editorInInbox,
          isPinned: editorIsPinned,
        });
        showToast({ type: 'success', title: t('notes.updateSuccess') });
      } else {
        await apiClient.notes.create({
          title: editorTitle.trim(),
          content: editorContent,
          tags: parsedTags,
          projectId: editorProjectId || null,
          goalId: editorGoalId || null,
          taskId: editorTaskId || null,
          habitDefinitionId: editorHabitId || null,
          areaId: editorAreaId || null,
          inInbox: editorInInbox,
          isPinned: editorIsPinned,
        });
        showToast({ type: 'success', title: t('notes.createSuccess') });
      }

      setIsNoteModalOpen(false);
      fetchNotes();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePin = async (note: NoteDto) => {
    try {
      await apiClient.notes.update(note.id, { isPinned: !note.isPinned });
      fetchNotes();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleToggleArchive = async (note: NoteDto) => {
    try {
      await apiClient.notes.update(note.id, { isArchived: !note.isArchived });
      showToast({
        type: 'info',
        title: note.isArchived ? t('notes.unarchived') : t('notes.archived'),
      });
      fetchNotes();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleSingleExport = async (note: NoteDto) => {
    try {
      const md = await apiClient.notes.exportMarkdown(note.id);
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', sanitizeDownloadFilename(note.title));
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast({ type: 'success', title: t('notes.exportSuccess') });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleBatchExport = async () => {
    try {
      const data = await apiClient.notes.exportBatch();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `lifeos-notes-batch-export.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast({ type: 'success', title: t('notes.batchExportSuccess') });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteNote = async () => {
    if (!activeNote) return;

    setIsSubmitting(true);
    try {
      await apiClient.notes.delete(activeNote.id);
      showToast({ type: 'success', title: t('notes.deleteSuccess') });
      setIsDeleteModalOpen(false);
      setActiveNote(null);
      fetchNotes();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Collect all unique tags across notes
  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags || [])));

  // Sort notes: pinned first, then newest
  const sortedNotes = [...notes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  // The note touched most recently leads; the rest are rows under it, so the
  // page has one thing to read first instead of a wall of equal cards.
  const focusNote = sortedNotes[0] ?? null;
  const listNotes = focusNote ? sortedNotes.slice(1) : sortedNotes;
  const excerptOf = (note: NoteDto): string =>
    note.content
      .replace(/[#>*_~`-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);

  return (
    <Page>
      <PageHead
        title={t('notes.title')}
        subtitle={t('notes.subtitle')}
        icon={<StickyNote size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="accent"
      >
        <Button variant="ghost" onClick={handleBatchExport}>
          {t('notes.exportBatch')}
        </Button>
        <Button onClick={openCreateNoteModal}>+ {t('notes.create')}</Button>
      </PageHead>

      <div className="ui-toolbar">
        <div className="ui-toolbar-search">
          <SearchField
            id="notes-search-input"
            placeholder={t('notes.searchPlaceholder')}
            value={searchQuery}
            onChange={setSearchQuery}
          />
        </div>
        <FilterChip active={showArchived} onClick={() => setShowArchived(!showArchived)}>
          {showArchived ? t('notes.hideArchived') : t('notes.showArchived')}
        </FilterChip>
      </div>

      <AreaFilterChips value={areaFilter} onChange={setAreaFilter} />

      {allTags.length > 0 ? (
        <div className="ui-chip-strip">
          <FilterChip active={selectedTag === 'ALL'} onClick={() => setSelectedTag('ALL')}>
            {t('notes.allTags')}
          </FilterChip>
          {allTags.map((tag) => (
            <FilterChip
              key={tag}
              active={selectedTag === tag}
              onClick={() => setSelectedTag(tag)}
            >
              <DataText>{formatHashtag(tag)}</DataText>
            </FilterChip>
          ))}
        </div>
      ) : null}

      {focusNote ? (
        <FocusCard
          label={t('notes.focusLabel')}
          title={<DataText>{keepWordHyphens(focusNote.title)}</DataText>}
          meta={
            <>
              {focusNote.isPinned ? <Chip tone="soon">{t('notes.isPinned')}</Chip> : null}
              <span>{formatDate(focusNote.updatedAt, locale)}</span>
              {focusNote.tags && focusNote.tags.length > 0 ? (
                <span>
                  {focusNote.tags.map((tag, index) => (
                    <React.Fragment key={tag}>
                      {index > 0 ? ' ' : null}
                      <DataText>{formatHashtag(tag)}</DataText>
                    </React.Fragment>
                  ))}
                </span>
              ) : null}
            </>
          }
          onOpen={() => openEditNoteModal(focusNote)}
          actions={
            <>
              <Button tone="accent" onClick={() => openEditNoteModal(focusNote)}>{t('notes.open')}</Button>
              <RowAction onClick={() => handleSingleExport(focusNote)}>
                {t('notes.exportOne')}
              </RowAction>
              <RowAction onClick={() => handleTogglePin(focusNote)}>
                {focusNote.isPinned ? t('notes.unpin') : t('notes.pin')}
              </RowAction>
            </>
          }
        >
          {excerptOf(focusNote) ? <p className="ui-focus-body">{excerptOf(focusNote)}</p> : null}
        </FocusCard>
      ) : null}

      <Card>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : error ? (
          <EmptyState
            title={t('common.error')}
            description={error}
            action={<Button onClick={fetchNotes}>{t('common.retry')}</Button>}
          />
        ) : sortedNotes.length === 0 ? (
          <EmptyState
            title={t('notes.emptyTitle')}
            description={t('notes.emptyDescription')}
            action={<Button onClick={openCreateNoteModal}>+ {t('notes.create')}</Button>}
          />
        ) : listNotes.length === 0 ? (
          <EmptyLine>{t('notes.onlyOne')}</EmptyLine>
        ) : (
          <List>
            {listNotes.map((note) => (
              <Row
                key={note.id}
                title={<DataText>{keepWordHyphens(note.title)}</DataText>}
                done={note.isArchived}
                onOpen={() => openEditNoteModal(note)}
                meta={
                  <>
                    {note.isPinned ? <Chip tone="soon">{t('notes.isPinned')}</Chip> : null}
                    {note.isArchived ? <Chip tone="done">{t('notes.archive')}</Chip> : null}
                    <ContextMeta
                      projectName={projects.find((row) => row.id === note.projectId)?.name ?? null}
                      goalName={goals.find((row) => row.id === note.goalId)?.title ?? null}
                      area={(note as NoteX).area}
                      inInbox={Boolean((note as NoteX).inboxAt)}
                    />
                    <span>{formatDate(note.updatedAt, locale)}</span>
                    {note.tags && note.tags.length > 0 ? (
                      <span>
                        {note.tags.map((tag, index) => (
                          <React.Fragment key={tag}>
                            {index > 0 ? ' ' : null}
                            <DataText>{formatHashtag(tag)}</DataText>
                          </React.Fragment>
                        ))}
                      </span>
                    ) : null}
                    {note.detachedParentTitle ? (
                      <span>
                        {t('notes.detachedNotice')} {note.detachedParentTitle}
                      </span>
                    ) : null}
                  </>
                }
              />
            ))}
          </List>
        )}
      </Card>

      <Sheet
        open={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        title={activeNote ? t('notes.edit') : t('notes.create')}
        footer={
          <div className="ui-sheet-actions ui-sheet-actions--split">
            {activeNote ? (
              <span className="ui-sheet-actions-start">
                <Button variant="ghost" onClick={() => handleToggleArchive(activeNote)}>
                  {activeNote.isArchived ? t('notes.unarchive') : t('notes.archive')}
                </Button>
                <Button
                  variant="ghost"
                  className="ui-button--danger"
                  onClick={() => {
                    setIsNoteModalOpen(false);
                    setIsDeleteModalOpen(true);
                  }}
                >
                  {t('common.delete')}
                </Button>
              </span>
            ) : (
              <span />
            )}
            <span className="ui-sheet-actions-end">
              <Button variant="ghost" onClick={() => setIsNoteModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button form="note-sheet-form" type="submit" disabled={isSubmitting}>
                {t('common.save')}
              </Button>
            </span>
          </div>
        }
      >
        <form id="note-sheet-form" onSubmit={handleSaveNote} className="ui-form">
          <Field label={t('notes.name')} htmlFor="note-title-input">
            <TextInput
              id="note-title-input"
              value={editorTitle}
              onChange={(e) => setEditorTitle(e.target.value)}
              required
              autoFocus
            />
          </Field>

          <div className="ui-chip-strip">
            <FilterChip active={editorTab === 'write'} onClick={() => setEditorTab('write')}>
              {t('notes.write')}
            </FilterChip>
            <FilterChip active={editorTab === 'preview'} onClick={() => setEditorTab('preview')}>
              {t('notes.preview')}
            </FilterChip>
          </div>

          {editorTab === 'write' ? (
            <>
              <div className="ui-chip-strip" role="toolbar" aria-label={t('notes.formattingToolbar')}>
                {([
                  ['bold', 'B', 'notes.formatBold'],
                  ['italic', 'I', 'notes.formatItalic'],
                  ['heading', 'H', 'notes.formatHeading'],
                  ['bullet', '•', 'notes.formatBullet'],
                  ['numbered', '1.', 'notes.formatNumbered'],
                  ['checklist', '☐', 'notes.formatChecklist'],
                ] as const).map(([action, mark, label]) => (
                  <button
                    key={action}
                    type="button"
                    className="ui-row-action"
                    aria-label={t(label)}
                    title={t(label)}
                    onClick={() => applyEditorFormat(action)}
                  >
                    {mark}
                  </button>
                ))}
              </div>
              <textarea
                ref={editorRef}
                id="note-content-editor"
                className="ui-textarea ui-textarea--code"
                rows={10}
                placeholder="Write in Markdown... (# Heading, **bold**, - list item)"
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
              />
            </>
          ) : (
            <div className="ui-note-preview">
              <SafeMarkdown content={editorContent || '*No content to preview*'} />
            </div>
          )}

          <Field label={t('notes.tags')} htmlFor="note-tags-input">
            <TextInput
              id="note-tags-input"
              placeholder="comma-separated tags: focus, design, personal"
              value={editorTags}
              onChange={(e) => setEditorTags(e.target.value)}
            />
          </Field>

          <div className="ui-form-grid">
            <Field label={t('notes.linkProject')}>
              <EntityPicker type="project" value={editorProjectId || null} valueLabel={projects.find((row) => row.id === editorProjectId)?.name ?? null} label={t('notes.linkProject')} onChange={(id) => setEditorProjectId(id ?? '')} />
            </Field>
            <Field label={t('notes.linkGoal')}>
              <EntityPicker type="goal" value={editorGoalId || null} valueLabel={goals.find((row) => row.id === editorGoalId)?.title ?? null} label={t('notes.linkGoal')} onChange={(id) => setEditorGoalId(id ?? '')} />
            </Field>
          </div>

          <div className="ui-form-grid">
            <Field label={t('notes.linkTask')}>
              <EntityPicker type="task" value={editorTaskId || null} valueLabel={tasks.find((row) => row.id === editorTaskId)?.title ?? null} label={t('notes.linkTask')} onChange={(id) => setEditorTaskId(id ?? '')} />
            </Field>
            <Field label={t('notes.linkHabit')}>
              <EntityPicker type="habit" value={editorHabitId || null} valueLabel={habits.find((row) => row.id === editorHabitId)?.title ?? null} label={t('notes.linkHabit')} onChange={(id) => setEditorHabitId(id ?? '')} />
            </Field>
          </div>

          <div className="ui-form-grid">
            <Field label={t('connected.area.label')}>
              <EntityPicker type="area" value={editorAreaId || null} label={t('connected.area.label')} onChange={(id) => setEditorAreaId(id ?? '')} />
            </Field>
            <Field label={t('connected.inbox.title')}>
              <label className="cx-check-row">
                <input type="checkbox" checked={editorInInbox} onChange={(e) => setEditorInInbox(e.target.checked)} />
                <span>{t('connected.form.saveToInbox')}</span>
              </label>
            </Field>
          </div>

          <label className="ui-inline-label">
            <input
              type="checkbox"
              checked={editorIsPinned}
              onChange={(e) => setEditorIsPinned(e.target.checked)}
            />
            <span>{t('notes.pinToTop')}</span>
          </label>

        </form>
      </Sheet>

      <Sheet
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('notes.deleteConfirmTitle')}
      >
        <p className="ui-empty-desc">{t('notes.deleteConfirmDesc')}</p>
        <div className="ui-sheet-actions">
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleDeleteNote} disabled={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Sheet>
    </Page>
  );
}
