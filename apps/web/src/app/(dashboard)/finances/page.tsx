'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { apiClient } from '@/lib/api';
import type {
  SupportedCurrency,
  TransactionDto,
  FinanceCategoryDto,
  BudgetDto,
  SavingsTargetDto,
  MonthlyCashFlowSummaryDto,
  TransactionType,
} from '@lifeos/contracts';
import { formatCurrencyLabel, formatMoneyDisplay } from '@lifeos/contracts';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

export default function FinancesPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  // Strict Currency Isolation: USD, EGP, SYP (New Syrian Pound only)
  const [selectedCurrency, setSelectedCurrency] = useState<SupportedCurrency>('USD');
  const [currentMonth, setCurrentMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // Data states
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [categories, setCategories] = useState<FinanceCategoryDto[]>([]);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);
  const [savingsTargets, setSavingsTargets] = useState<SavingsTargetDto[]>([]);
  const [cashFlow, setCashFlow] = useState<MonthlyCashFlowSummaryDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [isSavingsModalOpen, setIsSavingsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDeleteTxModalOpen, setIsDeleteTxModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [activeTx, setActiveTx] = useState<TransactionDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Transaction Form State
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [txDescription, setTxDescription] = useState('');

  // Category Creation Form State
  const [newCategoryName, setNewCategoryName] = useState('');

  // Budget Form State
  const [budgetCategoryId, setBudgetCategoryId] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');

  // Savings Target Form State
  const [savingsTitle, setSavingsTitle] = useState('');
  const [savingsTargetAmount, setSavingsTargetAmount] = useState('');
  const [savingsCurrentAmount, setSavingsCurrentAmount] = useState('0');
  const [savingsTargetDate, setSavingsTargetDate] = useState('');

  // CSV Import State
  const [csvContent, setCsvContent] = useState('');
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const fetchFinanceData = useCallback(async () => {
    try {
      const [txData, catData, budgetData, savingsData, flowData] = await Promise.all([
        apiClient.finances.transactions.list({ currency: selectedCurrency }),
        apiClient.finances.categories.list(),
        apiClient.finances.budgets.list(currentMonth, selectedCurrency).catch(() => []),
        apiClient.finances.savingsTargets.list(selectedCurrency).catch(() => []),
        apiClient.finances.cashFlow.getMonthlySummary(currentMonth, selectedCurrency).catch(() => null),
      ]);

      setTransactions(txData);
      setCategories(catData);
      setBudgets(budgetData);
      setSavingsTargets(savingsData);
      setCashFlow(flowData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [selectedCurrency, currentMonth, t]);

  useEffect(() => {
    let active = true;

    Promise.all([
      apiClient.finances.transactions.list({ currency: selectedCurrency }),
      apiClient.finances.categories.list(),
      apiClient.finances.budgets.list(currentMonth, selectedCurrency).catch(() => []),
      apiClient.finances.savingsTargets.list(selectedCurrency).catch(() => []),
      apiClient.finances.cashFlow.getMonthlySummary(currentMonth, selectedCurrency).catch(() => null),
    ])
      .then(([txData, catData, budgetData, savingsData, flowData]) => {
        if (!active) return;
        setTransactions(txData);
        setCategories(catData);
        setBudgets(budgetData);
        setSavingsTargets(savingsData);
        setCashFlow(flowData);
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
  }, [selectedCurrency, currentMonth, t]);

  const openCreateTxModal = () => {
    setActiveTx(null);
    setTxType('EXPENSE');
    setTxAmount('');
    setTxCategoryId(categories.find((c) => c.type === 'EXPENSE')?.id || '');
    setTxDate(new Date().toISOString().split('T')[0]);
    setTxDescription('');
    setIsTxModalOpen(true);
  };

  const openEditTxModal = (tx: TransactionDto) => {
    setActiveTx(tx);
    setTxType(tx.type);
    setTxAmount(tx.amount);
    setTxCategoryId(tx.categoryId);
    setTxDate(tx.date);
    setTxDescription(tx.description || '');
    setIsTxModalOpen(true);
  };

  // A category belongs to one transaction type, so the selection follows the
  // chosen type. Derived rather than written back from an effect: the form
  // always has a valid category for the current type, and the select never
  // shows a stale id.
  const txCategoryOptions = categories.filter((c) => c.type === txType);
  const effectiveTxCategoryId = txCategoryOptions.some((c) => c.id === txCategoryId)
    ? txCategoryId
    : txCategoryOptions[0]?.id ?? '';

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    setIsSubmitting(true);
    try {
      const created = await apiClient.finances.categories.create({
        name: newCategoryName.trim(),
        type: txType,
      });
      setCategories((prev) => [...prev, created]);
      setTxCategoryId(created.id);
      setNewCategoryName('');
      setIsCategoryModalOpen(false);
      showToast({ type: 'success', title: t('finances.categoryCreated') });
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

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txAmount || isNaN(Number(txAmount))) return;
    if (!effectiveTxCategoryId) {
      showToast({ type: 'error', title: t('common.error'), message: t('finances.selectCategory') });
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedAmount = Number(txAmount).toFixed(2);
      if (activeTx) {
        await apiClient.finances.transactions.update(activeTx.id, {
          amount: formattedAmount,
          currency: selectedCurrency,
          type: txType,
          categoryId: effectiveTxCategoryId,
          date: txDate,
          description: txDescription.trim() || null,
        });
        showToast({ type: 'success', title: t('finances.updateSuccess') });
      } else {
        await apiClient.finances.transactions.create({
          amount: formattedAmount,
          currency: selectedCurrency,
          type: txType,
          categoryId: effectiveTxCategoryId,
          date: txDate,
          description: txDescription.trim() || null,
        });
        showToast({ type: 'success', title: t('finances.createSuccess') });
      }

      setIsTxModalOpen(false);
      fetchFinanceData();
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

  const handleDeleteTransaction = async () => {
    if (!activeTx) return;

    setIsSubmitting(true);
    try {
      await apiClient.finances.transactions.delete(activeTx.id);
      showToast({ type: 'success', title: t('finances.deleteSuccess') });
      setIsDeleteTxModalOpen(false);
      setActiveTx(null);
      fetchFinanceData();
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

  const handleSetBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetCategoryId || !budgetAmount || isNaN(Number(budgetAmount))) return;

    setIsSubmitting(true);
    try {
      await apiClient.finances.budgets.set({
        categoryId: budgetCategoryId,
        currency: selectedCurrency,
        month: currentMonth,
        amount: Number(budgetAmount).toFixed(2),
        warningThreshold: 80,
        criticalThreshold: 100,
      });
      showToast({ type: 'success', title: t('finances.budgetSetSuccess') });
      setIsBudgetModalOpen(false);
      setBudgetAmount('');
      fetchFinanceData();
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

  const handleSaveSavings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!savingsTitle.trim() || !savingsTargetAmount || isNaN(Number(savingsTargetAmount))) return;

    setIsSubmitting(true);
    try {
      await apiClient.finances.savingsTargets.create({
        title: savingsTitle.trim(),
        currency: selectedCurrency,
        targetAmount: Number(savingsTargetAmount).toFixed(2),
        currentAmount: Number(savingsCurrentAmount || '0').toFixed(2),
        targetDate: savingsTargetDate || null,
      });
      showToast({ type: 'success', title: t('finances.savingsCreated') });
      setIsSavingsModalOpen(false);
      setSavingsTitle('');
      setSavingsTargetAmount('');
      setSavingsCurrentAmount('0');
      setSavingsTargetDate('');
      fetchFinanceData();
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

  const handleExportCsv = async () => {
    try {
      const csvData = await apiClient.finances.transactions.exportCsv({
        currency: selectedCurrency,
      });
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `lifeos-transactions-${selectedCurrency}-${currentMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast({ type: 'success', title: t('finances.exportSuccess') });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvContent.trim()) return;

    setIsSubmitting(true);
    setImportSummary(null);
    try {
      const res = await apiClient.finances.transactions.importCsv(csvContent, selectedCurrency);
      setImportSummary(`Successfully imported ${res.importedCount} transactions.`);
      showToast({
        type: 'success',
        title: t('finances.importSuccess'),
        message: `Imported ${res.importedCount} transactions.`,
      });
      fetchFinanceData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'CSV import failed';
      setImportSummary(`Error: ${msg}`);
      showToast({ type: 'error', title: t('finances.importFailed'), message: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  if (error) {
    return (
      <EmptyState
        title={t('common.error')}
        description={error}
        action={
          <Button variant="primary" onClick={fetchFinanceData}>
            {t('common.retry')}
          </Button>
        }
      />
    );
  }

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Strict Currency Selector Pill Bar (FR-FIN-003, AGENTS.md §5) */}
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
            {t('finances.title')}
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--space-1)',
            }}
          >
            {t('finances.subtitle')}
          </p>
        </div>

        {/* Currency Switcher */}
        {/* The currency switch is a ruled band on the paper, like the filter rows. */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', backgroundColor: 'transparent', padding: 'var(--space-1) 0', borderBottom: '1px dashed var(--color-receipt-rule-dashed)' }}>
          {(['USD', 'EGP', 'SYP'] as const).map((curr) => {
            const isActive = selectedCurrency === curr;
            return (
              <Button
                key={curr}
                variant={isActive ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setSelectedCurrency(curr)}
                aria-pressed={isActive}
                style={{ fontWeight: isActive ? 'var(--font-weight-bold)' : 'var(--font-weight-medium)' }}
              >
                {formatCurrencyLabel(curr, locale)}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Monthly Cash Flow Card (Strictly per currency) */}
      <Card>
        <CardHeader>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <CardTitle>{t('finances.cashFlow')} — {selectedCurrency}</CardTitle>
            <Input
              id="finances-month-picker"
              aria-label={t('finances.selectMonth') || 'Select Month'}
              type="month"
              value={currentMonth}
              onChange={(e) => setCurrentMonth(e.target.value)}
              style={{ width: '160px' }}
            />
          </div>
        </CardHeader>
        <CardContent>
          {cashFlow ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              <div style={{ backgroundColor: 'var(--color-bg-elevated)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-1)' }}>
                  {t('finances.totalIncome')}
                </div>
                <div style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-status-success)' }}>
                  {formatMoneyDisplay({ amount: cashFlow.totalIncome, currency: selectedCurrency }, locale)}
                </div>
              </div>

              <div style={{ backgroundColor: 'var(--color-bg-elevated)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-1)' }}>
                  {t('finances.totalExpenses')}
                </div>
                <div style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-status-danger)' }}>
                  {formatMoneyDisplay({ amount: cashFlow.totalExpenses, currency: selectedCurrency }, locale)}
                </div>
              </div>

              <div style={{ backgroundColor: 'var(--color-bg-elevated)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-1)' }}>
                  {t('finances.netCashFlow')}
                </div>
                <div
                  style={{
                    fontSize: 'var(--font-size-xl)',
                    fontWeight: 'var(--font-weight-bold)',
                    color: Number(cashFlow.netCashFlow) >= 0 ? 'var(--color-status-success)' : 'var(--color-status-danger)',
                  }}
                >
                  {formatMoneyDisplay({ amount: cashFlow.netCashFlow, currency: selectedCurrency }, locale)}
                </div>
              </div>
            </div>
          ) : (
            <Skeleton height="80px" />
          )}
        </CardContent>
      </Card>

      {/* Grid: Category Budgets (with 80%/100% alerts) & Savings Targets */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
        {/* Category Budgets */}
        <Card>
          <CardHeader>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <CardTitle>{t('finances.budgets')}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setIsBudgetModalOpen(true)}>
                + {t('finances.setBudget')}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {budgets.length === 0 ? (
              <EmptyState title={t('finances.noBudgets')} description={t('finances.noBudgetsDesc')} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                {budgets.map((b) => {
                  const spent = transactions
                    .filter((tx) => tx.categoryId === b.categoryId && tx.type === 'EXPENSE' && tx.date.startsWith(currentMonth))
                    .reduce((sum, tx) => sum + Number(tx.amount), 0);
                  const limit = Number(b.amount);
                  const percentage = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                  const isCritical = percentage >= 100;
                  const isWarning = percentage >= 80 && !isCritical;

                  return (
                    <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--font-size-sm)' }}>
                        <span style={{ fontWeight: 'var(--font-weight-medium)' }}>
                          {categoryMap.get(b.categoryId) || 'Category'}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                          {isCritical && <Badge variant="danger" size="sm">100% {t('finances.criticalAlert')}</Badge>}
                          {isWarning && <Badge variant="warning" size="sm">80% {t('finances.warningAlert')}</Badge>}
                          <span>
                            {formatMoneyDisplay({ amount: String(spent), currency: selectedCurrency }, locale)} /{' '}
                            {formatMoneyDisplay({ amount: b.amount, currency: selectedCurrency }, locale)}
                          </span>
                        </div>
                      </div>
                      <ProgressBar
                        value={percentage}
                        variant={isCritical ? 'danger' : isWarning ? 'warning' : 'primary'}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Savings Targets */}
        <Card>
          <CardHeader>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <CardTitle>{t('finances.savingsTargets')}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setIsSavingsModalOpen(true)}>
                + {t('finances.addSavingsTarget')}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {savingsTargets.length === 0 ? (
              <EmptyState title={t('finances.noSavings')} description={t('finances.noSavingsDesc')} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                {savingsTargets.map((target) => {
                  const current = Number(target.currentAmount || 0);
                  const targetAmt = Number(target.targetAmount);
                  const percentage = targetAmt > 0 ? Math.min(100, Math.round((current / targetAmt) * 100)) : 0;

                  return (
                    <div key={target.id} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--font-size-sm)' }}>
                        <span style={{ fontWeight: 'var(--font-weight-medium)' }}>{target.title}</span>
                        <span>
                          {formatMoneyDisplay({ amount: String(current), currency: selectedCurrency }, locale)} /{' '}
                          {formatMoneyDisplay({ amount: target.targetAmount, currency: selectedCurrency }, locale)}
                        </span>
                      </div>
                      <ProgressBar value={percentage} variant={percentage === 100 ? 'success' : 'primary'} />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction Ledger */}
      <Card>
        <CardHeader>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <CardTitle>{t('finances.transactions')} ({selectedCurrency})</CardTitle>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Button variant="outline" size="sm" onClick={handleExportCsv}>
                ⬇ CSV {t('finances.export')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setIsImportModalOpen(true); setCsvContent(''); setImportSummary(null); }}>
                ⬆ CSV {t('finances.import')}
              </Button>
              <Button variant="primary" size="sm" onClick={openCreateTxModal}>
                + {t('finances.addTransaction')}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton height="140px" />
          ) : transactions.length === 0 ? (
            <EmptyState
              title={t('finances.noTransactions')}
              description={t('finances.noTransactionsDesc')}
              action={
                <Button variant="primary" onClick={openCreateTxModal}>
                  + {t('finances.addTransaction')}
                </Button>
              }
            />
          ) : (
            <>
              <div className="fin-table-wide" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: '560px', borderCollapse: 'collapse', textAlign: locale === 'ar' ? 'right' : 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-subtle)', color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-xs)' }}>
                    <th style={{ padding: 'var(--space-3)' }}>{t('finances.date')}</th>
                    <th style={{ padding: 'var(--space-3)' }}>{t('finances.category')}</th>
                    <th style={{ padding: 'var(--space-3)' }}>{t('finances.description')}</th>
                    <th style={{ padding: 'var(--space-3)' }}>{t('finances.type')}</th>
                    <th style={{ padding: 'var(--space-3)', textAlign: locale === 'ar' ? 'left' : 'right' }}>{t('finances.amount')}</th>
                    <th style={{ padding: 'var(--space-3)', textAlign: 'center' }}>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => {
                    const isExpense = tx.type === 'EXPENSE';
                    return (
                      <tr key={tx.id} style={{ borderBottom: '1px solid var(--color-border-subtle)', fontSize: 'var(--font-size-sm)' }}>
                        <td style={{ padding: 'var(--space-3)', color: 'var(--color-text-secondary)' }}>{tx.date}</td>
                        <td style={{ padding: 'var(--space-3)', fontWeight: 'var(--font-weight-medium)' }}>
                          {categoryMap.get(tx.categoryId) || '—'}
                        </td>
                        <td style={{ padding: 'var(--space-3)' }}>{tx.description || '—'}</td>
                        <td style={{ padding: 'var(--space-3)' }}>
                          <Badge variant={isExpense ? 'danger' : 'success'} size="sm">
                            {isExpense ? t('finances.expense') : t('finances.income')}
                          </Badge>
                        </td>
                        <td
                          style={{
                            padding: 'var(--space-3)',
                            fontWeight: 'var(--font-weight-bold)',
                            textAlign: locale === 'ar' ? 'left' : 'right',
                            color: isExpense ? 'var(--color-status-danger)' : 'var(--color-status-success)',
                          }}
                        >
                          {isExpense ? '-' : '+'}
                          {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                        </td>
                        <td style={{ padding: 'var(--space-3)', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-1)' }}>
                            <Button variant="ghost" size="sm" onClick={() => openEditTxModal(tx)}>
                              {t('common.edit')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setActiveTx(tx);
                                setIsDeleteTxModalOpen(true);
                              }}
                              style={{ color: 'var(--color-status-danger)' }}
                            >
                              {t('common.delete')}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>

              {/* Below 600px the table cannot show an amount and its actions at
                  once, so each transaction prints as a slip line instead. The
                  amount is the point of the row, so it goes on the top line. */}
              <div className="fin-stack">
                {transactions.map((tx) => {
                  const isExpense = tx.type === 'EXPENSE';
                  return (
                    <div key={tx.id} className="fin-stack-line">
                      <div className="fin-stack-top">
                        <span style={{ fontWeight: 'var(--font-weight-medium)' }}>
                          {categoryMap.get(tx.categoryId) || tx.description || '—'}
                        </span>
                        <span
                          style={{
                            fontWeight: 'var(--font-weight-bold)',
                            fontVariantNumeric: 'tabular-nums',
                            color: isExpense ? 'var(--color-status-danger)' : 'var(--color-status-success)',
                          }}
                        >
                          {isExpense ? '-' : '+'}
                          {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                        </span>
                      </div>
                      <div className="fin-stack-meta">
                        <span>{tx.date}</span>
                        <Badge variant={isExpense ? 'danger' : 'success'} size="sm">
                          {isExpense ? t('finances.expense') : t('finances.income')}
                        </Badge>
                        {tx.description && categoryMap.get(tx.categoryId) ? <span>{tx.description}</span> : null}
                      </div>
                      <div className="fin-stack-actions">
                        <Button variant="ghost" size="sm" onClick={() => openEditTxModal(tx)}>
                          {t('common.edit')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setActiveTx(tx);
                            setIsDeleteTxModalOpen(true);
                          }}
                          style={{ color: 'var(--color-status-danger)' }}
                        >
                          {t('common.delete')}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Transaction Create / Edit Dialog */}
      <Dialog
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        title={activeTx ? t('finances.editTransaction') : t('finances.addTransaction')}
      >
        <form onSubmit={handleSaveTransaction} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Select
              id="tx-type-select"
              label={t('finances.type')}
              value={txType}
              onChange={(e) => setTxType(e.target.value as TransactionType)}
              options={[
                { value: 'EXPENSE', label: t('finances.expense') },
                { value: 'INCOME', label: t('finances.income') },
              ]}
            />

            <Input
              id="tx-amount-input"
              type="number"
              step="0.01"
              label={`${t('finances.amount')} (${selectedCurrency})`}
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <Select
                id="tx-category-select"
                label={t('finances.category')}
                value={effectiveTxCategoryId}
                onChange={(e) => setTxCategoryId(e.target.value)}
                options={txCategoryOptions.map((c) => ({ value: c.id, label: c.name }))}
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setNewCategoryName('');
                  setIsCategoryModalOpen(true);
                }}
                style={{ alignSelf: 'flex-start' }}
              >
                + {t('finances.addCategory')}
              </Button>
            </div>

            <Input
              id="tx-date-input"
              type="date"
              label={t('finances.date')}
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              required
            />
          </div>

          <Input
            id="tx-desc-input"
            label={t('finances.description')}
            value={txDescription}
            onChange={(e) => setTxDescription(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsTxModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Inline Category Creation Dialog (FR-FIN-004) */}
      <Dialog
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title={`${t('finances.addCategory')} (${t(txType === 'EXPENSE' ? 'finances.expense' : 'finances.income')})`}
      >
        <form onSubmit={handleCreateCategory} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="new-category-name"
            label={t('finances.categoryName')}
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            required
            autoFocus
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsCategoryModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Set Budget Dialog */}
      <Dialog
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        title={`${t('finances.setBudget')} (${selectedCurrency} — ${currentMonth})`}
      >
        <form onSubmit={handleSetBudget} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Select
            id="budget-category-select"
            label={t('finances.category')}
            value={budgetCategoryId}
            onChange={(e) => setBudgetCategoryId(e.target.value)}
            options={categories
              .filter((c) => c.type === 'EXPENSE')
              .map((c) => ({ value: c.id, label: c.name }))}
            required
            autoFocus
          />

          <Input
            id="budget-amount-input"
            type="number"
            step="0.01"
            label={`${t('finances.budgetAmount')} (${selectedCurrency})`}
            value={budgetAmount}
            onChange={(e) => setBudgetAmount(e.target.value)}
            required
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsBudgetModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Savings Target Dialog */}
      <Dialog
        isOpen={isSavingsModalOpen}
        onClose={() => setIsSavingsModalOpen(false)}
        title={`${t('finances.addSavingsTarget')} (${selectedCurrency})`}
      >
        <form onSubmit={handleSaveSavings} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="savings-title-input"
            label={t('finances.title')}
            placeholder="e.g. Emergency Fund, Down Payment"
            value={savingsTitle}
            onChange={(e) => setSavingsTitle(e.target.value)}
            required
            autoFocus
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Input
              id="savings-target-amt"
              type="number"
              step="0.01"
              label={`${t('finances.targetAmount')} (${selectedCurrency})`}
              value={savingsTargetAmount}
              onChange={(e) => setSavingsTargetAmount(e.target.value)}
              required
            />
            <Input
              id="savings-current-amt"
              type="number"
              step="0.01"
              label={`${t('finances.currentAmount')} (${selectedCurrency})`}
              value={savingsCurrentAmount}
              onChange={(e) => setSavingsCurrentAmount(e.target.value)}
            />
          </div>

          <Input
            id="savings-target-date"
            type="date"
            label={t('finances.targetDate')}
            value={savingsTargetDate}
            onChange={(e) => setSavingsTargetDate(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsSavingsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* CSV Import Dialog */}
      <Dialog
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title={`CSV ${t('finances.import')} (${selectedCurrency})`}
      >
        <form onSubmit={handleImportCsv} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
            Paste CSV data containing columns: <code>date,amount,currency,type,category,description</code>.
            Currency must match <strong>{selectedCurrency}</strong>.
          </p>

          <textarea
            id="csv-content-input"
            rows={6}
            placeholder="date,amount,currency,type,category,description&#10;2026-10-28,150.00,USD,EXPENSE,Groceries,Weekly grocery run"
            value={csvContent}
            onChange={(e) => setCsvContent(e.target.value)}
            style={{
              width: '100%',
              padding: 'var(--space-2) var(--space-3)',
              backgroundColor: 'var(--color-bg-surface)',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-text-primary)',
              fontSize: 'var(--font-size-xs)',
              fontFamily: 'monospace',
              outline: 'none',
            }}
            required
            autoFocus
          />

          {importSummary && (
            <div
              style={{
                fontSize: 'var(--font-size-xs)',
                padding: 'var(--space-2) var(--space-3)',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: importSummary.startsWith('Error')
                  ? 'rgba(255, 69, 58, 0.1)'
                  : 'rgba(52, 199, 89, 0.1)',
                color: importSummary.startsWith('Error')
                  ? 'var(--color-status-danger)'
                  : 'var(--color-status-success)',
              }}
            >
              {importSummary}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsImportModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('finances.import')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Transaction Confirmation Dialog */}
      <Dialog
        isOpen={isDeleteTxModalOpen}
        onClose={() => setIsDeleteTxModalOpen(false)}
        title={t('finances.deleteTransaction')}
      >
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
          {t('finances.deleteConfirmDesc')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setIsDeleteTxModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleDeleteTransaction} isLoading={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
}
