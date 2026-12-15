'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { apiClient } from '@/lib/api';
import type { NoteDto, ProjectDto, GoalDto, TaskDto, HabitWithScheduleDto } from '@lifeos/contracts';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { SafeMarkdown } from '@/lib/markdown/safe-markdown';
import { sanitizeDownloadFilename } from '@/lib/export/filename';
import { Pin, PinOff, AlertTriangle } from 'lucide-react';

export default function NotesPage() {
  const { t } = useTranslation();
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

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 'var(--font-size-2xl)',
              fontWeight: 'var(--font-weight-bold)',
              letterSpacing: '-0.02em',
              color: 'var(--color-text-primary)',
            }}
          >
            {t('notes.title')}
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--space-1)',
            }}
          >
            {t('notes.subtitle')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button variant="outline" size="sm" onClick={handleBatchExport}>
            ⬇ {t('notes.exportBatch')}
          </Button>
          <Button variant="primary" onClick={openCreateNoteModal}>
            + {t('notes.create')}
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card className="filter-row">
        <CardContent
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-4)',
            padding: 'var(--space-3) 0',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: '220px' }}>
            <Input
              id="notes-search-input"
              placeholder={t('common.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
            <Button
              variant={showArchived ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? t('notes.hideArchived') : t('notes.showArchived')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tags Filter Pill Strip */}
      {allTags.length > 0 && (
        <div style={{ display: 'flex', gap: 'var(--space-2)', overflowX: 'auto', paddingBottom: 'var(--space-1)' }}>
          <Button
            variant={selectedTag === 'ALL' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setSelectedTag('ALL')}
          >
            {t('notes.allTags')}
          </Button>
          {allTags.map((tag) => (
            <Button
              key={tag}
              variant={selectedTag === tag ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setSelectedTag(tag)}
            >
              #{tag}
            </Button>
          ))}
        </div>
      )}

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
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
          {sortedNotes.map((note) => (
            <Card key={note.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <CardHeader>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    {note.isPinned && <Pin size={15} color="var(--color-accent-primary)" style={{ flexShrink: 0 }} aria-label="Pinned" />}
                    <CardTitle>{note.title}</CardTitle>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleTogglePin(note)}
                      aria-label={note.isPinned ? 'Unpin' : 'Pin'}
                      style={{ padding: 'var(--space-1)' }}
                    >
                      {note.isPinned ? <PinOff size={15} /> : <Pin size={15} />}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                {/* Safe Markdown Snippet */}
                <div
                  style={{
                    maxHeight: '160px',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <SafeMarkdown content={note.content} />
                </div>

                {/* Detachment Warning (FR-NOTE-002) */}
                {note.detachedParentTitle && (
                  <div
                    style={{
                      padding: 'var(--space-2)',
                      backgroundColor: 'rgba(255, 159, 10, 0.1)',
                      border: '1px solid rgba(255, 159, 10, 0.3)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--font-size-xs)',
                      color: 'var(--color-status-warning)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                    <span>Formerly linked to: <strong>{note.detachedParentTitle}</strong> (now detached)</span>
                  </div>
                )}

                {/* Tags */}
                {note.tags && note.tags.length > 0 && (
                  <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
                    {note.tags.map((tag) => (
                      <Badge key={tag} variant="neutral" size="sm">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Actions Footer */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 'auto',
                    paddingTop: 'var(--space-3)',
                    borderTop: '1px solid var(--color-border-subtle)',
                  }}
                >
                  <Button variant="ghost" size="sm" onClick={() => handleSingleExport(note)}>
                    ⬇ .md
                  </Button>
                  <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                    <Button variant="ghost" size="sm" onClick={() => handleToggleArchive(note)}>
                      {note.isArchived ? t('notes.unarchive') : t('notes.archive')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEditNoteModal(note)}>
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setActiveNote(note);
                        setIsDeleteModalOpen(true);
                      }}
                      style={{ color: 'var(--color-status-danger)' }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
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
