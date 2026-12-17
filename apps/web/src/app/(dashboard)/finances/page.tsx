'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/i18n/format-duration';
import { formatDate } from '@/lib/i18n/format-date';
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
import { formatMoneyDisplay } from '@lifeos/contracts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { DataText } from '@/components/ui/data-text';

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

    // The column stores 18 digits with 2 decimals; anything above that is
    // rejected by the server as an unreadable payload error, so it is caught
    // here where the message can name the field.
    const requestedAmount = Number(txAmount);
    if (requestedAmount > 9999999999999999.99) {
      showToast({ type: 'error', title: t('common.error'), message: t('finances.amountTooLarge') });
      return;
    }
    if (requestedAmount <= 0) {
      showToast({ type: 'error', title: t('common.error'), message: t('finances.amountPositive') });
      return;
    }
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

  // A native month input prints its text in the browser's language, so the
  // picker is ours: six months back to one forward, labelled in the interface's
  // own month names and digits.
  const monthOptions = Array.from({ length: 8 }, (_, index) => {
    const offset = index - 7;
    const base = new Date(
      Date.UTC(Number(currentMonth.slice(0, 4)), Number(currentMonth.slice(5, 7)) - 1 + offset, 1)
    );
    const value = `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
      numberingSystem: 'latn',
    }).format(base);
    return { value, label };
  });

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* The currency is a hard partition (FR-FIN-003/011), so it is a filter
          above the page, not part of the title: it scopes everything below it. */}
      <div className="screen-head">
        <h1 className="screen-title">{t('finances.title')}</h1>
        <button type="button" className="screen-head-action" onClick={openCreateTxModal}>
          + {t('finances.addTransaction')}
        </button>
      </div>

      <div className="screen-filters">
        {(['USD', 'EGP', 'SYP'] as const).map((curr) => {
          const isActive = selectedCurrency === curr;
          return (
            <button
              key={curr}
              type="button"
              className="screen-head-action"
              aria-pressed={isActive}
              onClick={() => setSelectedCurrency(curr)}
              style={{
                flex: '0 0 auto',
                ...(isActive
                  ? { borderColor: 'var(--color-receipt-accent)', color: 'var(--color-receipt-accent)' }
                  : {}),
              }}
            >
              {t(`currency.${curr.toLowerCase()}`)}
            </button>
          );
        })}
        <div style={{ flex: '0 0 auto' }}>
          <select
            id="finances-month-picker"
            aria-label={t('finances.selectMonth') || 'Select Month'}
            value={currentMonth}
            onChange={(e) => setCurrentMonth(e.target.value)}
            style={{
              minHeight: '40px',
              padding: '0 var(--space-3)',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: 'var(--radius-xs)',
              backgroundColor: 'transparent',
              color: 'var(--color-text-primary)',
              fontFamily: 'inherit',
              fontSize: 'var(--font-size-sm)',
            }}
          >
            {monthOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* The month's one number: what came in, what went out, what is left. */}
      {cashFlow ? (
        <section className="home-hero" aria-label={t('finances.netCashFlow')}>
          <span className="home-hero-label">
            {t('finances.netCashFlow')} — {t(`currency.${selectedCurrency.toLowerCase()}`)}
          </span>
          <span className="home-hero-title receipt-numeric">
            {formatMoneyDisplay({ amount: cashFlow.netCashFlow, currency: selectedCurrency }, locale)}
          </span>
          <span className="home-hero-meta">
            <span>
              {t('finances.totalIncome')}{' '}
              <bdi className="receipt-numeric">
                {formatMoneyDisplay({ amount: cashFlow.totalIncome, currency: selectedCurrency }, locale)}
              </bdi>
            </span>
            <span>
              {t('finances.totalExpenses')}{' '}
              <bdi className="receipt-numeric">
                {formatMoneyDisplay({ amount: cashFlow.totalExpenses, currency: selectedCurrency }, locale)}
              </bdi>
            </span>
          </span>
          <div className="home-hero-actions" data-stack="true">
            <button type="button" className="home-hero-primary" onClick={openCreateTxModal}>
              {t('finances.addTransaction')}
            </button>
          </div>
        </section>
      ) : (
        <Skeleton height="80px" />
      )}

      {/* Budgets: a ceiling, what is spent against it, and the alert when the
          ceiling is near. Rows, because they are read against each other. */}
      <div className="screen-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <h2 className="screen-section-title">{t('finances.budgets')}</h2>
          <button type="button" className="screen-head-action" onClick={() => setIsBudgetModalOpen(true)}>
            + {t('finances.setBudget')}
          </button>
        </div>
        {budgets.length === 0 ? (
          <EmptyState title={t('finances.noBudgets')} description={t('finances.noBudgetsDesc')} />
        ) : (
          <ul className="screen-rows">
            {budgets.map((b) => {
              const spent = transactions
                .filter((tx) => tx.categoryId === b.categoryId && tx.type === 'EXPENSE' && tx.date.startsWith(currentMonth))
                .reduce((sum, tx) => sum + Number(tx.amount), 0);
              const limit = Number(b.amount);
              // The percentage is computed from the same rounded spend the row
              // prints, so 24,000 of 100,000 can never read as 23%.
              const spentShown = Math.round(spent);
              const percentage = limit > 0 ? Math.round((spentShown / limit) * 100) : 0;
              const isCritical = percentage >= 100;
              const isWarning = percentage >= 80 && !isCritical;

              return (
                <li key={b.id} className="screen-row">
                  <div className="screen-row-main">
                    <span className="screen-row-title">
                      <DataText>{categoryMap.get(b.categoryId) || t('finances.category')}</DataText>
                    </span>
                    <span className="screen-row-meta">
                      <span>
                        <bdi className="receipt-numeric">
                          {formatMoneyDisplay({ amount: String(spentShown), currency: selectedCurrency }, locale)}
                        </bdi>{' '}
                        /{' '}
                        <bdi className="receipt-numeric">
                          {formatMoneyDisplay({ amount: b.amount, currency: selectedCurrency }, locale)}
                        </bdi>
                      </span>
                      <bdi className="receipt-numeric">{formatNumber(percentage, locale)}%</bdi>
                      {isCritical ? (
                        <span style={{ color: 'var(--color-status-danger)' }}>{t('finances.criticalAlert')}</span>
                      ) : null}
                      {isWarning ? (
                        <span style={{ color: 'var(--color-status-warning)' }}>{t('finances.warningAlert')}</span>
                      ) : null}
                    </span>
                    <ProgressBar
                      value={percentage}
                      variant={isCritical ? 'danger' : isWarning ? 'warning' : 'primary'}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Savings: the same shape, counting up instead of down. */}
      <div className="screen-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <h2 className="screen-section-title">{t('finances.savingsTargets')}</h2>
          <button type="button" className="screen-head-action" onClick={() => setIsSavingsModalOpen(true)}>
            + {t('finances.addSavingsTarget')}
          </button>
        </div>
        {savingsTargets.length === 0 ? (
          <EmptyState title={t('finances.noSavings')} description={t('finances.noSavingsDesc')} />
        ) : (
          <ul className="screen-rows">
            {savingsTargets.map((target) => {
              const current = Number(target.currentAmount || 0);
              const targetAmt = Number(target.targetAmount);
              const percentage = targetAmt > 0 ? Math.min(100, Math.round((current / targetAmt) * 100)) : 0;

              return (
                <li key={target.id} className="screen-row">
                  <div className="screen-row-main">
                    <span className="screen-row-title"><DataText>{target.title}</DataText></span>
                    <span className="screen-row-meta">
                      <span>
                        <bdi className="receipt-numeric">
                          {formatMoneyDisplay({ amount: String(current), currency: selectedCurrency }, locale)}
                        </bdi>{' '}
                        /{' '}
                        <bdi className="receipt-numeric">
                          {formatMoneyDisplay({ amount: target.targetAmount, currency: selectedCurrency }, locale)}
                        </bdi>
                      </span>
                      <bdi className="receipt-numeric">{formatNumber(percentage, locale)}%</bdi>
                    </span>
                    <ProgressBar value={percentage} variant={percentage === 100 ? 'success' : 'primary'} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Ledger: the month's lines, in the currency above. The table is the
          right shape for money in columns, so it keeps its columns and loses
          the card around them. */}
      <div className="screen-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <h2 className="screen-section-title">{t('finances.transactions')}</h2>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button type="button" className="screen-head-action" onClick={handleExportCsv}>
              CSV {t('finances.export')}
            </button>
            <button
              type="button"
              className="screen-head-action"
              onClick={() => { setIsImportModalOpen(true); setCsvContent(''); setImportSummary(null); }}
            >
              CSV {t('finances.import')}
            </button>
          </div>
        </div>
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
                        <td style={{ padding: 'var(--space-3)', color: 'var(--color-text-secondary)' }}>{formatDate(tx.date, locale)}</td>
                        <td style={{ padding: 'var(--space-3)', fontWeight: 'var(--font-weight-medium)' }}>
                          <DataText>{categoryMap.get(tx.categoryId) || '—'}</DataText>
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
                          <bdi>
                            {isExpense ? '-' : '+'}
                            {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                          </bdi>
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
                          <bdi>
                            {isExpense ? '-' : '+'}
                            {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                          </bdi>
                        </span>
                      </div>
                      <div className="fin-stack-meta">
                        <span>{formatDate(tx.date, locale)}</span>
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
      </div>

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
