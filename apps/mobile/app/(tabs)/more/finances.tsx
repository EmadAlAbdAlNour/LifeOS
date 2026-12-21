// Life OS Mobile — Money
// Standards: FR-FIN-001..012, Strict Currency Isolation, Exact Decimal Precision

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, RefreshControl, Alert } from 'react-native';
import {
  formatMoneyDisplay,
  type FinanceCategoryDto,
  type SupportedCurrency,
  type TransactionDto,
  type BudgetDto,
  type SavingsTargetDto,
  type MonthlyCashFlowSummaryDto,
  type TransactionType,
} from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import {  formatDate, formatNumber, formatPercent, localTodayString } from '../../../src/lib/receipt-format';
import { useAuth } from '../../../src/context/auth-context';
import {
  Screen,
  PageHead,
  Card,
  CardHead,
  Row,
  Button,
  Pill,
  FilterRow,
  Progress,
  Sheet,
  Field,
  TextField,
  EmptyState,
  Loading,
  Figure,
} from '../../../src/components/design';
import { ArrowLeftRight, PiggyBank, Target, Wallet } from 'lucide-react-native';
import {
  categoriesForType,
  categoryNameFor,
  localizedCategoryName,
  categoryNameMap,
  nextSelectedCategoryId,
} from '../../../src/lib/finances';
import {
  formatAmount,
  transactionDraftFrom,
  transactionUpdateFrom,
  type TransactionDraft,
} from '../../../src/lib/edit-forms';
import { useCacheStamp } from '../../../src/lib/use-cache-stamp';
import { pendingWrites } from '../../../src/services/offline';
import { FailedWrites } from '../../../src/components/ui/FailedWrites';
import { CachedAt } from '../../../src/components/ui/CachedAt';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { useLocalSearchParams, useRouter } from 'expo-router';


/** Parse stored decimal money to integer cents without floating-point arithmetic. */
function decimalToCents(value: string): bigint {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return 0n;
  const cents = BigInt(match[2]) * 100n + BigInt((match[3] ?? '').padEnd(2, '0'));
  return match[1] === '-' ? -cents : cents;
}

