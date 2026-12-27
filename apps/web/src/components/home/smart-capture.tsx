'use client';

import React, { useMemo, useState } from 'react';
import { Check, CornerDownLeft, Sparkles, WandSparkles, X } from 'lucide-react';
import { isLocallyConfidentCapture, parseSmartCapture } from '@lifeos/api-client';
import type { CaptureAction, CaptureInterpretation } from '@lifeos/validation';
import { apiClient } from '@/lib/api';
import { useTranslation } from '@/lib/i18n';
import { EntityPicker } from '@/components/connected/entity-picker';
import { connectedApi } from '@/lib/connected';

type EditableAction = CaptureAction & {
  amount: string | null;
  currency: 'USD' | 'EGP' | 'SYP' | null;
  projectId?: string | null;
  projectName?: string | null;
  goalId?: string | null;
  goalName?: string | null;
  areaId?: string | null;
  areaName?: string | null;
  inInbox?: boolean;
};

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
  const [linkToCreatedProject, setLinkToCreatedProject] = useState(false);

  const interpret = async () => {
    if (!text.trim() || interpreting) return;
    setInterpreting(true); setError(null); setSaved(false);
    try {
      const captureLocale = locale === 'ar' ? 'ar' : 'en';
      if (isLocallyConfidentCapture(text.trim(), localDraft) && localDraft?.kind !== 'expense' && localDraft?.kind !== 'income') {
        const action: CaptureAction = { ...localDraft!, confidence: 0.9 };
        const result: CaptureInterpretation = { actions: [action], needsClarification: false, clarification: null, missingFields: [] };
        setInterpretationSource('local'); setAiResult(result);
        setActions([action]); setClarification(null); setCompletedActions([]);
        return;
      }
      const learned = await apiClient.post<{ actionKind: CaptureAction['kind'] | null }>('/api/capture/learning/lookup', { text: text.trim(), locale: captureLocale });
      if (learned.actionKind && learned.actionKind !== 'expense' && learned.actionKind !== 'income') {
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
      const financeCategories = await apiClient.finances.categories.list();
      const result = await apiClient.post<CaptureInterpretation>('/api/capture/interpret', {
        text: text.trim(), locale: captureLocale, timezone: zone,
        financeCategories: financeCategories.map(({ name, type }) => ({ name, type })),
        referenceDate: `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}-${parts.find(part => part.type === 'day')?.value}`,
        ...(conversationContext ? { context: conversationContext.slice(-1600) } : {}),
      });
      setInterpretationSource('ai');
      setAiResult(result);
      // Explicit amount/currency parsed locally are source facts; do not let the
      // hosted interpreter silently replace (for example) EGP with USD.
      const reviewedActions = result.actions.map(action => {
        if ((action.kind === 'expense' || action.kind === 'income') && localDraft?.kind === action.kind && localDraft.amount) {
          return { ...action, title: localDraft.title, amount: localDraft.amount, currency: localDraft.currency ?? action.currency };
        }
        return { ...action };
      });
      setActions(reviewedActions);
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
    let createdProjectId: string | null = null;
    try {
      // When tasks should link to a project this capture creates, the project
      // is created first so the post-create PATCH has somewhere to point.
      const ordered = actions
        .map((action, index) => ({ action, index }))
        .sort((a, b) =>
          linkToCreatedProject
            ? Number(b.action.kind === 'project') - Number(a.action.kind === 'project')
            : a.index - b.index
        );
      for (const { action, index } of ordered) {
        if (completed.has(index)) continue;
        if (action.kind === 'task') {
          const created = await apiClient.tasks.create({
            title: action.title,
            description: action.description,
            priority: action.priority,
            dueDate: action.dueDate,
            dueTime: action.dueTime,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            projectId: action.projectId ?? null,
            goalId: action.goalId ?? null,
            areaId: action.areaId ?? null,
            inInbox: Boolean(action.inInbox),
          });
          if (linkToCreatedProject && createdProjectId && !action.projectId) {
            await connectedApi.patchEntity('task', created.id, { projectId: createdProjectId });
          }
        } else if (action.kind === 'note') {
          await apiClient.notes.create({
            title: action.title.slice(0, 100),
            content: action.description ?? action.title,
            areaId: action.areaId ?? null,
            inInbox: Boolean(action.inInbox),
          });
        } else if (action.kind === 'habit') {
          await apiClient.habits.create({ title: action.title, type: action.habitType ?? 'POSITIVE', goalId: action.goalId ?? null, areaId: action.areaId ?? null });
        } else if (action.kind === 'goal') {
          await apiClient.goals.create({ title: action.title, metricType: 'NUMERIC', areaId: action.areaId ?? null });
        } else if (action.kind === 'project') {
          const created = await apiClient.projects.create({ name: action.title, areaId: action.areaId ?? null });
          if (!createdProjectId) createdProjectId = created.id;
        } else if (action.kind === 'expense' || action.kind === 'income') {
          const type = action.kind === 'income' ? 'INCOME' : 'EXPENSE';
          const categories = await apiClient.finances.categories.list();
          const normalizeCategory = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').trim();
          const suggestedName = action.categoryName?.trim() || (locale === 'ar' ? 'أخرى' : 'Other');
          let category = categories.find(item => item.type === type && normalizeCategory(item.name) === normalizeCategory(suggestedName));
          if (!category) {
            category = await apiClient.finances.categories.create({ name: suggestedName, type });
          }
          await apiClient.finances.transactions.create({
            date: new Date().toLocaleDateString('en-CA'),
            amount: action.amount!,
            currency: action.currency!,
            type,
            categoryId: category.id,
            description: action.title,
            projectId: action.projectId ?? null,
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
      id="smart-capture"
      className="smart-capture"
      aria-label={t('smartCapture.title')}
    >
      <div className="smart-capture-accent" />
      <div className="smart-capture-glow" />

      <div className="smart-capture-content">
        <header className="smart-capture-header">
          <span className="smart-capture-icon">
            <Sparkles size={23} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="smart-capture-heading">
            <h2 className="smart-capture-title">
              {t('smartCapture.title')}
            </h2>
            <p className="smart-capture-subtitle">
              {t('smartCapture.subtitle')}
            </p>
          </div>
          <span className="smart-capture-status">
            <span className="smart-capture-status-dot" aria-hidden="true" />
            {t('smartCapture.local')}
          </span>
        </header>

        <div className="smart-capture-composer">
          <div className="smart-capture-input-row">
            <input
              value={text}
              disabled={completedActions.length > 0}
              onChange={event => { setText(event.target.value); setSaved(false); setError(null); reset(); }}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void interpret(); } }}
              placeholder={t('smartCapture.placeholder')}
              aria-label={t('smartCapture.placeholder')}
              className="smart-capture-input"
              maxLength={1200}
            />
            <button
              type="button"
              onClick={() => void interpret()}
              disabled={!text.trim() || interpreting || completedActions.length > 0}
              className="smart-capture-review"
              aria-label={t('smartCapture.aiReview')}
            >
              <WandSparkles size={17} aria-hidden="true" />
              {interpreting ? t('smartCapture.analyzing') : t('smartCapture.aiReview')}
            </button>
          </div>
        </div>

        {!aiResult && localDraft ? (
          <div className="smart-capture-preview">
            <div className="smart-capture-preview-label">
              <Check size={15} aria-hidden="true" />
              {t('smartCapture.localPreview')}
            </div>
            <p className="smart-capture-preview-title">{localDraft.title}</p>
            <p className="smart-capture-preview-meta">
              {kindLabel(localDraft.kind)} · {t('smartCapture.aiForComplex')}
            </p>
          </div>
        ) : null}

        {aiResult ? (
          <div className="smart-capture-review-panel">
            <div className="smart-capture-review-heading">
              <div className="smart-capture-review-label">
                <Check size={16} aria-hidden="true" />
                {t('smartCapture.reviewActions', { count: actions.length })}
              </div>
              <button
                type="button"
                onClick={reset}
                disabled={completedActions.length > 0}
                className="smart-capture-cancel"
                aria-label={t('common.cancel')}
              >
                <X size={17} />
              </button>
            </div>

            {clarification ? (
              <p className="smart-capture-clarification">
                {clarification}
              </p>
            ) : null}

            <div className="smart-capture-actions">
              {actions.map((action, index) => (
                <div
                  key={index}
                  className={`smart-capture-action ${completedActions.includes(index) ? 'is-complete' : ''}`}
                >
                  <div className="smart-capture-action-meta">
                    <span className="smart-capture-kind">
                      {kindLabel(action.kind)}
                    </span>
                    <span className="smart-capture-confidence">
                      {completedActions.includes(index) ? t('smartCapture.itemSaved') : `${Math.round(action.confidence * 100)}%`}
                    </span>
                  </div>

                  <input
                    value={action.title}
                    disabled={completedActions.includes(index)}
                    onChange={event => updateAction(index, { title: event.target.value })}
                    className="smart-capture-field"
                    aria-label={t('smartCapture.actionTitle')}
                  />

                  {action.kind === 'expense' || action.kind === 'income' ? (
                    <label className="smart-capture-category-label">
                      {locale === 'ar' ? 'الفئة المالية' : 'Finance category'}
                      <input
                        value={action.categoryName ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { categoryName: event.target.value })}
                        placeholder={locale === 'ar' ? 'مثلاً: طعام، مواصلات، صحة' : 'e.g. Food, Transport, Health'}
                        className="smart-capture-field"
                      />
                    </label>
                  ) : null}

                  {action.kind === 'expense' || action.kind === 'income' ? (
                    <div className="smart-capture-field-row">
                      <input
                        value={action.amount ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { amount: event.target.value || null })}
                        placeholder={t('smartCapture.amount')}
                        inputMode="decimal"
                        className="smart-capture-field"
                      />
                      <select
                        value={action.currency ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { currency: (event.target.value || null) as EditableAction['currency'] })}
                        className="smart-capture-field"
                      >
                        <option value="">{t('smartCapture.chooseCurrency')}</option>
                        <option value="EGP">EGP</option>
                        <option value="USD">USD</option>
                        <option value="SYP">SYP</option>
                      </select>
                    </div>
                  ) : null}

                  {action.kind === 'task' ? (
                    <div className="smart-capture-field-row">
                      <input
                        type="date"
                        value={action.dueDate ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { dueDate: event.target.value || null })}
                        className="smart-capture-field"
                      />
                      <input
                        type="time"
                        value={action.dueTime ?? ''}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { dueTime: event.target.value || null })}
                        className="smart-capture-field"
                      />
                    </div>
                  ) : null}

                  {action.kind === 'task' || action.kind === 'expense' || action.kind === 'income' ? (
                    <EntityPicker
                      type="project"
                      value={action.projectId ?? null}
                      valueLabel={action.projectName ?? null}
                      label={t('connected.capture.project')}
                      disabled={completedActions.includes(index)}
                      onChange={(id, option) => updateAction(index, { projectId: id, projectName: option?.title ?? null })}
                    />
                  ) : null}
                  {action.kind === 'task' || action.kind === 'habit' ? (
                    <EntityPicker
                      type="goal"
                      value={action.goalId ?? null}
                      valueLabel={action.goalName ?? null}
                      label={t('connected.capture.goal')}
                      disabled={completedActions.includes(index)}
                      onChange={(id, option) => updateAction(index, { goalId: id, goalName: option?.title ?? null })}
                    />
                  ) : null}
                  {action.kind === 'task' || action.kind === 'note' || action.kind === 'habit' || action.kind === 'goal' || action.kind === 'project' ? (
                    <EntityPicker
                      type="area"
                      value={action.areaId ?? null}
                      valueLabel={action.areaName ?? null}
                      label={t('connected.capture.area')}
                      disabled={completedActions.includes(index)}
                      onChange={(id, option) => updateAction(index, { areaId: id, areaName: option?.title ?? null })}
                    />
                  ) : null}
                  {action.kind === 'task' || action.kind === 'note' ? (
                    <label className="cx-check-row">
                      <input
                        type="checkbox"
                        checked={Boolean(action.inInbox)}
                        disabled={completedActions.includes(index)}
                        onChange={event => updateAction(index, { inInbox: event.target.checked })}
                      />
                      <span>{t('connected.capture.saveToInbox')}</span>
                    </label>
                  ) : null}

                  {action.description ? (
                    <p className="smart-capture-description">{action.description}</p>
                  ) : null}
                </div>
              ))}
            </div>

            {actions.some(action => action.kind === 'project') && actions.some(action => action.kind === 'task') ? (
              <label className="cx-check-row">
                <input
                  type="checkbox"
                  checked={linkToCreatedProject}
                  onChange={event => setLinkToCreatedProject(event.target.checked)}
                />
                <span>{t('connected.capture.linkToCreatedProject')}</span>
              </label>
            ) : null}

            <button
              type="button"
              onClick={() => void saveActions()}
              disabled={!actions.length || saving || actions.some((a, index) => !completedActions.includes(index) && !a.title.trim())}
              className="smart-capture-save"
            >
              <CornerDownLeft size={16} aria-hidden="true" />
              {saving ? t('smartCapture.saving') : t('smartCapture.confirmAll')}
            </button>
          </div>
        ) : null}

        {saved ? (
          <p role="status" className="smart-capture-success">{t('smartCapture.saved')}</p>
        ) : null}
        {error ? (
          <p role="alert" className="smart-capture-error">{error}</p>
        ) : null}
      </div>
    </section>
  );
}
