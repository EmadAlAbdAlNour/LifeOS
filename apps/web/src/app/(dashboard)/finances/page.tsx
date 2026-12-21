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
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  Chip,
  EmptyLine,
  EmptyState,
  Field,
  FilterChip,
  FocusCard,
  List,
  Page,
  PageHead,
  ProgressBar,
  Ring,
  Row,
  RowAction,
  SelectInput,
  Sheet,
  TextArea,
  TextInput,
} from '@/components/design';
import { ArrowLeftRight, PiggyBank, Target, Wallet } from 'lucide-react';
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
    <Page>
      <PageHead
        title={t('finances.title')}
        subtitle={t('finances.subtitle')}
        icon={<Wallet size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="teal"
      >
        <Button onClick={openCreateTxModal}>+ {t('finances.addTransaction')}</Button>
      </PageHead>

      {/* The currency is a hard partition (FR-FIN-003/011), so it is a filter
          above the page, not part of the title: it scopes everything below it.
          The month sits beside it, because it scopes the same things. */}
      <div className="ui-page-tools">
        <div className="ui-filter-row">
          {(['USD', 'EGP', 'SYP'] as const).map((curr) => (
            <FilterChip
              key={curr}
              active={selectedCurrency === curr}
              onClick={() => setSelectedCurrency(curr)}
            >
              {t(`currency.${curr.toLowerCase()}`)}
            </FilterChip>
          ))}
        </div>
        <Field label={t('finances.selectMonth') || 'Month'} htmlFor="finances-month-picker">
          <SelectInput
            id="finances-month-picker"
            value={currentMonth}
            onChange={(event) => setCurrentMonth(event.target.value)}
            options={monthOptions}
          />
        </Field>
      </div>

      {/* The month's one number: what came in, what went out, what is left. */}
      {cashFlow ? (
        <FocusCard
          label={`${t('finances.netCashFlow')} · ${t(`currency.${selectedCurrency.toLowerCase()}`)}`}
          title={<bdi>{formatMoneyDisplay({ amount: cashFlow.netCashFlow, currency: selectedCurrency }, locale)}</bdi>}
          meta={
            <>
              <span>
                {t('finances.totalIncome')}{' '}
                <bdi>{formatMoneyDisplay({ amount: cashFlow.totalIncome, currency: selectedCurrency }, locale)}</bdi>
              </span>
              <span>
                {t('finances.totalExpenses')}{' '}
                <bdi>{formatMoneyDisplay({ amount: cashFlow.totalExpenses, currency: selectedCurrency }, locale)}</bdi>
              </span>
            </>
          }
        />
      ) : (
        <Card>
          <EmptyLine>{t('common.loading')}</EmptyLine>
        </Card>
      )}

      {/* Budgets: a ceiling, what is spent against it, and the alert when the
          ceiling is near. Rows, because they are read against each other. */}
      <Card>
        <CardHead>
          <CardTitle icon={<PiggyBank size={17} strokeWidth={1.9} aria-hidden="true" />} tone="teal">{t('finances.budgets')}</CardTitle>
          <Button variant="ghost" onClick={() => setIsBudgetModalOpen(true)}>
            + {t('finances.setBudget')}
          </Button>
        </CardHead>
        {budgets.length === 0 ? (
          <EmptyState title={t('finances.noBudgets')} description={t('finances.noBudgetsDesc')} />
        ) : (
          <List>
            {budgets.map((budget) => {
              const spent = transactions
                .filter(
                  (tx) =>
                    tx.categoryId === budget.categoryId &&
                    tx.type === 'EXPENSE' &&
                    tx.date.startsWith(currentMonth)
                )
                .reduce((sum, tx) => sum + Number(tx.amount), 0);
              const limit = Number(budget.amount);
              // The percentage is computed from the same rounded spend the row
              // prints, so 24,000 of 100,000 can never read as 23%.
              const spentShown = Math.round(spent);
              const percentage = limit > 0 ? Math.round((spentShown / limit) * 100) : 0;
              const isCritical = percentage >= 100;
              const isWarning = percentage >= 80 && !isCritical;

              return (
                <Row
                  key={budget.id}
                  title={<DataText>{categoryMap.get(budget.categoryId) || t('finances.category')}</DataText>}
                  meta={
                    <>
                      <span>
                        <bdi>{formatMoneyDisplay({ amount: String(spentShown), currency: selectedCurrency }, locale)}</bdi>
                        {' / '}
                        <bdi>{formatMoneyDisplay({ amount: budget.amount, currency: selectedCurrency }, locale)}</bdi>
                      </span>
                      {isCritical ? (
                        <span className="ui-row-flag" data-tone="danger">
                          {t('finances.criticalAlert')}
                        </span>
                      ) : null}
                      {isWarning ? (
                        <span className="ui-row-flag" data-tone="warning">
                          {t('finances.warningAlert')}
                        </span>
                      ) : null}
                    </>
                  }
                  side={
                    <Ring
                      value={percentage}
                      size={44}
                      stroke={5}
                      color={
                        isCritical
                          ? 'var(--home-danger)'
                          : isWarning
                            ? 'var(--home-warning)'
                            : 'var(--home-ring-mint)'
                      }
                    >
                      <span className="ui-ring-mini">{formatNumber(percentage, locale)}%</span>
                    </Ring>
                  }
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Savings: the same shape, counting up instead of down. */}
      <Card>
        <CardHead>
          <CardTitle icon={<Target size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">{t('finances.savingsTargets')}</CardTitle>
          <Button variant="ghost" onClick={() => setIsSavingsModalOpen(true)}>
            + {t('finances.addSavingsTarget')}
          </Button>
        </CardHead>
        {savingsTargets.length === 0 ? (
          <EmptyState title={t('finances.noSavings')} description={t('finances.noSavingsDesc')} />
        ) : (
          <List>
            {savingsTargets.map((target) => {
              const current = Number(target.currentAmount || 0);
              const targetAmt = Number(target.targetAmount);
              const percentage = targetAmt > 0 ? Math.min(100, Math.round((current / targetAmt) * 100)) : 0;

              return (
                <Row
                  key={target.id}
                  title={<DataText>{target.title}</DataText>}
                  meta={
                    <span>
                      <bdi>{formatMoneyDisplay({ amount: String(current), currency: selectedCurrency }, locale)}</bdi>
                      {' / '}
                      <bdi>{formatMoneyDisplay({ amount: target.targetAmount, currency: selectedCurrency }, locale)}</bdi>
                    </span>
                  }
                  side={<span className="ui-row-meta">{formatNumber(percentage, locale)}%</span>}
                  bar={<ProgressBar value={percentage} tone={percentage === 100 ? 'success' : 'accent'} />}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Ledger: the month's lines in the currency above. One row per line, the
          same row every other screen uses, so an amount and its actions never
          fight for the same line on a phone. */}
      <Card>
        <CardHead>
          <CardTitle icon={<ArrowLeftRight size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">{t('finances.transactions')}</CardTitle>
          <div className="ui-card-actions">
            <Button variant="ghost" onClick={handleExportCsv}>
              CSV {t('finances.export')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setIsImportModalOpen(true);
                setCsvContent('');
                setImportSummary(null);
              }}
            >
              CSV {t('finances.import')}
            </Button>
          </div>
        </CardHead>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : transactions.length === 0 ? (
          <EmptyState
            title={t('finances.noTransactions')}
            description={t('finances.noTransactionsDesc')}
            action={<Button onClick={openCreateTxModal}>+ {t('finances.addTransaction')}</Button>}
          />
        ) : (
          <List>
            {transactions.map((tx) => {
              const isExpense = tx.type === 'EXPENSE';
              return (
                <Row
                  key={tx.id}
                  title={<DataText>{categoryMap.get(tx.categoryId) || tx.description || '—'}</DataText>}
                  meta={
                    <>
                      <span>{formatDate(tx.date, locale)}</span>
                      <Chip tone={isExpense ? 'late' : 'done'}>
                        {isExpense ? t('finances.expense') : t('finances.income')}
                      </Chip>
                      {tx.description && categoryMap.get(tx.categoryId) ? <span>{tx.description}</span> : null}
                    </>
                  }
                  side={
                    <span className="ui-amount" data-tone={isExpense ? 'expense' : 'income'}>
                      <bdi>
                        {isExpense ? '-' : '+'}
                        {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                      </bdi>
                    </span>
                  }
                  onOpen={() => openEditTxModal(tx)}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Savings: the same shape, counting up instead of down. */}
      <Card>
        <CardHead>
          <CardTitle icon={<Target size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">{t('finances.savingsTargets')}</CardTitle>
          <Button variant="ghost" onClick={() => setIsSavingsModalOpen(true)}>
            + {t('finances.addSavingsTarget')}
          </Button>
        </CardHead>
        {savingsTargets.length === 0 ? (
          <EmptyState title={t('finances.noSavings')} description={t('finances.noSavingsDesc')} />
        ) : (
          <List>
            {savingsTargets.map((target) => {
              const current = Number(target.currentAmount || 0);
              const targetAmt = Number(target.targetAmount);
              const percentage = targetAmt > 0 ? Math.min(100, Math.round((current / targetAmt) * 100)) : 0;

              return (
                <Row
                  key={target.id}
                  title={<DataText>{target.title}</DataText>}
                  meta={
                    <span>
                      <bdi>{formatMoneyDisplay({ amount: String(current), currency: selectedCurrency }, locale)}</bdi>
                      {' / '}
                      <bdi>{formatMoneyDisplay({ amount: target.targetAmount, currency: selectedCurrency }, locale)}</bdi>
                    </span>
                  }
                  side={<span className="ui-row-meta">{formatNumber(percentage, locale)}%</span>}
                  bar={<ProgressBar value={percentage} tone={percentage === 100 ? 'success' : 'accent'} />}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Ledger: the month's lines in the currency above. One row per line, the
          same row every other screen uses, so an amount and its actions never
          fight for the same line on a phone. */}
      <Card>
        <CardHead>
          <CardTitle icon={<ArrowLeftRight size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">{t('finances.transactions')}</CardTitle>
          <div className="ui-card-actions">
            <Button variant="ghost" onClick={handleExportCsv}>
              CSV {t('finances.export')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setIsImportModalOpen(true);
                setCsvContent('');
                setImportSummary(null);
              }}
            >
              CSV {t('finances.import')}
            </Button>
          </div>
        </CardHead>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : transactions.length === 0 ? (
          <EmptyState
            title={t('finances.noTransactions')}
            description={t('finances.noTransactionsDesc')}
            action={<Button onClick={openCreateTxModal}>+ {t('finances.addTransaction')}</Button>}
          />
        ) : (
          <List>
            {transactions.map((tx) => {
              const isExpense = tx.type === 'EXPENSE';
              return (
                <Row
                  key={tx.id}
                  title={<DataText>{categoryMap.get(tx.categoryId) || tx.description || '—'}</DataText>}
                  meta={
                    <>
                      <span>{formatDate(tx.date, locale)}</span>
                      <Chip tone={isExpense ? 'late' : 'done'}>
                        {isExpense ? t('finances.expense') : t('finances.income')}
                      </Chip>
                      {tx.description && categoryMap.get(tx.categoryId) ? <span>{tx.description}</span> : null}
                    </>
                  }
                  side={
                    <span className="ui-amount" data-tone={isExpense ? 'expense' : 'income'}>
                      <bdi>
                        {isExpense ? '-' : '+'}
                        {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                      </bdi>
                    </span>
                  }
                  onOpen={() => openEditTxModal(tx)}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Savings: the same shape, counting up instead of down. */}
      <Card>
        <CardHead>
          <CardTitle icon={<Target size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">{t('finances.savingsTargets')}</CardTitle>
          <Button variant="ghost" onClick={() => setIsSavingsModalOpen(true)}>
            + {t('finances.addSavingsTarget')}
          </Button>
        </CardHead>
        {savingsTargets.length === 0 ? (
          <EmptyState title={t('finances.noSavings')} description={t('finances.noSavingsDesc')} />
        ) : (
          <List>
            {savingsTargets.map((target) => {
              const current = Number(target.currentAmount || 0);
              const targetAmt = Number(target.targetAmount);
              const percentage = targetAmt > 0 ? Math.min(100, Math.round((current / targetAmt) * 100)) : 0;

              return (
                <Row
                  key={target.id}
                  title={<DataText>{target.title}</DataText>}
                  meta={
                    <span>
                      <bdi>{formatMoneyDisplay({ amount: String(current), currency: selectedCurrency }, locale)}</bdi>
                      {' / '}
                      <bdi>{formatMoneyDisplay({ amount: target.targetAmount, currency: selectedCurrency }, locale)}</bdi>
                    </span>
                  }
                  side={<span className="ui-row-meta">{formatNumber(percentage, locale)}%</span>}
                  bar={<ProgressBar value={percentage} tone={percentage === 100 ? 'success' : 'accent'} />}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Ledger: the month's lines in the currency above. One row per line, the
          same row every other screen uses, so an amount and its actions never
          fight for the same line on a phone. */}
      <Card>
        <CardHead>
          <CardTitle icon={<ArrowLeftRight size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">{t('finances.transactions')}</CardTitle>
          <div className="ui-card-actions">
            <Button variant="ghost" onClick={handleExportCsv}>
              CSV {t('finances.export')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setIsImportModalOpen(true);
                setCsvContent('');
                setImportSummary(null);
              }}
            >
              CSV {t('finances.import')}
            </Button>
          </div>
        </CardHead>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : transactions.length === 0 ? (
          <EmptyState
            title={t('finances.noTransactions')}
            description={t('finances.noTransactionsDesc')}
            action={<Button onClick={openCreateTxModal}>+ {t('finances.addTransaction')}</Button>}
          />
        ) : (
          <List>
            {transactions.map((tx) => {
              const isExpense = tx.type === 'EXPENSE';
              return (
                <Row
                  key={tx.id}
                  title={<DataText>{categoryMap.get(tx.categoryId) || tx.description || '—'}</DataText>}
                  meta={
                    <>
                      <span>{formatDate(tx.date, locale)}</span>
                      <Chip tone={isExpense ? 'late' : 'done'}>
                        {isExpense ? t('finances.expense') : t('finances.income')}
                      </Chip>
                      {tx.description && categoryMap.get(tx.categoryId) ? <span>{tx.description}</span> : null}
                    </>
                  }
                  side={
                    <span className="ui-amount" data-tone={isExpense ? 'expense' : 'income'}>
                      <bdi>
                        {isExpense ? '-' : '+'}
                        {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                      </bdi>
                    </span>
                  }
                  onOpen={() => openEditTxModal(tx)}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Savings: the same shape, counting up instead of down. */}
      <Card>
        <CardHead>
          <CardTitle icon={<Target size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">{t('finances.savingsTargets')}</CardTitle>
          <Button variant="ghost" onClick={() => setIsSavingsModalOpen(true)}>
            + {t('finances.addSavingsTarget')}
          </Button>
        </CardHead>
        {savingsTargets.length === 0 ? (
          <EmptyState title={t('finances.noSavings')} description={t('finances.noSavingsDesc')} />
        ) : (
          <List>
            {savingsTargets.map((target) => {
              const current = Number(target.currentAmount || 0);
              const targetAmt = Number(target.targetAmount);
              const percentage = targetAmt > 0 ? Math.min(100, Math.round((current / targetAmt) * 100)) : 0;

              return (
                <Row
                  key={target.id}
                  title={<DataText>{target.title}</DataText>}
                  meta={
                    <span>
                      <bdi>{formatMoneyDisplay({ amount: String(current), currency: selectedCurrency }, locale)}</bdi>
                      {' / '}
                      <bdi>{formatMoneyDisplay({ amount: target.targetAmount, currency: selectedCurrency }, locale)}</bdi>
                    </span>
                  }
                  side={<span className="ui-row-meta">{formatNumber(percentage, locale)}%</span>}
                  bar={<ProgressBar value={percentage} tone={percentage === 100 ? 'success' : 'accent'} />}
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Ledger: the month's lines in the currency above. One row per line, the
          same row every other screen uses, so an amount and its actions never
          fight for the same line on a phone. */}
      <Card>
        <CardHead>
          <CardTitle icon={<ArrowLeftRight size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">{t('finances.transactions')}</CardTitle>
          <div className="ui-card-actions">
            <Button variant="ghost" onClick={handleExportCsv}>
              CSV {t('finances.export')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setIsImportModalOpen(true);
                setCsvContent('');
                setImportSummary(null);
              }}
            >
              CSV {t('finances.import')}
            </Button>
          </div>
        </CardHead>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : transactions.length === 0 ? (
          <EmptyState
            title={t('finances.noTransactions')}
            description={t('finances.noTransactionsDesc')}
            action={<Button onClick={openCreateTxModal}>+ {t('finances.addTransaction')}</Button>}
          />
        ) : (
          <List>
            {transactions.map((tx) => {
              const isExpense = tx.type === 'EXPENSE';
              return (
                <Row
                  key={tx.id}
                  title={<DataText>{categoryMap.get(tx.categoryId) || tx.description || '—'}</DataText>}
                  meta={
                    <>
                      <span>{formatDate(tx.date, locale)}</span>
                      <Chip tone={isExpense ? 'late' : 'done'}>
                        {isExpense ? t('finances.expense') : t('finances.income')}
                      </Chip>
                      {tx.description && categoryMap.get(tx.categoryId) ? <span>{tx.description}</span> : null}
                    </>
                  }
                  side={
                    <span className="ui-amount" data-tone={isExpense ? 'expense' : 'income'}>
                      <bdi>
                        {isExpense ? '-' : '+'}
                        {formatMoneyDisplay({ amount: tx.amount, currency: selectedCurrency }, locale)}
                      </bdi>
                    </span>
                  }
                  actions={
                    <>
                      <RowAction onClick={() => openEditTxModal(tx)}>{t('common.edit')}</RowAction>
                      <RowAction
                        danger
                        onClick={() => {
                          setActiveTx(tx);
                          setIsDeleteTxModalOpen(true);
                        }}
                      >
                        {t('common.delete')}
                      </RowAction>
                    </>
                  }
                />
              );
            })}
          </List>
        )}
      </Card>

      {/* Transaction create / edit */}
      <Sheet
        open={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        title={activeTx ? t('finances.editTransaction') : t('finances.addTransaction')}
      >
        <form onSubmit={handleSaveTransaction} className="ui-form">
          <div className="ui-form-grid">
            <Field label={t('finances.type')} htmlFor="tx-type-select">
              <SelectInput
                id="tx-type-select"
                value={txType}
                onChange={(event) => setTxType(event.target.value as TransactionType)}
                options={[
                  { value: 'EXPENSE', label: t('finances.expense') },
                  { value: 'INCOME', label: t('finances.income') },
                ]}
              />
            </Field>

            <Field label={`${t('finances.amount')} (${selectedCurrency})`} htmlFor="tx-amount-input">
              <TextInput
                id="tx-amount-input"
                type="number"
                step="0.01"
                value={txAmount}
                onChange={(event) => setTxAmount(event.target.value)}
                required
                autoFocus
              />
            </Field>
          </div>

          <div className="ui-form-grid">
            <Field label={t('finances.category')} htmlFor="tx-category-select">
              <SelectInput
                id="tx-category-select"
                value={effectiveTxCategoryId}
                onChange={(event) => setTxCategoryId(event.target.value)}
                options={txCategoryOptions.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Field>

            <Field label={t('finances.date')} htmlFor="tx-date-input">
              <TextInput
                id="tx-date-input"
                type="date"
                value={txDate}
                onChange={(event) => setTxDate(event.target.value)}
                required
              />
            </Field>
          </div>

          <RowAction
            onClick={() => {
              setNewCategoryName('');
              setIsCategoryModalOpen(true);
            }}
          >
            + {t('finances.addCategory')}
          </RowAction>

          <Field label={t('finances.description')} htmlFor="tx-desc-input">
            <TextInput
              id="tx-desc-input"
              value={txDescription}
              onChange={(event) => setTxDescription(event.target.value)}
            />
          </Field>

          <div className="ui-sheet-actions ui-sheet-actions--split">
            {activeTx ? (
              <Button
                variant="ghost"
                className="ui-button--danger"
                onClick={() => {
                  setIsTxModalOpen(false);
                  setIsDeleteTxModalOpen(true);
                }}
              >
                {t('common.delete')}
              </Button>
            ) : (
              <span />
            )}
            <span className="ui-sheet-actions-end">
              <Button variant="ghost" onClick={() => setIsTxModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {t('common.save')}
              </Button>
            </span>
          </div>
        </form>
      </Sheet>

      {/* Inline category creation (FR-FIN-004) */}
      <Sheet
        open={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title={`${t('finances.addCategory')} (${t(txType === 'EXPENSE' ? 'finances.expense' : 'finances.income')})`}
      >
        <form onSubmit={handleCreateCategory} className="ui-form">
          <Field label={t('finances.categoryName')} htmlFor="new-category-name">
            <TextInput
              id="new-category-name"
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.target.value)}
              required
              autoFocus
            />
          </Field>
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsCategoryModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Set budget */}
      <Sheet
        open={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        title={`${t('finances.setBudget')} (${selectedCurrency} — ${currentMonth})`}
      >
        <form onSubmit={handleSetBudget} className="ui-form">
          <Field label={t('finances.category')} htmlFor="budget-category-select">
            <SelectInput
              id="budget-category-select"
              value={budgetCategoryId}
              onChange={(event) => setBudgetCategoryId(event.target.value)}
              options={categories
                .filter((c) => c.type === 'EXPENSE')
                .map((c) => ({ value: c.id, label: c.name }))}
            />
          </Field>
          <Field label={`${t('finances.budgetAmount')} (${selectedCurrency})`} htmlFor="budget-amount-input">
            <TextInput
              id="budget-amount-input"
              type="number"
              step="0.01"
              value={budgetAmount}
              onChange={(event) => setBudgetAmount(event.target.value)}
              required
            />
          </Field>
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsBudgetModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Add savings target */}
      <Sheet
        open={isSavingsModalOpen}
        onClose={() => setIsSavingsModalOpen(false)}
        title={`${t('finances.addSavingsTarget')} (${selectedCurrency})`}
      >
        <form onSubmit={handleSaveSavings} className="ui-form">
          <Field label={t('finances.title')} htmlFor="savings-title-input">
            <TextInput
              id="savings-title-input"
              value={savingsTitle}
              onChange={(event) => setSavingsTitle(event.target.value)}
              placeholder="e.g. Emergency Fund, Down Payment"
              required
              autoFocus
            />
          </Field>
          <div className="ui-form-grid">
            <Field label={`${t('finances.targetAmount')} (${selectedCurrency})`} htmlFor="savings-target-amt">
              <TextInput
                id="savings-target-amt"
                type="number"
                step="0.01"
                value={savingsTargetAmount}
                onChange={(event) => setSavingsTargetAmount(event.target.value)}
                required
              />
            </Field>
            <Field label={`${t('finances.currentAmount')} (${selectedCurrency})`} htmlFor="savings-current-amt">
              <TextInput
                id="savings-current-amt"
                type="number"
                step="0.01"
                value={savingsCurrentAmount}
                onChange={(event) => setSavingsCurrentAmount(event.target.value)}
              />
            </Field>
          </div>
          <Field label={t('finances.targetDate')} htmlFor="savings-target-date">
            <TextInput
              id="savings-target-date"
              type="date"
              value={savingsTargetDate}
              onChange={(event) => setSavingsTargetDate(event.target.value)}
            />
          </Field>
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsSavingsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* CSV import */}
      <Sheet
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title={`CSV ${t('finances.import')} (${selectedCurrency})`}
      >
        <form onSubmit={handleImportCsv} className="ui-form">
          <p className="ui-disclaimer">
            {t('finances.importHint')} <code>date,amount,currency,type,category,description</code>
          </p>
          <Field label={t('finances.importCsv')} htmlFor="csv-content-input">
            <TextArea
              id="csv-content-input"
              rows={6}
              placeholder={'date,amount,currency,type,category,description\n2026-10-28,150.00,USD,EXPENSE,Groceries,Weekly grocery run'}
              value={csvContent}
              onChange={(event) => setCsvContent(event.target.value)}
              required
            />
          </Field>
          {importSummary ? (
            <p className="ui-note" data-tone={importSummary.startsWith('Error') ? 'danger' : 'success'}>
              {importSummary}
            </p>
          ) : null}
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsImportModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {t('finances.import')}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Delete a transaction */}
      <Sheet
        open={isDeleteTxModalOpen}
        onClose={() => setIsDeleteTxModalOpen(false)}
        title={t('finances.deleteTransaction')}
      >
        <p className="ui-note">{t('finances.deleteConfirmDesc')}</p>
        <div className="ui-sheet-actions">
          <Button variant="ghost" onClick={() => setIsDeleteTxModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <RowAction danger onClick={handleDeleteTransaction}>
            {t('common.delete')}
          </RowAction>
        </div>
      </Sheet>
    </Page>
  );
}