function centsToDecimal(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

/** Normalize user-entered money to NUMERIC(14,2) text. */
function normalizeMoney(value: string, allowZero = false): string | null {
  const raw = value.trim();
  if (!/^\d+(?:\.\d*)?$/.test(raw)) return null;
  const normalized = formatAmount(raw);
  const [whole] = normalized.split('.');
  const cents = decimalToCents(normalized);
  if ((!allowZero && cents <= 0n) || (allowZero && cents < 0n) || BigInt(whole) > 999999999999n) return null;
  return normalized;
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export default function FinancesScreen() {
  const router = useRouter();
  const { quickAdd } = useLocalSearchParams<{ quickAdd?: string }>();
  const quickAddHandled = useRef(false);
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, textAlign, rowDirection, locale } = useTranslation();

  // The wallet opens on the currency he chose in Settings, not on a local
  // default: showing his money in dollars because this screen never asked the
  // preference is a correctness bug, not a layout one.
  const { user } = useAuth();
  const [activeCurrency, setActiveCurrency] = useState<SupportedCurrency>(
    (user?.preferences?.defaultCurrency as SupportedCurrency) || 'EGP'
  );
  const appliedCurrencyPref = useRef<string | null>(null);
  useEffect(() => {
    const pref = user?.preferences?.defaultCurrency as SupportedCurrency | undefined;
    if (pref && appliedCurrencyPref.current !== pref) {
      appliedCurrencyPref.current = pref;
      setActiveCurrency(pref);
    }
  }, [user?.preferences?.defaultCurrency]);

  const [cashFlow, setCashFlow] = useState<MonthlyCashFlowSummaryDto | null>(null);
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [monthlyTransactions, setMonthlyTransactions] = useState<TransactionDto[]>([]);
  const cachedAt = useCacheStamp('finances.transactions.list', transactions);
  // How many writes are still waiting to reach the server. The figures on this
  // screen count only what the server confirmed, and this says so beside them.
  const [waitingToSend, setWaitingToSend] = useState(0);
  useEffect(() => {
    let alive = true;
    void pendingWrites().then((queue) => {
      if (alive) setWaitingToSend(queue.filter((write) => write.path.startsWith('finances')).length);
    });
    return () => {
      alive = false;
    };
  }, [transactions]);
  const [categories, setCategories] = useState<FinanceCategoryDto[]>([]);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);
  const [savingsTargets, setSavingsTargets] = useState<SavingsTargetDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // One failed section is enough to stop the screen claiming there is nothing.
  const [loadFailed, setLoadFailed] = useState(false);

  // Monthly budget editor (upsert by category + currency + month).
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetDto | null>(null);
  const [budgetCategoryId, setBudgetCategoryId] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  // Savings target create/edit lifecycle.
  const [targetOpen, setTargetOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<SavingsTargetDto | null>(null);
  const [targetTitle, setTargetTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetCurrentAmount, setTargetCurrentAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [targetError, setTargetError] = useState('');
  const [isSavingTarget, setIsSavingTarget] = useState(false);

  // New transaction
  const [createOpen, setCreateOpen] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [formError, setFormError] = useState('');

  // The record's one editor, and the only place a transaction is deleted
  const [editingTransaction, setEditingTransaction] = useState<TransactionDto | null>(null);
  const [editDraft, setEditDraft] = useState<TransactionDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // A category can be made from inside the record that needs it (FR-FIN-004)
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryFormError, setCategoryFormError] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // A finance period follows the user's local calendar, not the UTC date at midnight.
  const currentMonthStr = localTodayString().slice(0, 7); // YYYY-MM
  const [monthYear, monthNumber] = currentMonthStr.split('-').map(Number);
  const monthStartDate = `${currentMonthStr}-01`;
  const monthEndDate = `${currentMonthStr}-${String(new Date(Date.UTC(monthYear, monthNumber, 0)).getUTCDate()).padStart(2, '0')}`;

  // Pull every transaction in the current month for accurate budget usage. The
  // main ledger remains separately paged and keeps its normal recent-history view.
  const loadMonthlyTransactions = useCallback(async () => {
    const all: TransactionDto[] = [];
    let page = 1;
    while (true) {
      const batch = await apiClient.finances.transactions.list({
        currency: activeCurrency,
        startDate: monthStartDate,
        endDate: monthEndDate,
        page,
        limit: 100,
      });
      all.push(...batch);
      if (batch.length < 100) break;
      page += 1;
    }
    return all;
  }, [activeCurrency, monthStartDate, monthEndDate]);

  const loadFinancialData = useCallback(async () => {
    let failed = false;
    const guard = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
      promise.catch(() => {
        failed = true;
        return fallback;
      });

    try {
      const [cfRes, txRes, monthTxRes, bRes, stRes, catRes] = await Promise.all([
        guard(apiClient.finances.cashFlow.getMonthlySummary(currentMonthStr, activeCurrency), null),
        guard(apiClient.finances.transactions.list({ currency: activeCurrency }), []),
        guard(loadMonthlyTransactions(), []),
        guard(apiClient.finances.budgets.list(currentMonthStr, activeCurrency), []),
        guard(apiClient.finances.savingsTargets.list(activeCurrency), []),
        guard(apiClient.finances.categories.list(), []),
      ]);

      setCashFlow(cfRes);
      setTransactions(txRes);
      setMonthlyTransactions(monthTxRes);
      setBudgets(bRes);
      setSavingsTargets(stRes);
      setCategories(catRes);
      setLoadFailed(failed);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeCurrency, currentMonthStr, loadMonthlyTransactions]);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadFinancialData();
  };

  // A category belongs to one transaction type, so keep the selection valid
  // when the user flips between expense and income.
  useEffect(() => {
    setTxCategoryId((current) => nextSelectedCategoryId(categories, txType, current));
  }, [categories, txType]);

  const openCreate = () => {
    setTxType('EXPENSE');
    setTxAmount('');
    setTxDescription('');
    setFormError('');
    setIsAddingCategory(false);
    setNewCategoryName('');
    setCategoryFormError('');
    setTxCategoryId(categoriesForType(categories, 'EXPENSE')[0]?.id ?? '');
    setCreateOpen(true);
  };

  useEffect(() => {
    if (quickAdd !== 'expense' || quickAddHandled.current) return;
    quickAddHandled.current = true;
    setTxType('EXPENSE');
    setTxAmount('');
    setTxDescription('');
    setFormError('');
    setIsAddingCategory(false);
    setNewCategoryName('');
    setCategoryFormError('');
    setTxCategoryId(categoriesForType(categories, 'EXPENSE')[0]?.id ?? '');
    setCreateOpen(true);
    router.setParams({ quickAdd: undefined });
  }, [quickAdd, router, categories]);

  const openBudget = (budget?: BudgetDto) => {
    setEditingBudget(budget ?? null);
    setBudgetCategoryId(budget?.categoryId ?? categoriesForType(categories, 'EXPENSE')[0]?.id ?? '');
    setBudgetAmount(budget?.amount ?? '');
    setBudgetError('');
    setBudgetOpen(true);
  };

  const handleSaveBudget = async () => {
    const amount = normalizeMoney(budgetAmount);
    if (!budgetCategoryId) {
      setBudgetError(t('finances.selectCategory'));
      return;
    }
    if (!amount) {
      setBudgetError(t('finances.invalidAmount'));
      return;
    }
    setBudgetError('');
    setIsSavingBudget(true);
    try {
      await apiClient.finances.budgets.set({
        categoryId: budgetCategoryId,
        currency: activeCurrency,
        month: currentMonthStr,
        amount,
        warningThreshold: 80,
        criticalThreshold: 100,
      });
      setBudgetOpen(false);
      setEditingBudget(null);
      await loadFinancialData();
    } catch (err: unknown) {
      setBudgetError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingBudget(false);
    }
  };

  const deleteBudget = async () => {
    if (!editingBudget) return;
    try {
      await apiClient.finances.budgets.delete(editingBudget.id);
      setBudgetOpen(false);
      setEditingBudget(null);
      await loadFinancialData();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteBudget = () => {
    if (!editingBudget) return;
    Alert.alert(t('finances.deleteBudget'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteBudget() },
    ]);
  };

  const openSavingsTarget = (target?: SavingsTargetDto) => {
    setEditingTarget(target ?? null);
    setTargetTitle(target?.title ?? '');
    setTargetAmount(target?.targetAmount ?? '');
    setTargetCurrentAmount(target?.currentAmount ?? '0');
    setTargetDate(target?.targetDate ?? '');
    setTargetError('');
    setTargetOpen(true);
  };

  const handleSaveSavingsTarget = async () => {
    const title = targetTitle.trim();
    const amount = normalizeMoney(targetAmount);
    const current = normalizeMoney(targetCurrentAmount, true);
    const date = targetDate.trim();
    if (!title) {
      setTargetError(t('common.required'));
      return;
    }
    if (!amount || !current) {
      setTargetError(t('finances.invalidAmount'));
      return;
    }
    if (date && !isValidIsoDate(date)) {
      setTargetError(t('finances.invalidDate'));
      return;
    }
    setTargetError('');
    setIsSavingTarget(true);
    try {
      if (editingTarget) {
        await apiClient.finances.savingsTargets.update(editingTarget.id, {
          title,
          targetAmount: amount,
          currentAmount: current,
          targetDate: date || null,
        });
      } else {
        await apiClient.finances.savingsTargets.create({
          title,
          currency: activeCurrency,
          targetAmount: amount,
          currentAmount: current,
          targetDate: date || undefined,
        });
      }
      setTargetOpen(false);
      setEditingTarget(null);
      await loadFinancialData();
    } catch (err: unknown) {
      setTargetError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingTarget(false);
    }
  };

  const deleteSavingsTarget = async () => {
    if (!editingTarget) return;
    try {
      await apiClient.finances.savingsTargets.delete(editingTarget.id);
      setTargetOpen(false);
      setEditingTarget(null);
      await loadFinancialData();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteSavingsTarget = () => {
    if (!editingTarget) return;
    Alert.alert(t('finances.deleteSavingsTarget'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteSavingsTarget() },
    ]);
  };

  const handleCreateCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) {
      setCategoryFormError(t('common.required'));
      return;
    }
    setCategoryFormError('');
    setIsCreatingCategory(true);
    try {
      const created = await apiClient.finances.categories.create({ name, type: txType });
      setCategories((prev) => [...prev, created]);
      setTxCategoryId(created.id);
      setNewCategoryName('');
      setIsAddingCategory(false);
    } catch (err: unknown) {
      setCategoryFormError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleCreateTransaction = async () => {
    if (!txAmount.trim()) {
      setFormError(t('common.required'));
      return;
    }
    const parsedAmount = parseFloat(txAmount.trim());
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError(t('finances.invalidAmount'));
      return;
    }
    if (!txCategoryId) {
      setFormError(t('finances.selectCategory'));
      return;
    }
    setFormError('');

    try {
      await apiClient.finances.transactions.create({
        amount: parsedAmount.toFixed(2),
        currency: activeCurrency,
        type: txType,
        categoryId: txCategoryId,
        description: txDescription.trim() || undefined,
        date: localTodayString(),
      });
      setTxAmount('');
      setTxDescription('');
      setTxCategoryId('');
      setCreateOpen(false);
      loadFinancialData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const openTransaction = (transaction: TransactionDto) => {
    setEditingTransaction(transaction);
    setEditDraft(transactionDraftFrom(transaction));
    setEditError('');
  };

  const closeTransaction = () => {
    setEditingTransaction(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveEdit = async () => {
    if (!editingTransaction || !editDraft) return;
    const parsed = Number(editDraft.amount.trim());
    if (!editDraft.amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setEditError(t('finances.invalidAmount'));
      return;
    }
    if (!editDraft.categoryId) {
      setEditError(t('finances.selectCategory'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.finances.transactions.update(
        editingTransaction.id,
        transactionUpdateFrom(editDraft)
      );
      closeTransaction();
      loadFinancialData();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const deleteTransaction = async (transaction: TransactionDto) => {
    try {
      await apiClient.finances.transactions.delete(transaction.id);
      setTransactions((prev) => prev.filter((item) => item.id !== transaction.id));
      closeTransaction();
      loadFinancialData();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteTransaction = (transaction: TransactionDto) => {
    Alert.alert(t('finances.deleteTransaction'), t('common.deleteWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => void deleteTransaction(transaction),
      },
    ]);
  };

  const categoryNames = categoryNameMap(categories, locale);

  const formatMoney = (amount: string | number) =>
    formatMoneyDisplay({ amount: String(amount), currency: activeCurrency }, locale);

  // Budget usage is restricted to this month and accumulated in integer cents.
  const spentIn = (categoryId: string): string => {
    let cents = 0n;
    for (const tx of monthlyTransactions) {
      if (tx.categoryId !== categoryId || tx.type !== 'EXPENSE' || !tx.date.startsWith(currentMonthStr)) continue;
      cents += decimalToCents(tx.amount);
    }
    return centsToDecimal(cents);
  };

  const categoriesOf = (type: TransactionType) => categoriesForType(categories, type);

  const categoryPicker = (
    type: TransactionType,
    selectedId: string,
    onSelect: (id: string) => void
  ) => {
    const options = categoriesOf(type);
    if (options.length === 0) {
      return (
        <Text style={{ color: home.textMuted, fontSize: 12, textAlign }}>
          {t('finances.noCategoriesForType')}
        </Text>
      );
    }
    return (
      <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
        {options.map((category) => (
          <Pill
            key={category.id}
            label={localizedCategoryName(category.name, locale)}
            active={category.id === selectedId}
            onPress={() => onSelect(category.id)}
          />
        ))}
      </View>
    );
  };

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <PageHead
          title={t('finances.title')}
          icon={<Wallet size={20} />}
          tone="teal"
          action={<Button tone="teal" label={t('finances.newTransaction')} onPress={openCreate} />}
        />
        <CachedAt cachedAt={cachedAt} style={{ color: home.textMuted, textAlign }} />
        {/* Money is the one place a silent queue is unacceptable: a refused
            transaction stays here until he retries it or discards it. */}
        <FailedWrites namespace="finances" />
        {loadFailed ? (
          <Text style={{ color: home.textMuted, fontSize: 11.5, textAlign }}>{t('common.loadFailedBody')}</Text>
        ) : null}
        {waitingToSend > 0 ? (
          <Text style={{ color: home.textMuted, fontSize: 11.5, textAlign }}>
            {t('offline.waitingToSend', { count: waitingToSend })}
          </Text>
        ) : null}

        {/* Strict currency isolation (FR-FIN-003, FR-FIN-011): one wallet at a
            time, and the month's numbers always belong to the one in hand. */}
        <FilterRow>
          {(['EGP', 'USD', 'SYP'] as const).map((currency) => (
            <Pill
              key={currency}
              label={
                currency === 'EGP'
                  ? t('currency.egp')
                  : currency === 'USD'
                    ? t('currency.usd')
                    : t('currency.syp')
              }
              active={activeCurrency === currency}
              onPress={() => setActiveCurrency(currency)}
            />
          ))}
        </FilterRow>

        {activeCurrency === 'SYP' ? (
          <Text style={{ color: home.textMuted, fontSize: 11.5, textAlign }}>
            {t('currency.newSypOnly')}
          </Text>
        ) : null}

        {isLoading ? (
          <Loading />
        ) : loadFailed && transactions.length === 0 && budgets.length === 0 ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void loadFinancialData()} />
            </View>
          </Card>
        ) : (
          <>
            {/* The month's one number: what came in, what went out, what is left. */}
            <Card label={t('finances.netCashFlow')}>
              <CardHead
                  title={t('finances.netCashFlow')}
                  icon={<Wallet size={17} />}
                  tone="teal"
                />
              <Text
                style={{
                  color: home.textPrimary,
                  fontSize: 26,
                  fontWeight: '700',
                  letterSpacing: -0.5,
                  textAlign,
                }}
              >
                {formatMoney(cashFlow?.netCashFlow || '0.00')}
              </Text>
              {/* Two columns with a rule between them: the divider is a real
                  line with space on both sides, so nothing reads as a stray
                  mark hanging off the end of a label. */}
              <View style={{ flexDirection: rowDirection, marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  <Figure
                    label={t('finances.totalIncome')}
                    value={`+${formatMoney(cashFlow?.totalIncome || '0.00')}`}
                  />
                </View>
                <View style={{ width: 1, backgroundColor: home.divider, marginHorizontal: 14 }} />
                <View style={{ flex: 1 }}>
                  <Figure
                    label={t('finances.totalExpenses')}
                    value={`-${formatMoney(cashFlow?.totalExpenses || '0.00')}`}
                  />
                </View>
              </View>
            </Card>

            {/* Monthly budgets are editable and scoped to the selected currency and month. */}
            <Card>
              <View style={{ flexDirection: rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <CardHead title={t('finances.budgets')} icon={<PiggyBank size={17} />} tone="teal" />
                </View>
                <Button tone="teal" variant="secondary" label={t('finances.setBudget')} onPress={() => openBudget()} />
              </View>
              {budgets.length === 0 ? (
                <EmptyState title={t('finances.noBudgets')} description={t('finances.noBudgetsDesc')} />
              ) : (
                budgets.map((budget, index) => {
                  const spent = spentIn(budget.categoryId);
                  const spentCents = decimalToCents(spent);
                  const limitCents = decimalToCents(budget.amount);
                  const rawPct = limitCents > 0n ? (spentCents * 100n) / limitCents : 0n;
                  const pct = Number(rawPct > 100n ? 100n : rawPct);
                  const over = pct >= (budget.criticalThreshold || 100);
                  const near = !over && pct >= (budget.warningThreshold || 80);
                  const remaining = centsToDecimal(limitCents - spentCents);
                  return (
                    <Row
                      key={budget.id}
                      first={index === 0}
                      title={categoryNameFor(categoryNames, budget.categoryId, t('finances.category'))}
                      meta={`${formatMoney(spent)} ${t('finances.budgetSpent')} · ${formatMoney(remaining)} ${t('finances.budgetRemaining')}`}
                      progress={pct}
                      chip={over || near ? <Pill label={over ? t('finances.budgetAlert100') : t('finances.budgetAlert80')} /> : undefined}
                      onOpen={() => openBudget(budget)}
                    />
                  );
                })
              )}
            </Card>

            {/* Savings targets support create, update and delete in this currency only. */}
            <Card>
              <View style={{ flexDirection: rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <CardHead title={t('finances.savingsTargets')} icon={<Target size={17} />} tone="purple" />
                </View>
                <Button tone="purple" variant="secondary" label={t('finances.addSavingsTarget')} onPress={() => openSavingsTarget()} />
              </View>
              {savingsTargets.length === 0 ? (
                <Text style={{ color: home.textMuted, fontSize: 12, paddingVertical: 6, textAlign }}>
                  {t('finances.noSavingsTargets')}
                </Text>
              ) : (
                savingsTargets.map((target, index) => {
                  const currentCents = decimalToCents(target.currentAmount);
                  const targetCents = decimalToCents(target.targetAmount);
                  const pct = targetCents > 0n ? Math.min(100, Number((currentCents * 100n) / targetCents)) : 0;
                  const dateLabel = target.targetDate ? formatDate(target.targetDate, locale) : null;
                  return (
                    <Row
                      key={target.id}
                      first={index === 0}
                      title={target.title}
                      meta={[
                        `${formatMoney(target.currentAmount)} / ${formatMoney(target.targetAmount)} · ${formatPercent(pct, locale)}`,
                        dateLabel,
                      ].filter(Boolean).join(' · ')}
                      progress={pct}
                      progressTone="purple"
                      onOpen={() => openSavingsTarget(target)}
                    />
                  );
                })
              )}
            </Card>

            {/* The ledger (FR-FIN-001) */}
            <Card>
              <CardHead
                  title={t('finances.ledgerCount', { count: transactions.length })}
                  icon={<ArrowLeftRight size={17} />}
                  tone="accent"
                />
              {transactions.length === 0 ? (
                <>
                  <EmptyState
                    title={t('finances.noTransactions')}
                    description={t('finances.noTransactionsDesc')}
                  />
                  <View style={{ marginTop: 12 }}>
                    <Button tone="teal" label={t('finances.newTransaction')} onPress={openCreate} />
                  </View>
                </>
              ) : (
                transactions.map((tx, index) => {
                  const isIncome = tx.type === 'INCOME';
                  return (
                    <Row
                      key={tx.id}
                      first={index === 0}
                      title={tx.description || t('finances.noDescription')}
                      // The title says what it is: a description, or the plain
                      // fact that there is none. The category is meta either
                      // way, so a bare «أخرى» never stands in for a name.
                      meta={[
                        formatDate(tx.date, locale),
                        categoryNameFor(categoryNames, tx.categoryId, t('finances.category')),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      trailing={
                        <Text
                          style={{
                            color: isIncome ? home.success : home.textPrimary,
                            fontSize: 13.5,
                            fontWeight: '700',
                          }}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMoney(tx.amount)}
                        </Text>
                      }
                      onOpen={() => openTransaction(tx)}
                    />
                  );
                })
              )}
            </Card>
          </>
        )}
      </ScrollView>

      {/* new transaction */}
      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('finances.newTransaction')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setCreateOpen(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="teal" label={t('common.save')} onPress={() => void handleCreateTransaction()} />
            </View>
          </>
        }
      >
        <Field label={t('finances.transactionType')}>
          <View style={{ flexDirection: rowDirection, gap: 8 }}>
            {(['EXPENSE', 'INCOME'] as const).map((value) => (
              <Pill
                key={value}
                label={value === 'EXPENSE' ? t('finances.expense') : t('finances.income')}
                active={txType === value}
                onPress={() => setTxType(value)}
              />
            ))}
          </View>
        </Field>
        <Field label={`${t('finances.amount')} (${activeCurrency})`}>
          <TextField
            value={txAmount}
            onChangeText={setTxAmount}
            placeholder="0.00"
            keyboardType="decimal-pad"
            autoFocus
          />
        </Field>
        <Field label={t('finances.description')}>
          <TextField
            value={txDescription}
            onChangeText={setTxDescription}
            placeholder={t('finances.placeholderCategory')}
          />
        </Field>
        <Field label={t('finances.category')}>
          {categoryPicker(txType, txCategoryId, (id) => {
            setTxCategoryId(id);
            setFormError('');
          })}
        </Field>
        {isAddingCategory ? (
          <View style={{ gap: 8 }}>
            <TextField
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder={t('finances.categoryName')}
              autoFocus
            />
            <View style={{ flexDirection: rowDirection, gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label={t('common.save')}
                  variant="secondary"
                  disabled={isCreatingCategory}
                  onPress={() => void handleCreateCategory()}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={t('common.cancel')}
                  variant="ghost"
                  onPress={() => {
                    setIsAddingCategory(false);
                    setNewCategoryName('');
                    setCategoryFormError('');
                  }}
                />
              </View>
            </View>
            {categoryFormError ? (
              <Text style={{ color: home.danger, fontSize: 12 }}>{categoryFormError}</Text>
            ) : null}
          </View>
        ) : (
          <Button
            label={t('finances.addCategory')}
            variant="ghost"
            onPress={() => setIsAddingCategory(true)}
          />
        )}
        {formError ? <Text style={{ color: home.danger, fontSize: 12 }}>{formError}</Text> : null}
      </Sheet>

      {/* the record's editor */}
      <Sheet
        open={!!editingTransaction}
        onClose={closeTransaction}
        title={t('finances.editTransaction')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button
                label={t('finances.deleteTransaction')}
                variant="danger"
                onPress={() => editingTransaction && confirmDeleteTransaction(editingTransaction)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="teal" label={t('common.save')} disabled={isSavingEdit} onPress={() => void handleSaveEdit()} />
            </View>
          </>
        }
      >
        {editDraft ? (
          <>
            <Field label={t('finances.transactionType')}>
              <View style={{ flexDirection: rowDirection, gap: 8 }}>
                {(['EXPENSE', 'INCOME'] as const).map((value) => (
                  <Pill
                    key={value}
                    label={value === 'EXPENSE' ? t('finances.expense') : t('finances.income')}
                    active={editDraft.type === value}
                    onPress={() =>
                      setEditDraft({
                        ...editDraft,
                        type: value as TransactionType,
                        categoryId: nextSelectedCategoryId(categories, value as TransactionType, editDraft.categoryId),
                      })
                    }
                  />
                ))}
              </View>
            </Field>
            <Field label={`${t('finances.amount')} (${editDraft.currency})`}>
              <TextField
                value={editDraft.amount}
                onChangeText={(next) => setEditDraft({ ...editDraft, amount: next })}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
            </Field>
            <Field label={t('finances.description')}>
              <TextField
                value={editDraft.description}
                onChangeText={(next) => setEditDraft({ ...editDraft, description: next })}
              />
            </Field>
            <Field label={t('finances.date')}>
              <TextField
                value={editDraft.date}
                onChangeText={(next) => setEditDraft({ ...editDraft, date: next })}
                placeholder="YYYY-MM-DD"
              />
            </Field>
            <Field label={t('finances.category')}>
              {categoryPicker(editDraft.type, editDraft.categoryId, (id) => {
                setEditDraft({ ...editDraft, categoryId: id });
                setEditError('');
              })}
            </Field>
            {editError ? <Text style={{ color: home.danger, fontSize: 12 }}>{editError}</Text> : null}
          </>
        ) : null}
      </Sheet>

      {/* monthly budget editor */}
      <Sheet
        open={budgetOpen}
        onClose={() => { setBudgetOpen(false); setEditingBudget(null); }}
        title={editingBudget ? t('finances.editBudget') : t('finances.setBudget')}
        footer={
          <>
            {editingBudget ? (
              <View style={{ flex: 1 }}>
                <Button label={t('finances.deleteBudget')} variant="danger" onPress={confirmDeleteBudget} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => { setBudgetOpen(false); setEditingBudget(null); }} />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="teal" label={t('common.save')} disabled={isSavingBudget || !budgetCategoryId} onPress={() => void handleSaveBudget()} />
            </View>
          </>
        }
      >
        <Field label={t('finances.category')}>
          {editingBudget ? (
            <Text style={{ color: home.textPrimary, fontSize: 13, textAlign }}>
              {categoryNameFor(categoryNames, editingBudget.categoryId, t('finances.category'))}
            </Text>
          ) : (
            categoryPicker('EXPENSE', budgetCategoryId, setBudgetCategoryId)
          )}
        </Field>
        <Field label={`${t('finances.budgetAmount')} (${activeCurrency})`}>
          <TextField value={budgetAmount} onChangeText={setBudgetAmount} placeholder="0.00" keyboardType="decimal-pad" />
        </Field>
        <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>
          {t('finances.selectMonth')}: {currentMonthStr}
        </Text>
        {budgetError ? <Text style={{ color: home.danger, fontSize: 12 }}>{budgetError}</Text> : null}
      </Sheet>

      {/* savings target editor */}
      <Sheet
        open={targetOpen}
        onClose={() => { setTargetOpen(false); setEditingTarget(null); }}
        title={editingTarget ? t('finances.editSavingsTarget') : t('finances.newSavingsTarget')}
        footer={
          <>
            {editingTarget ? (
              <View style={{ flex: 1 }}>
                <Button label={t('finances.deleteSavingsTarget')} variant="danger" onPress={confirmDeleteSavingsTarget} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => { setTargetOpen(false); setEditingTarget(null); }} />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="purple" label={t('common.save')} disabled={isSavingTarget} onPress={() => void handleSaveSavingsTarget()} />
            </View>
          </>
        }
      >
        <Field label={t('finances.targetTitle')}>
          <TextField value={targetTitle} onChangeText={setTargetTitle} placeholder={t('finances.newSavingsTarget')} />
        </Field>
        <Field label={`${t('finances.targetAmount')} (${activeCurrency})`}>
          <TextField value={targetAmount} onChangeText={setTargetAmount} placeholder="0.00" keyboardType="decimal-pad" />
        </Field>
        <Field label={`${t('finances.currentAmount')} (${activeCurrency})`}>
          <TextField value={targetCurrentAmount} onChangeText={setTargetCurrentAmount} placeholder="0.00" keyboardType="decimal-pad" />
        </Field>
        <Field label={t('finances.targetDate')}>
          <TextField value={targetDate} onChangeText={setTargetDate} placeholder="YYYY-MM-DD" />
        </Field>
        {targetError ? <Text style={{ color: home.danger, fontSize: 12 }}>{targetError}</Text> : null}
      </Sheet>

    </Screen>
  );
}