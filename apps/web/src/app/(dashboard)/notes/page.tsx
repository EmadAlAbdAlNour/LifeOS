'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { keepWordHyphens } from '@/lib/text';
import { apiClient } from '@/lib/api';
import type { NoteDto, ProjectDto, GoalDto, TaskDto, HabitWithScheduleDto } from '@lifeos/contracts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { SafeMarkdown } from '@/lib/markdown/safe-markdown';
import { sanitizeDownloadFilename } from '@/lib/export/filename';
import { DataText } from '@/components/ui/data-text';

export default function NotesPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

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
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');

  const fetchNotes = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {
        isArchived: showArchived,
      };
      if (searchQuery.trim()) filter.search = searchQuery.trim();
      if (selectedTag !== 'ALL') filter.tag = selectedTag;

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
  }, [searchQuery, selectedTag, showArchived, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {
      isArchived: showArchived,
    };
    if (searchQuery.trim()) filter.search = searchQuery.trim();
    if (selectedTag !== 'ALL') filter.tag = selectedTag;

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
  }, [searchQuery, selectedTag, showArchived, t]);

  const openCreateNoteModal = () => {
    setActiveNote(null);
    setEditorTitle('');
    setEditorContent('');
    setEditorTags('');
    setEditorProjectId('');
    setEditorGoalId('');
    setEditorTaskId('');
    setEditorHabitId('');
    setEditorIsPinned(false);
    setEditorTab('write');
    setIsNoteModalOpen(true);
  };

  const openEditNoteModal = (note: NoteDto) => {
    setActiveNote(note);
    setEditorTitle(note.title);
    setEditorContent(note.content);
    setEditorTags(note.tags ? note.tags.join(', ') : '');
    setEditorProjectId(note.projectId || '');
    setEditorGoalId(note.goalId || '');
    setEditorTaskId(note.taskId || '');
    setEditorHabitId(note.habitDefinitionId || '');
    setEditorIsPinned(note.isPinned);
    setEditorTab('write');
    setIsNoteModalOpen(true);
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
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* The title and the two ways to act on the whole page, both quieter
          than the note itself. */}
      <div className="screen-head">
        <h1 className="screen-title">{t('notes.title')}</h1>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button type="button" className="screen-head-action" onClick={handleBatchExport}>
            {t('notes.exportBatch')}
          </button>
          <button type="button" className="screen-head-action" onClick={openCreateNoteModal}>
            + {t('notes.create')}
          </button>
        </div>
      </div>

      {/* The archive toggle sits above the field at every width, so it is in
          the same place at 390 and 1440 instead of moving to the far side. */}
      <div
        className="screen-filters"
        data-stack="true"
        style={{ flexDirection: 'column', alignItems: 'flex-start' }}
      >
        <div>
          <Button
            variant={showArchived ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
          >
            {showArchived ? t('notes.hideArchived') : t('notes.showArchived')}
          </Button>
        </div>
        <div>
          <Input
            id="notes-search-input"
            placeholder={t('common.search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Tags Filter Pill Strip */}
      {allTags.length > 0 && (
        <div style={{ display: 'flex', gap: 'var(--space-2)', overflowX: 'auto', paddingBottom: 'var(--space-1)' }}>
          <Button
            variant={selectedTag === 'ALL' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setSelectedTag('ALL')}
            style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
          >
            {t('notes.allTags')}
          </Button>
          {allTags.map((tag) => (
            <Button
              key={tag}
              variant={selectedTag === tag ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setSelectedTag(tag)}
              style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
            >
              <DataText>#{tag}</DataText>
            </Button>
          ))}
        </div>
      )}

      {focusNote ? (
        <section className="home-hero" aria-label={t('notes.focusLabel')}>
          <span className="home-hero-label">{t('notes.focusLabel')}</span>
          <span className="home-hero-title"><DataText>{keepWordHyphens(focusNote.title)}</DataText></span>
          {excerptOf(focusNote) ? <p className="home-hero-body">{excerptOf(focusNote)}</p> : null}
          <span className="home-hero-meta">
            {focusNote.isPinned ? <span>{t('notes.isPinned')}</span> : null}
            <span className="receipt-numeric">{formatDate(focusNote.updatedAt, locale)}</span>
            {focusNote.tags && focusNote.tags.length > 0 ? (
              <span>
                {focusNote.tags.map((tag, index) => (
                  <React.Fragment key={tag}>
                    {index > 0 ? ' ' : null}
                    <DataText>#{tag}</DataText>
                  </React.Fragment>
                ))}
              </span>
            ) : null}
          </span>
          <div className="home-hero-actions" data-stack="true">
            <button
              type="button"
              className="home-hero-primary"
              onClick={() => openEditNoteModal(focusNote)}
            >
              {t('notes.open')}
            </button>
            <button type="button" className="home-hero-link" onClick={() => handleSingleExport(focusNote)}>
              {t('notes.exportOne')}
            </button>
            <button
              type="button"
              className="home-hero-link"
              data-danger="true"
              onClick={() => {
                setActiveNote(focusNote);
                setIsDeleteModalOpen(true);
              }}
            >
              {t('common.delete')}
            </button>
            <button type="button" className="home-hero-link" onClick={() => handleTogglePin(focusNote)}>
              {focusNote.isPinned ? t('notes.unpin') : t('notes.pin')}
            </button>
          </div>
        </section>
      ) : null}

      {/* Notes Grid */}
      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
          <Skeleton height="200px" />
          <Skeleton height="200px" />
        </div>
      ) : error ? (
        <EmptyState
          title={t('common.error')}
          description={error}
          action={
            <Button variant="primary" onClick={fetchNotes}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : sortedNotes.length === 0 ? (
        <EmptyState
          title={t('notes.emptyTitle')}
          description={t('notes.emptyDescription')}
          action={
            <Button variant="primary" onClick={openCreateNoteModal}>
              + {t('notes.create')}
            </Button>
          }
        />
      ) : listNotes.length === 0 ? (
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
          {t('notes.onlyOne')}
        </p>
      ) : (
        <div className="screen-section">
          <h2 className="screen-section-title">{t('notes.otherNotes', { count: listNotes.length })}</h2>
          <ul className="screen-rows">
            {listNotes.map((note) => (
              <li
                key={note.id}
                className="screen-row"
                data-done={note.isArchived ? 'true' : undefined}
                data-stack="true"
              >
                <div className="screen-row-main">
                  <span className="screen-row-title"><DataText>{keepWordHyphens(note.title)}</DataText></span>
                  <span className="screen-row-meta">
                    {note.isPinned ? <span>{t('notes.isPinned')}</span> : null}
                    <span className="receipt-numeric">{formatDate(note.updatedAt, locale)}</span>
                    {note.tags && note.tags.length > 0 ? (
                      <span>
                        {note.tags.map((tag, index) => (
                          <React.Fragment key={tag}>
                            {index > 0 ? ' ' : null}
                            <DataText>#{tag}</DataText>
                          </React.Fragment>
                        ))}
                      </span>
                    ) : null}
                    {note.detachedParentTitle ? (
                      <span>
                        {t('notes.detachedNotice')} {note.detachedParentTitle}
                      </span>
                    ) : null}
                  </span>
                </div>

                <div className="screen-row-actions" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button type="button" className="screen-row-action" onClick={() => handleTogglePin(note)}>
                    {note.isPinned ? t('notes.unpin') : t('notes.pin')}
                  </button>
                  <button type="button" className="screen-row-action" onClick={() => handleSingleExport(note)}>
                    {t('notes.exportOne')}
                  </button>
                  <button type="button" className="screen-row-action" onClick={() => handleToggleArchive(note)}>
                    {note.isArchived ? t('notes.unarchive') : t('notes.archive')}
                  </button>
                  <button type="button" className="screen-row-action" onClick={() => openEditNoteModal(note)}>
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    className="screen-row-action"
                    data-danger="true"
                    onClick={() => {
                      setActiveNote(note);
                      setIsDeleteModalOpen(true);
                    }}
                  >
                    {t('common.delete')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Note Editor Modal with Split/Tabbed Safe Markdown Preview */}
      <Dialog
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        title={activeNote ? t('notes.edit') : t('notes.create')}
        maxWidth="720px"
      >
        <form onSubmit={handleSaveNote} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="note-title-input"
            label={t('notes.name')}
            value={editorTitle}
            onChange={(e) => setEditorTitle(e.target.value)}
            required
            autoFocus
          />

          {/* Write / Preview Tab switcher */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
              <Button
                type="button"
                variant={editorTab === 'write' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setEditorTab('write')}
              >
                {t('notes.write')}
              </Button>
              <Button
                type="button"
                variant={editorTab === 'preview' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setEditorTab('preview')}
              >
                {t('notes.preview')}
              </Button>
            </div>
          </div>

          {editorTab === 'write' ? (
            <textarea
              id="note-content-editor"
              rows={10}
              placeholder="Write in Markdown... (# Heading, **bold**, - list item)"
              value={editorContent}
              onChange={(e) => setEditorContent(e.target.value)}
              style={{
                width: '100%',
                padding: 'var(--space-3)',
                backgroundColor: 'var(--color-bg-surface)',
                border: '1px solid var(--color-border-subtle)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-text-primary)',
                fontSize: 'var(--font-size-sm)',
                fontFamily: 'monospace',
                outline: 'none',
                lineHeight: 1.5,
              }}
            />
          ) : (
            <div
              style={{
                minHeight: '220px',
                maxHeight: '340px',
                overflowY: 'auto',
                padding: 'var(--space-3)',
                backgroundColor: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border-subtle)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <SafeMarkdown content={editorContent || '*No content to preview*'} />
            </div>
          )}

          <Input
            id="note-tags-input"
            label={t('notes.tags')}
            placeholder="comma-separated tags: focus, design, personal"
            value={editorTags}
            onChange={(e) => setEditorTags(e.target.value)}
          />

          {/* Relational Links */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              id="note-project-select"
              label={t('notes.linkProject')}
              value={editorProjectId}
              onChange={(e) => setEditorProjectId(e.target.value)}
              options={[{ value: '', label: t('tasks.none') }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
            />
            <Select
              id="note-goal-select"
              label={t('notes.linkGoal')}
              value={editorGoalId}
              onChange={(e) => setEditorGoalId(e.target.value)}
              options={[{ value: '', label: t('tasks.none') }, ...goals.map((g) => ({ value: g.id, label: g.title }))]}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              id="note-task-select"
              label={t('notes.linkTask')}
              value={editorTaskId}
              onChange={(e) => setEditorTaskId(e.target.value)}
              options={[{ value: '', label: t('tasks.none') }, ...tasks.map((t) => ({ value: t.id, label: t.title }))]}
            />
            <Select
              id="note-habit-select"
              label={t('notes.linkHabit')}
              value={editorHabitId}
              onChange={(e) => setEditorHabitId(e.target.value)}
              options={[{ value: '', label: t('tasks.none') }, ...habits.map((h) => ({ value: h.id, label: h.title }))]}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={editorIsPinned}
              onChange={(e) => setEditorIsPinned(e.target.checked)}
            />
            <span style={{ fontSize: 'var(--font-size-sm)' }}>{t('notes.pinToTop')}</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsNoteModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Note Confirmation Dialog */}
      <Dialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('notes.deleteConfirmTitle')}
      >
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
          {t('notes.deleteConfirmDesc')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleDeleteNote} isLoading={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
}
