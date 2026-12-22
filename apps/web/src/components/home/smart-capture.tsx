'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, CornerDownLeft, Sparkles } from 'lucide-react';
import { parseSmartCapture } from '@lifeos/api-client';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';

export function SmartCapture() {
  const { t, locale } = useTranslation();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const draft = useMemo(() => parseSmartCapture(text, locale === 'ar' ? 'ar' : 'en'), [text, locale]);
  const needsFinanceDetails = draft?.kind === 'expense' || draft?.kind === 'income';
  const canSave = Boolean(draft && (!needsFinanceDetails || (draft.amount && draft.currency)));

  const save = async () => {
    if (!draft || !canSave || saving) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      if (draft.kind === 'task') {
        await apiClient.tasks.create({ title:draft.title, priority:draft.priority, dueDate:draft.dueDate, dueTime:draft.dueTime, timezone:Intl.DateTimeFormat().resolvedOptions().timeZone });
      } else if (draft.kind === 'note') {
        await apiClient.notes.create({ title:draft.title.slice(0,100), content:draft.description ?? draft.title });
      } else if (draft.kind === 'habit') {
        await apiClient.habits.create({ title:draft.title, type:draft.habitType ?? 'POSITIVE' });
      } else if (draft.kind === 'goal') {
        await apiClient.goals.create({ title:draft.title, metricType:'NUMERIC' });
      } else if (draft.kind === 'project') {
        await apiClient.projects.create({ name:draft.title });
      } else if (draft.kind === 'expense' || draft.kind === 'income') {
        if (!draft.amount || !draft.currency) throw new Error(t('smartCapture.financeDetailsRequired'));
        const type = draft.kind === 'income' ? 'INCOME' : 'EXPENSE';
        const categories = await apiClient.finances.categories.list();
        const category = categories.find(c => c.type === type && /^(other|أخرى)$/i.test(c.name))
          ?? categories.find(c => c.type === type);
        if (!category) throw new Error(t('smartCapture.categoryMissing'));
        await apiClient.finances.transactions.create({
          date: new Date().toLocaleDateString('en-CA'),
          amount: draft.amount,
          currency: draft.currency,
          type,
          categoryId: category.id,
          description: draft.title,
        });
      }
      setText(''); setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t('smartCapture.saveError'));
    } finally { setSaving(false); }
  };

  const kindLabel = draft ? t(`smartCapture.kind.${draft.kind}`) : '';
  return (
    <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4 shadow-sm" aria-label={t('smartCapture.title')}>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-accent-subtle)] text-[var(--color-accent)]"><Sparkles size={18} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-[var(--color-text-primary)]">{t('smartCapture.title')}</h2><p className="text-xs text-[var(--color-text-secondary)]">{t('smartCapture.subtitle')}</p></div>
        <span className="rounded-full border border-[var(--color-border-subtle)] px-2 py-1 text-[10px] text-[var(--color-text-secondary)]">{t('smartCapture.local')}</span>
      </div>
      <form onSubmit={event => { event.preventDefault(); void save(); }}>
        <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 focus-within:border-[var(--color-accent)]">
          <input value={text} onChange={event => { setText(event.target.value); setSaved(false); setError(null); }} placeholder={t('smartCapture.placeholder')} aria-label={t('smartCapture.placeholder')} className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-muted)]" maxLength={240} />
          <button type="submit" disabled={!canSave || saving} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent)] text-white disabled:cursor-not-allowed disabled:opacity-40" aria-label={t('smartCapture.review')}><ArrowUpRight size={17} /></button>
        </div>
      </form>
      {draft ? <div className="mt-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]"><Check size={14} />{t('smartCapture.preview')}</div>
        <p className="text-sm font-medium text-[var(--color-text-primary)]">{draft.title}</p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--color-text-secondary)]">
          <span className="rounded-md bg-[var(--color-bg-elevated)] px-2 py-1">{kindLabel}</span>
          {draft.dueDate ? <span className="rounded-md bg-[var(--color-bg-elevated)] px-2 py-1">{draft.dueDate}</span> : null}
          {draft.dueTime ? <span className="rounded-md bg-[var(--color-bg-elevated)] px-2 py-1">{draft.dueTime}</span> : null}
          {draft.amount ? <span className="rounded-md bg-[var(--color-bg-elevated)] px-2 py-1">{draft.amount} {draft.currency ?? ''}</span> : null}
          {draft.kind==='task' ? <span className="rounded-md bg-[var(--color-bg-elevated)] px-2 py-1">{t(`smartCapture.priority.${draft.priority}`)}</span> : null}
        </div>
        {needsFinanceDetails && !canSave ? <p className="mt-2 text-xs text-[var(--color-status-danger)]">{t('smartCapture.financeDetailsRequired')}</p> : null}
        <button type="button" onClick={() => void save()} disabled={!canSave || saving} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg bg-[var(--color-accent)] px-3 text-xs font-semibold text-white disabled:opacity-50"><CornerDownLeft size={14} />{saving ? t('smartCapture.saving') : t('smartCapture.create')}</button>
      </div> : text.trim() ? <p className="mt-2 text-xs text-[var(--color-text-secondary)]">{t('smartCapture.noMatch')}</p> : null}
      {saved ? <p role="status" className="mt-2 text-xs text-[var(--color-status-success)]">{t('smartCapture.saved')}</p> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--color-status-danger)]">{error}</p> : null}
    </section>
  );
}
