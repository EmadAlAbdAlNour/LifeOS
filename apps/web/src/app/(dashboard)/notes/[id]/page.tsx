'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { GoalDto, HabitWithScheduleDto, ProjectDto, TaskDto } from '@lifeos/contracts';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/i18n/format-date';
import { SafeMarkdown } from '@/lib/markdown/safe-markdown';
import { formatNoteSelection, type NoteFormatAction } from '@/lib/markdown/editor-format';
import { sanitizeDownloadFilename } from '@/lib/export/filename';
import { ArrowLeft, Archive, Bold, Check, CheckSquare, Heading2, Italic, List, ListOrdered, Pin, Save, Trash2, Eye, Pencil, Download } from 'lucide-react';
import { EntityPicker } from '@/components/connected/entity-picker';
import { RelatedItems } from '@/components/connected/related-items';
import { AreaBadge } from '@/components/connected/shared';
import type { NoteX } from '@/lib/connected';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
interface NoteDraft {
  title: string;
  content: string;
  tags: string;
  projectId: string;
  goalId: string;
  taskId: string;
  habitId: string;
  areaId: string;
  areaName: string;
  inInbox: boolean;
  isPinned: boolean;
  isArchived: boolean;
}
const EMPTY_DRAFT: NoteDraft = {
  title: '', content: '', tags: '', projectId: '', goalId: '', taskId: '', habitId: '',
  areaId: '', areaName: '', inInbox: false,
  isPinned: false, isArchived: false,
};

