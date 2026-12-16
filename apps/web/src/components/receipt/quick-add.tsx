'use client';

// Life OS — Quick add for the receipt
// Standards: FR-HOME-004 (quick capture), NFR-VAL-002 (server-side validation)
//
// The receipt keeps quick capture: a task (with its duration, which is what
// makes the receipt's line items add up), a note, or an expense.

import React, { useState } from 'react';
import type { TaskPriority } from '@lifeos/contracts';
import { useTranslation } from '@/lib/i18n';
import { apiClient } from '@/lib/api';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

export type QuickAddKind = 'task' | 'note' | 'transaction' | null;

interface QuickAddDialogsProps {
  open: QuickAddKind;
  onClose: () => void;
  onSaved: () => void;
}

export function QuickAddDialogs({ open, onClose, onSaved }: QuickAddDialogsProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('P3_MEDIUM');
  const [taskMinutes, setTaskMinutes] = useState('');
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);

  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txCurrency, setTxCurrency] = useState<'USD' | 'EGP' | 'SYP'>('USD');
  const [txDescription, setTxDescription] = useState('');
  const [txSubmitting, setTxSubmitting] = useState(false);

  const handleCreateTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!taskTitle.trim()) return;

    setTaskSubmitting(true);
    try {
      const minutes = Number(taskMinutes);
      await apiClient.tasks.create({
        title: taskTitle.trim(),
        priority: taskPriority,
        dueDate: new Date().toISOString().split('T')[0],
        estimatedMinutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : null,
      });
      showToast({ type: 'success', title: t('tasks.createSuccess') });
      setTaskTitle('');
      setTaskMinutes('');
      onClose();
      onSaved();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setTaskSubmitting(false);
    }
  };

  const handleCreateNote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!noteTitle.trim()) return;

    setNoteSubmitting(true);
    try {
      await apiClient.notes.create({ title: noteTitle.trim(), content: noteContent.trim() });
      showToast({ type: 'success', title: t('notes.createSuccess') });
      setNoteTitle('');
      setNoteContent('');
      onClose();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setNoteSubmitting(false);
    }
  };

  const handleCreateTransaction = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!txAmount || Number.isNaN(Number(txAmount))) return;

    setTxSubmitting(true);
    try {
      const categories = await apiClient.finances.categories.list();
      const category = categories.find((item) => item.type === txType) ?? categories[0];
      if (!category) {
        showToast({ type: 'error', title: t('common.error'), message: t('finances.noCategories') });
        return;
      }

      await apiClient.finances.transactions.create({
        type: txType,
        amount: Number(txAmount).toFixed(2),
        currency: txCurrency,
        categoryId: category.id,
        date: new Date().toISOString().split('T')[0],
        description: txDescription.trim() || undefined,
      });
      showToast({ type: 'success', title: t('finances.createSuccess') });
      setTxAmount('');
      setTxDescription('');
      onClose();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setTxSubmitting(false);
    }
  };

  return (
    <>
      <Dialog isOpen={open === 'task'} onClose={onClose} title={t('home.quickTask')}>
        <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="quick-task-title"
            label={t('tasks.title')}
            value={taskTitle}
            onChange={(event) => setTaskTitle(event.target.value)}
            required
            autoFocus
          />
          <Select
            id="quick-task-priority"
            label={t('tasks.priority')}
            value={taskPriority}
            onChange={(event) => setTaskPriority(event.target.value as TaskPriority)}
            options={[
              { value: 'P1_URGENT', label: 'P1 - Urgent' },
              { value: 'P2_HIGH', label: 'P2 - High' },
              { value: 'P3_MEDIUM', label: 'P3 - Medium' },
              { value: 'P4_LOW', label: 'P4 - Low' },
            ]}
          />
          <Input
            id="quick-task-minutes"
            label={t('receipt.estimatedMinutes')}
            type="number"
            min={1}
            max={1440}
            value={taskMinutes}
            onChange={(event) => setTaskMinutes(event.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={taskSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog isOpen={open === 'note'} onClose={onClose} title={t('home.quickNote')}>
        <form onSubmit={handleCreateNote} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="quick-note-title"
            label={t('notes.title')}
            value={noteTitle}
            onChange={(event) => setNoteTitle(event.target.value)}
            required
            autoFocus
          />
          <Input
            id="quick-note-content"
            label={t('notes.content')}
            value={noteContent}
            onChange={(event) => setNoteContent(event.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={noteSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog isOpen={open === 'transaction'} onClose={onClose} title={t('home.quickTransaction')}>
        <form onSubmit={handleCreateTransaction} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Select
            id="quick-tx-type"
            label={t('finances.type')}
            value={txType}
            onChange={(event) => setTxType(event.target.value as 'INCOME' | 'EXPENSE')}
            options={[
              { value: 'EXPENSE', label: t('finances.expense') },
              { value: 'INCOME', label: t('finances.income') },
            ]}
          />
          <Input
            id="quick-tx-amount"
            label={t('finances.amount')}
            type="number"
            step="0.01"
            value={txAmount}
            onChange={(event) => setTxAmount(event.target.value)}
            required
            autoFocus
          />
          <Select
            id="quick-tx-currency"
            label={t('finances.currency')}
            value={txCurrency}
            onChange={(event) => setTxCurrency(event.target.value as 'USD' | 'EGP' | 'SYP')}
            options={[
              { value: 'USD', label: 'USD ($)' },
              { value: 'EGP', label: 'EGP (E£)' },
              { value: 'SYP', label: 'SYP (LS)' },
            ]}
          />
          <Input
            id="quick-tx-desc"
            label={t('finances.description')}
            value={txDescription}
            onChange={(event) => setTxDescription(event.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={txSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
