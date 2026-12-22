'use client';

import React, { useMemo, useState } from 'react';
import { Check, CornerDownLeft, Sparkles, WandSparkles, X } from 'lucide-react';
import { isLocallyConfidentCapture, parseSmartCapture, readLearnedCapture, rememberCapture, type CaptureLearningStore } from '@lifeos/api-client';
import type { CaptureAction, CaptureInterpretation } from '@lifeos/validation';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';

type EditableAction = CaptureAction & { amount: string | null; currency: 'USD' | 'EGP' | 'SYP' | null };

export function SmartCapture() {
  const { t, locale } = useTranslation();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [interpreting, setInterpreting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [aiResult, setAiResult] = useState<CaptureInterpretation | null>(null);
  const [actions, setActions] = useState<EditableAction[]>([]);
  const [clarification, setClarification] = useState<string | null>(null);
  const [conversationContext, setConversationContext] = useState('');
  const [completedActions, setCompletedActions] = useState<number[]>([]);
  const localDraft = useMemo(() => parseSmartCapture(text, locale === 'ar' ? 'ar' : 'en'), [text, locale]);
  const [interpretationSource, setInterpretationSource] = useState<'local' | 'learned' | 'ai' | null>(null);
  const [learningNotice, setLearningNotice] = useState(false);
  const learningStore: CaptureLearningStore = {
    getItem: async key => typeof window === 'undefined' ? null : window.localStorage.getItem(key),
    setItem: async (key, value) => { if (typeof window !== 'undefined') window.localStorage.setItem(key, value); },
  };

  const interpret = async () => {
    if (!text.trim() || interpreting) return;
    setInterpreting(true); setError(null); setSaved(false);
    try {
      const captureLocale = locale === 'ar' ? 'ar' : 'en';
      const learned = await readLearnedCapture<EditableAction>(learningStore, text.trim(), captureLocale);
      if (learned?.length) {
        setInterpretationSource('learned'); setLearningNotice(true);
        setAiResult({ actions: learned, needsClarification: false, clarification: null, missingFields: [] });
        setActions(learned.map(action => ({ ...action }))); setClarification(null); setCompletedActions([]);
        return;
      }
      if (isLocallyConfidentCapture(text.trim(), localDraft)) {
        const action: CaptureAction = { ...localDraft!, confidence: 0.9 };
        const result: CaptureInterpretation = { actions: [action], needsClarification: false, clarification: null, missingFields: [] };
        setInterpretationSource('local'); setLearningNotice(false); setAiResult(result);
        setActions([action]); setClarification(null); setCompletedActions([]);
        return;
      }
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const result = await apiClient.post<CaptureInterpretation>('/api/capture/interpret', {
        text: text.trim(), locale: captureLocale, timezone: zone,
        referenceDate: `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}-${parts.find(part => part.type === 'day')?.value}`,
        ...(conversationContext ? { context: conversationContext.slice(-1600) } : {}),
      });
      setInterpretationSource('ai'); setLearningNotice(false);
      setAiResult(result); setActions(result.actions.map(action => ({ ...action })));
      setClarification(result.clarification); setCompletedActions([]);
      setConversationContext(`Previous capture: ${text.trim()}\\nPrevious interpretation: ${JSON.stringify(result.actions)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('smartCapture.aiUnavailable'));
    } finally { setInterpreting(false); }
  };

  const updateAction = (index: number, patch: Partial<EditableAction>) => {
    setActions(current => current.map((action, i) => i === index ? { ...action, ...patch } : action));
  };

  const saveActions = async () => {
    if (!actions.length || saving) return;
    const invalidFinance = actions.some(action =>
      (action.kind === 'expense' || action.kind === 'income') &&
      (!action.amount || !action.currency || !/^\d+(\.\d{1,2})?$/.test(action.amount))
    );
    if (invalidFinance) { setError(t('smartCapture.financeDetailsRequired')); return; }
    setSaving(true); setError(null);
    const completed = new Set(completedActions);
    let savedCount = completed.size;
    try {
      for (const [index, action] of actions.entries()) {
        if (completed.has(index)) continue;
        if (action.kind === 'task') {
          await apiClient.tasks.create({ title: action.title, description: action.description, priority: action.priority, dueDate: action.dueDate, dueTime: action.dueTime, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
        } else if (action.kind === 'note') {
          await apiClient.notes.create({ title: action.title.slice(0, 100), content: action.description ?? action.title });
        } else if (action.kind === 'habit') {
          await apiClient.habits.create({ title: action.title, type: action.habitType ?? 'POSITIVE' });
        } else if (action.kind === 'goal') {
          await apiClient.goals.create({ title: action.title, metricType: 'NUMERIC' });
        } else if (action.kind === 'project') {
          await apiClient.projects.create({ name: action.title });
        } else if (action.kind === 'expense' || action.kind === 'income') {
          const type = action.kind === 'income' ? 'INCOME' : 'EXPENSE';
          const categories = await apiClient.finances.categories.list();
          const category = categories.find(item => item.type === type && /^(other|أخرى)$/i.test(item.name))
            ?? categories.find(item => item.type === type);
          if (!category) throw new Error(t('smartCapture.categoryMissing'));
          await apiClient.finances.transactions.create({
            date: new Date().toLocaleDateString('en-CA'),
            amount: action.amount!,
            currency: action.currency!,
            type,
            categoryId: category.id,
            description: action.title,
          });
        }
        completed.add(index); savedCount = completed.size; setCompletedActions(Array.from(completed));
      }
      if (interpretationSource === 'ai') await rememberCapture(learningStore, text.trim(), locale === 'ar' ? 'ar' : 'en', actions, Boolean(aiResult?.needsClarification));
      setText(''); setActions([]); setAiResult(null); setClarification(null); setConversationContext(''); setCompletedActions([]); setInterpretationSource(null); setLearningNotice(false); setSaved(true);
    } catch (cause) {
      setError(savedCount > 0
        ? t('smartCapture.partialSave', { saved: savedCount, total: actions.length })
        : cause instanceof Error ? cause.message : t('smartCapture.saveError'));
    } finally { setSaving(false); }
  };

  const kindLabel = (kind: string) => t(`smartCapture.kind.${kind}`);
  const reset = () => { setAiResult(null); setActions([]); setClarification(null); setCompletedActions([]); setInterpretationSource(null); setLearningNotice(false); setError(null); };

  return (
    <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4 shadow-sm" aria-label={t('smartCapture.title')}>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-accent-subtle)] text-[var(--color-accent)]"><Sparkles size={18} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-[var(--color-text-primary)]">{t('smartCapture.title')}</h2><p className="text-xs text-[var(--color-text-secondary)]">{t('smartCapture.subtitle')}</p></div>
        <span className="rounded-full border border-[var(--color-border-subtle)] px-2 py-1 text-[10px] text-[var(--color-text-secondary)]">{t('smartCapture.local')}</span>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 focus-within:border-[var(--color-accent)]">
        <input value={text} disabled={completedActions.length > 0} onChange={event => { setText(event.target.value); setSaved(false); setError(null); reset(); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void interpret(); } }} placeholder={t('smartCapture.placeholder')} aria-label={t('smartCapture.placeholder')} className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-muted)]" maxLength={1200} />
        <button type="button" onClick={() => void interpret()} disabled={!text.trim() || interpreting || completedActions.length > 0} className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 text-white disabled:cursor-not-allowed disabled:opacity-40" aria-label={t('smartCapture.aiReview')}><WandSparkles size={15} /><span className="text-xs">{interpreting ? t('smartCapture.analyzing') : t('smartCapture.aiReview')}</span></button>
      </div>

      {!aiResult && localDraft ? <div className="mt-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]"><Check size={14} />{t('smartCapture.localPreview')}</div>
        <p className="text-sm font-medium text-[var(--color-text-primary)]">{localDraft.title}</p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{kindLabel(localDraft.kind)} · {t('smartCapture.aiForComplex')}</p>
      </div> : null}

      {aiResult ? <div className="mt-3 space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
        <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]"><Check size={14} />{t('smartCapture.reviewActions', { count: actions.length })} · {interpretationSource === 'local' ? 'Local' : interpretationSource === 'learned' ? 'Learned' : 'AI'}</div><button type="button" onClick={reset} disabled={completedActions.length > 0} className="rounded-md p-1 text-[var(--color-text-secondary)]" aria-label={t('common.cancel')}><X size={16}/></button></div>
        {clarification ? <p className="rounded-lg bg-[var(--color-bg-elevated)] p-2 text-xs text-[var(--color-text-secondary)]">{clarification}</p> : null}
        {actions.map((action, index) => <div key={index} className={`rounded-lg border border-[var(--color-border-subtle)] p-3 ${completedActions.includes(index) ? 'opacity-60' : ''}`}>
          <div className="mb-2 flex items-center justify-between gap-2"><span className="rounded-md bg-[var(--color-bg-elevated)] px-2 py-1 text-xs">{kindLabel(action.kind)}</span><span className="text-[10px] text-[var(--color-text-muted)]">{completedActions.includes(index) ? t('smartCapture.itemSaved') : `${Math.round(action.confidence * 100)}%`}</span></div>
          <input value={action.title} disabled={completedActions.includes(index)} onChange={event => updateAction(index, { title: event.target.value })} className="w-full rounded-md border border-[var(--color-border-subtle)] bg-transparent px-2 py-2 text-sm text-[var(--color-text-primary)]" aria-label={t('smartCapture.actionTitle')} />
          {action.kind === 'expense' || action.kind === 'income' ? <div className="mt-2 grid grid-cols-2 gap-2">
            <input value={action.amount ?? ''} disabled={completedActions.includes(index)} onChange={event => updateAction(index, { amount: event.target.value || null })} placeholder={t('smartCapture.amount')} inputMode="decimal" className="min-w-0 rounded-md border border-[var(--color-border-subtle)] bg-transparent px-2 py-2 text-sm" />
            <select value={action.currency ?? ''} disabled={completedActions.includes(index)} onChange={event => updateAction(index, { currency: (event.target.value || null) as EditableAction['currency'] })} className="min-w-0 rounded-md border border-[var(--color-border-subtle)] bg-transparent px-2 py-2 text-sm text-[var(--color-text-primary)]">
              <option value="">{t('smartCapture.chooseCurrency')}</option><option value="EGP">EGP</option><option value="USD">USD</option><option value="SYP">SYP</option>
            </select>
          </div> : null}
          {action.kind === 'task' ? <div className="mt-2 flex gap-2">
            <input type="date" value={action.dueDate ?? ''} disabled={completedActions.includes(index)} onChange={event => updateAction(index, { dueDate: event.target.value || null })} className="min-w-0 flex-1 rounded-md border border-[var(--color-border-subtle)] bg-transparent px-2 py-2 text-xs" />
            <input type="time" value={action.dueTime ?? ''} disabled={completedActions.includes(index)} onChange={event => updateAction(index, { dueTime: event.target.value || null })} className="min-w-0 flex-1 rounded-md border border-[var(--color-border-subtle)] bg-transparent px-2 py-2 text-xs" />
          </div> : null}
          <p className="mt-2 text-[10px] text-[var(--color-text-muted)]">{action.description ?? ''}</p>
        </div>)}
        <button type="button" onClick={() => void saveActions()} disabled={!actions.length || saving || actions.some((a, index) => !completedActions.includes(index) && !a.title.trim())} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-accent)] px-3 text-xs font-semibold text-white disabled:opacity-50"><CornerDownLeft size={14}/>{saving ? t('smartCapture.saving') : t('smartCapture.confirmAll')}</button>
      </div> : null}
      {learningNotice ? <p className="mt-2 text-xs text-[var(--color-text-secondary)]">{locale === 'ar' ? 'تم استرجاع فهم محفوظ محلياً.' : 'Reused a locally learned interpretation.'}</p> : null}\n      {saved ? <p role="status" className="mt-2 text-xs text-[var(--color-status-success)]">{t('smartCapture.saved')}</p> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--color-status-danger)]">{error}</p> : null}
    </section>
  );
}