export default function NoteEditorPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t, locale } = useTranslation();
  const routeId = params.id;
  const isNew = routeId === 'new';
  const [draft, setDraft] = useState<NoteDraft>(EMPTY_DRAFT);
  const [hasSavedNote, setHasSavedNote] = useState(!isNew);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(isNew ? null : routeId);
  const latest = useRef<NoteDraft>(EMPTY_DRAFT);
  const noteId = useRef<string | null>(isNew ? null : routeId);
  const dirty = useRef(false);
  const activeSave = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveNowRef = useRef<() => Promise<void>>(async () => undefined);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [isLoading, setIsLoading] = useState(!isNew);
  const [error, setError] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [habits, setHabits] = useState<HabitWithScheduleDto[]>([]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      apiClient.projects.list().catch(() => []),
      apiClient.goals.list().catch(() => []),
      apiClient.tasks.list().catch(() => []),
      apiClient.habits.list().catch(() => []),
      isNew ? Promise.resolve(null) : apiClient.notes.get(routeId),
    ]).then(([projectRows, goalRows, taskRows, habitRows, note]) => {
      if (!active) return;
      setProjects(projectRows);
      setGoals(goalRows);
      setTasks(taskRows);
      setHabits(habitRows);
      if (note) {
        const initial: NoteDraft = {
          title: note.title, content: note.content, tags: (note.tags ?? []).join(', '),
          projectId: note.projectId ?? '', goalId: note.goalId ?? '', taskId: note.taskId ?? '',
          habitId: note.habitDefinitionId ?? '',
          areaId: (note as NoteX).areaId ?? '', areaName: (note as NoteX).area?.name ?? '',
          inInbox: Boolean((note as NoteX).inboxAt),
          isPinned: note.isPinned, isArchived: note.isArchived,
        };
        noteId.current = note.id;
        setSavedNoteId(note.id);
        setHasSavedNote(true);
        latest.current = initial;
        setDraft(initial);
        setCreatedAt(note.createdAt);
        setUpdatedAt(note.updatedAt);
      }
      setError(null);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : t('common.error'));
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [isNew, routeId, t]);

  const persist = useCallback((): Promise<void> => {
    if (activeSave.current) return activeSave.current;
    const operation = (async () => {
      if (!dirty.current) return;
      if (!latest.current.title.trim()) {
        if (latest.current.content.trim() || latest.current.tags.trim()) {
          setError(t('notes.titleRequired'));
          setSaveState('error');
        }
        return;
      }

      dirty.current = false;
      const snapshot = { ...latest.current };
      let saveFailed = false;
      setSaveState('saving');
      setError(null);
      try {
        const tags = snapshot.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
        const payload = {
          title: snapshot.title.trim(), content: snapshot.content, tags,
          projectId: snapshot.projectId || null, goalId: snapshot.goalId || null,
          taskId: snapshot.taskId || null, habitDefinitionId: snapshot.habitId || null,
          areaId: snapshot.areaId || null, inInbox: snapshot.inInbox,
          isPinned: snapshot.isPinned, isArchived: snapshot.isArchived,
        };
        const saved = noteId.current
          ? await apiClient.notes.update(noteId.current, payload)
          : await apiClient.notes.create({
              title: payload.title, content: payload.content, tags: payload.tags,
              projectId: payload.projectId, goalId: payload.goalId, taskId: payload.taskId,
              habitDefinitionId: payload.habitDefinitionId, areaId: payload.areaId,
              inInbox: payload.inInbox, isPinned: payload.isPinned,
            });
        noteId.current = saved.id;
        setSavedNoteId(saved.id);
        setHasSavedNote(true);
        setCreatedAt(saved.createdAt);
        setUpdatedAt(saved.updatedAt);
        setSaveState(dirty.current ? 'saving' : 'saved');
      } catch (err: unknown) {
        dirty.current = true;
        saveFailed = true;
        setError(err instanceof Error ? err.message : t('common.error'));
        setSaveState('error');
      } finally {
        if (dirty.current && !saveFailed) {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => { void saveNowRef.current(); }, 700);
        }
      }
    })();
    activeSave.current = operation.finally(() => {
      activeSave.current = null;
    });
    return activeSave.current;
  }, [t]);
  useEffect(() => { saveNowRef.current = persist; }, [persist]);

  const scheduleSave = useCallback(() => {
    dirty.current = true;
    setSaveState('idle');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void saveNowRef.current(); }, 700);
  }, []);

  const updateDraft = useCallback((patch: Partial<NoteDraft>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setDraft(next);
    scheduleSave();
  }, [scheduleSave]);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (activeSave.current) await activeSave.current;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!latest.current.title.trim()) {
      if (latest.current.content.trim() || latest.current.tags.trim()) {
        setError(t('notes.titleRequired'));
        setSaveState('error');
        return false;
      }
      dirty.current = false;
      return true;
    }
    if (dirty.current) {
      await saveNowRef.current();
      if (activeSave.current) await activeSave.current;
    }
    return !dirty.current;
  }, [t]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (dirty.current) void saveNowRef.current();
  }, []);

  const applyFormat = (action: NoteFormatAction) => {
    const element = textarea.current;
    if (!element) return;
    const result = formatNoteSelection(draft.content, element.selectionStart, element.selectionEnd, action);
    updateDraft({ content: result.value });
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  const goBack = async () => {
    if (await flush()) router.push('/notes');
  };

  const togglePin = async () => {
    const next = !latest.current.isPinned;
    updateDraft({ isPinned: next });
    await flush();
  };

  const toggleArchive = async () => {
    if (!noteId.current) return;
    const next = !latest.current.isArchived;
    updateDraft({ isArchived: next });
    if (await flush()) router.push('/notes');
  };

  const deleteNote = async () => {
    if (!noteId.current || !window.confirm(t('notes.deleteConfirm'))) return;
    if (!(await flush())) return;
    try {
      await apiClient.notes.delete(noteId.current);
      router.push('/notes');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const exportNote = async () => {
    if (!noteId.current && !(await flush())) return;
    if (!noteId.current) return;
    try {
      if (!(await flush())) return;
      const markdown = await apiClient.notes.exportMarkdown(noteId.current);
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = sanitizeDownloadFilename(draft.title || t('notes.noteTitle'));
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const toolbar = [
    ['bold', Bold, 'formatBold'], ['italic', Italic, 'formatItalic'],
    ['heading', Heading2, 'formatHeading'], ['bullet', List, 'formatBullet'],
    ['numbered', ListOrdered, 'formatNumbered'], ['checklist', CheckSquare, 'formatChecklist'],
  ] as const;

  if (isLoading) return <main className="mx-auto w-full max-w-4xl p-5"><p>{t('common.loading')}</p></main>;
  if (error && !draft.title && !isNew) return <main className="mx-auto w-full max-w-4xl p-5"><p role="alert">{error}</p><button type="button" onClick={() => router.push('/notes')}>{t('notes.back')}</button></main>;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => void goBack()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm">
          <ArrowLeft size={16} aria-hidden="true" />{t('notes.back')}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 text-xs ${saveState === 'error' ? 'text-red-500' : 'opacity-70'}`}>
            {saveState === 'saving' ? <Save size={14}/> : saveState === 'saved' ? <Check size={14}/> : null}
            {saveState === 'saving' ? t('notes.saving') : saveState === 'saved' ? t('notes.saved') : saveState === 'error' ? t('notes.notSaved') : t('notes.saveHint')}
          </span>
          {saveState === 'error' ? <button type="button" className="min-h-9 rounded-lg border px-3 text-xs" onClick={() => void persist()}>{t('common.retry')}</button> : null}
          <button type="button" className="min-h-9 rounded-lg border px-3 text-xs" onClick={() => void togglePin()}><Pin size={14} className="inline"/> {draft.isPinned ? t('notes.unpin') : t('notes.pin')}</button>
          {hasSavedNote ? <button type="button" className="min-h-9 rounded-lg border px-3 text-xs" onClick={() => void toggleArchive()}><Archive size={14} className="inline"/> {draft.isArchived ? t('notes.unarchive') : t('notes.archive')}</button> : null}
          <button type="button" className="min-h-9 rounded-lg border px-3 text-xs" onClick={() => void exportNote()}><Download size={14} className="inline"/> {t('notes.exportOne')}</button>
          {hasSavedNote ? <button type="button" className="min-h-9 rounded-lg border border-red-500/40 px-3 text-xs text-red-500" onClick={() => void deleteNote()}><Trash2 size={14} className="inline"/> {t('notes.deleteNote')}</button> : null}
        </div>
      </header>

      {createdAt ? <p className="text-xs opacity-60">{formatDate(createdAt, locale)}{updatedAt && updatedAt !== createdAt ? ` · ${t('notes.saved')}: ${formatDate(updatedAt, locale)}` : ''}</p> : null}
      <input
        id="note-title-input"
        value={draft.title}
        onChange={(event) => updateDraft({ title: event.target.value })}
        placeholder={t('notes.titlePlaceholder')}
        aria-label={t('notes.noteTitle')}
        dir="auto"
        className="w-full border-0 border-b border-[var(--color-border-subtle)] bg-transparent px-1 py-3 text-2xl font-bold outline-none focus:border-[var(--color-accent-primary)]"
      />

      <section className="grid gap-3 rounded-xl border border-[var(--color-border-subtle)] p-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs">{t('notes.tags')}
          <input value={draft.tags} onChange={(event) => updateDraft({ tags: event.target.value })} placeholder={t('notes.tagsPlaceholder')} className="min-h-10 rounded-lg border bg-transparent px-3 text-sm"/>
        </label>
        <label className="grid gap-1 text-xs">{t('notes.linkProject')}
          <select value={draft.projectId} onChange={(event) => updateDraft({ projectId: event.target.value, ...(event.target.value ? { goalId: '', taskId: '', habitId: '' } : {}) })} className="min-h-10 rounded-lg border bg-transparent px-3 text-sm">
            <option value="">{t('notes.projectNone')}</option>{projects.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs">{t('notes.linkGoal')}
          <select value={draft.goalId} onChange={(event) => updateDraft({ goalId: event.target.value, ...(event.target.value ? { projectId: '', taskId: '', habitId: '' } : {}) })} className="min-h-10 rounded-lg border bg-transparent px-3 text-sm">
            <option value="">{t('notes.goalNone')}</option>{goals.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs">{t('notes.linkTask')}
          <select value={draft.taskId} onChange={(event) => updateDraft({ taskId: event.target.value, ...(event.target.value ? { projectId: '', goalId: '', habitId: '' } : {}) })} className="min-h-10 rounded-lg border bg-transparent px-3 text-sm">
            <option value="">{t('notes.taskNone')}</option>{tasks.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
          </select>
        </label>
        <div className="grid gap-1 text-xs">
          <span>{t('connected.area.label')}</span>
          <EntityPicker
            type="area"
            value={draft.areaId || null}
            valueLabel={draft.areaName || null}
            label={t('connected.area.label')}
            onChange={(id, option) => updateDraft({ areaId: id ?? '', areaName: option?.title ?? '' })}
          />
        </div>
        <label className="cx-check-row">
          <input
            type="checkbox"
            checked={draft.inInbox}
            onChange={(event) => updateDraft({ inInbox: event.target.checked })}
          />
          <span>{t('connected.form.saveToInbox')}</span>
        </label>
        <label className="grid gap-1 text-xs sm:col-span-2">{t('notes.linkHabit')}
          <select value={draft.habitId} onChange={(event) => updateDraft({ habitId: event.target.value, ...(event.target.value ? { projectId: '', goalId: '', taskId: '' } : {}) })} className="min-h-10 rounded-lg border bg-transparent px-3 text-sm">
            <option value="">{t('notes.habitNone')}</option>{habits.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
          </select>
        </label>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="toolbar" aria-label={t('notes.formattingToolbar')}>
          {toolbar.map(([action, Icon, key]) => (
            <button key={action} type="button" onClick={() => applyFormat(action)} aria-label={t(`notes.${key}`)} title={t(`notes.${key}`)} className="flex h-9 w-9 items-center justify-center rounded-lg border">
              <Icon size={16}/>
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg border p-1">
          <button type="button" onClick={() => setShowPreview(false)} aria-pressed={!showPreview} className="min-h-8 rounded-md px-3 text-xs"><Pencil size={13} className="inline"/> {t('notes.write')}</button>
          <button type="button" onClick={() => setShowPreview(true)} aria-pressed={showPreview} className="min-h-8 rounded-md px-3 text-xs"><Eye size={13} className="inline"/> {t('notes.preview')}</button>
        </div>
      </div>

      {showPreview ? (
        <article className="min-h-[45vh] rounded-xl border border-[var(--color-border-subtle)] p-4">
          <SafeMarkdown content={draft.content} />
        </article>
      ) : (
        <textarea
          id="note-content-editor"
          ref={textarea}
          value={draft.content}
          onChange={(event) => updateDraft({ content: event.target.value })}
          placeholder={t('notes.noteContent')}
          aria-label={t('notes.noteContent')}
          dir="auto"
          className="min-h-[55vh] w-full resize-y rounded-xl border border-[var(--color-border-subtle)] bg-transparent p-4 text-sm leading-7 outline-none focus:border-[var(--color-accent-primary)]"
        />
      )}
      {error ? <p role="alert" className="rounded-lg border border-red-500/30 px-3 py-2 text-sm text-red-500">{error}</p> : null}
      <p className="text-xs opacity-60">{t('notes.saveHint')}</p>
      {draft.areaId ? (
        <p>
          <AreaBadge area={{ id: draft.areaId, name: draft.areaName, colorTag: null, iconTag: null }} />
        </p>
      ) : null}
      {hasSavedNote && savedNoteId ? (
        <RelatedItems entityType="note" entityId={savedNoteId} />
      ) : null}
    </main>
  );
}
