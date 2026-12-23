'use client';

import React, { useMemo, useState } from 'react';
import { Check, CornerDownLeft, Sparkles, WandSparkles, X } from 'lucide-react';
import { isLocallyConfidentCapture, parseSmartCapture } from '@lifeos/api-client';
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

  const interpret = async () => {
    if (!text.trim() || interpreting) return;
    setInterpreting(true); setError(null); setSaved(false);
    try {
      const captureLocale = locale === 'ar' ? 'ar' : 'en';
      if (isLocallyConfidentCapture(text.trim(), localDraft)) {
        const action: CaptureAction = { ...localDraft!, confidence: 0.9 };
        const result: CaptureInterpretation = { actions: [action], needsClarification: false, clarification: null, missingFields: [] };
        setInterpretationSource('local'); setAiResult(result);
        setActions([action]); setClarification(null); setCompletedActions([]);
        return;
      }
      const learned = await apiClient.post<{ actionKind: CaptureAction['kind'] | null }>('/api/capture/learning/lookup', { text: text.trim(), locale: captureLocale });
      if (learned.actionKind) {
        const draft = localDraft
          ? Object.assign({}, localDraft, { kind: learned.actionKind })
          : { kind: learned.actionKind, title: text.trim(), description: null, dueDate: null, dueTime: null, priority: 'P3_MEDIUM' as const, amount: null, currency: null, habitType: null };
        const action: CaptureAction = { ...draft, confidence: 0.82 };
        const result: CaptureInterpretation = { actions: [action], needsClarification: false, clarification: null, missingFields: [] };
        setInterpretationSource('learned'); setAiResult(result);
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
      setInterpretationSource('ai');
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
      if (interpretationSource === 'ai' && actions.length === 1 && !aiResult?.needsClarification) {
        try { await apiClient.post('/api/capture/learning/contribute', { text: text.trim(), locale: locale === 'ar' ? 'ar' : 'en', actionKind: actions[0].kind }); } catch { /* learning never blocks a saved capture */ }
      }
      setText(''); setActions([]); setAiResult(null); setClarification(null); setConversationContext(''); setCompletedActions([]); setInterpretationSource(null); setSaved(true);
    } catch (cause) {
      setError(savedCount > 0
        ? t('smartCapture.partialSave', { saved: savedCount, total: actions.length })
        : cause instanceof Error ? cause.message : t('smartCapture.saveError'));
    } finally { setSaving(false); }
  };

  const kindLabel = (kind: string) => t(`smartCapture.kind.${kind}`);
  const reset = () => { setAiResult(null); setActions([]); setClarification(null); setCompletedActions([]); setInterpretationSource(null); setError(null); };

  return (
    <section
      className="relative isolate w-full overflow-hidden rounded-[26px] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4 shadow-xl shadow-blue-950/5 sm:p-6 lg:p-7"
      aria-label={t('smartCapture.title')}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[var(--color-accent)]" />
      <div className="pointer-events-none absolute -end-16 -top-24 h-64 w-64 rounded-full bg-[var(--color-accent-subtle)] opacity-70 blur-3xl" />

      <div className="relative">
        <header className="mb-5 flex flex-wrap items-center gap-3 sm:mb-6 sm:gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent-subtle)] text-[var(--color-accent)]">
            <Sparkles size={23} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-2xl">
              {t('smartCapture.title')}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {t('smartCapture.subtitle')}
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--color-status-success)]" aria-hidden="true" />
            {t('smartCapture.local')}
          </span>
        </header>

        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] p-2 sm:p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={text}
              disabled={completedActions.length > 0}
              onChange={event => { setText(event.target.value); setSaved(false); setError(null); reset(); }}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void interpret(); } }}
              placeholder={t('smartCapture.placeholder')}
              aria-label={t('smartCapture.placeholder')}
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-3 text-base text-[var(--color-text-primary)] outline-none transition focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent-subtle)] placeholder:text-[var(--color-text-muted)] disabled:opacity-60"
              maxLength={1200}
            />
            <button
              type="button"
              onClick={() => void interpret()}
              disabled={!text.trim() || interpreting || completedActions.length > 0}
              className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
              aria-label={t('smartCapture.aiReview')}
            >
              <WandSparkles size={17} aria-hidden="true" />
              {interpreting ? t('smartCapture.analyzing') : t('smartCapture.aiReview')}
            </button>
          </div>
        </div>

        {!aiResult && localDraft ? (
          <div className="mt-4 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]">
              <Check size={15} aria-hidden="true" />
              {t('smartCapture.localPreview')}
            </div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">{localDraft.title}</p>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              {kindLabel(localDraft.kind)} · {t('smartCapture.aiForComplex')}
            </p>
          </div>
        ) : null}

        {aiResult ? (
          <div className="mt-4 space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] p-3 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]">
                <Check size={16} aria-hidden="true" />
                {t('smartCapture.reviewActions', { count: actions.length })}
              </div>
              <button
                type="button"
                onClick={reset}
                disabled={completedActions.length > 0}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition hover:bg-[var(--color-bg-surface)] disabled:opacity-40"
                aria-label={t('common.cancel')}
              >
                <X size={17} />
              </button>
            </div>

            {clarification ? (
              <p className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3 text-sm text-[var(--color-text-secondary)]">
                {clarification}
              </p>
            ) : null}

            <div className="grid gap-3">
              {actions.map((action, index) => (
                <div
                  key={index}
                  className={\`rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3 sm:p-4 \${completedActions.includes(index) ? 'opacity-60' : ''}\`}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-[var(--color-bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                      {kindLabel(action.kind)}
                    </span>
                    <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                      {completedActions.includes(index) ? t('smartCapture.itemSaved') : \`\${Math.round(action.confidence * 100)}%\`}
                    </span>
                  </div>

                  <input
                    value={action.title}
                    disabled={completedActions.includes(index)}
                    onChange={event => updateAction(index, { title: event.target.value })}
                    className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2.5 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)] disabled:opacity-60"
                    aria-label={t('smartCapture.actionTitle')}
                  />

                  {action.kind === 'expense' || action.kind === 'income' ? (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        value={action.amount ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { amount: event.target.value || null })}
                        placeholder={t('smartCapture.amount')}
                        inputMode="decimal"
                        className="min-h-11 min-w-0 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)]"
                      />
                      <select
                        value={action.currency ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { currency: (event.target.value || null) as EditableAction['currency'] })}
                        className="min-h-11 min-w-0 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)]"
                      >
                        <option value="">{t('smartCapture.chooseCurrency')}</option>
                        <option value="EGP">EGP</option>
                        <option value="USD">USD</option>
                        <option value="SYP">SYP</option>
                      </select>
                    </div>
                  ) : null}

                  {action.kind === 'task' ? (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="date"
                        value={action.dueDate ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { dueDate: event.target.value || null })}
                        className="min-h-11 min-w-0 w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)]"
                      />
                      <input
                        type="time"
                        value={action.dueTime ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { dueTime: event.target.value || null })}
                        className="min-h-11 min-w-0 w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)]"
                      />
                    </div>
                  ) : null}

                  {action.description ? (
                    <p className="mt-3 text-xs leading-relaxed text-[var(--color-text-secondary)]">{action.description}</p>
                  ) : null}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void saveActions()}
              disabled={!actions.length || saving || actions.some((a, index) => !completedActions.includes(index) && !a.title.trim())}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-4 text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-50"
            >
              <CornerDownLeft size={16} aria-hidden="true" />
              {saving ? t('smartCapture.saving') : t('smartCapture.confirmAll')}
            </button>
          </div>
        ) : null}

        {saved ? (
          <p role="status" className="mt-3 text-sm font-medium text-[var(--color-status-success)]">{t('smartCapture.saved')}</p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-3 rounded-xl bg-[var(--color-bg-elevated)] p-3 text-sm text-[var(--color-status-danger)]">{error}</p>
        ) : null}
      </div>
    </section>
  );
}
