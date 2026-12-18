// Life OS Mobile — Finances Screen
// Standards: FR-FIN-001..012, Strict Currency Isolation, Exact Decimal Precision

import React, { useState, useEffect, useCallback , useRef} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  formatCurrencyLabel,
  formatMoneyDisplay,
  type FinanceCategoryDto,
  type SupportedCurrency,
  type TransactionDto,
  type BudgetDto,
  type SavingsTargetDto,
  type MonthlyCashFlowSummaryDto,
  type TransactionType,
} from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { apiClient } from '../src/services/api';
import { FocusCard } from '../src/components/ui/FocusCard';
import { formatDate, formatNumber } from '../src/lib/receipt-format';
import { Badge } from '../src/components/ui/Badge';
import { useAuth } from '../src/context/auth-context';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { ProgressBar } from '../src/components/ui/ProgressBar';
import { EmptyState } from '../src/components/ui/EmptyState';
import { LoadError } from '../src/components/ui/LoadError';
import { Modal } from '../src/components/ui/Modal';
import { ActionSheet, RowMenuButton, type SheetAction } from '../src/components/ui/ActionSheet';
import { Icon } from '../src/components/ui/Icon';
import {
  categoriesForType,
  categoryNameFor,
  categoryNameMap,
  nextSelectedCategoryId,
} from '../src/lib/finances';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import {
  transactionDraftFrom,
  transactionUpdateFrom,
  type TransactionDraft,
} from '../src/lib/edit-forms';

export default function FinancesScreen() {
  const { colors, spacing, radii, isDark } = useTheme();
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
  const [categories, setCategories] = useState<FinanceCategoryDto[]>([]);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);
  const [savingsTargets, setSavingsTargets] = useState<SavingsTargetDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // One failed section is enough to stop the screen claiming there is nothing.
  const [loadFailed, setLoadFailed] = useState(false);

  // New Transaction modal
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [formError, setFormError] = useState('');

  // Edit & delete of a recorded transaction, behind the row's menu
  const [sheetTransaction, setSheetTransaction] = useState<TransactionDto | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<TransactionDto | null>(null);
  const [editDraft, setEditDraft] = useState<TransactionDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Inline category creation inside the transaction modal (FR-FIN-004)
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryFormError, setCategoryFormError] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  const currentMonthStr = new Date().toISOString().slice(0, 7); // YYYY-MM

  const loadFinancialData = useCallback(async () => {
    let failed = false;
    const guard = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
      promise.catch(() => {
        failed = true;
        return fallback;
      });

    try {
      const [cfRes, txRes, bRes, stRes, catRes] = await Promise.all([
        guard(apiClient.finances.cashFlow.getMonthlySummary(currentMonthStr, activeCurrency), null),
        guard(apiClient.finances.transactions.list({ currency: activeCurrency }), []),
        guard(apiClient.finances.budgets.list(currentMonthStr, activeCurrency), []),
        guard(apiClient.finances.savingsTargets.list(activeCurrency), []),
        guard(apiClient.finances.categories.list(), []),
      ]);

      setCashFlow(cfRes);
      setTransactions(txRes);
      setBudgets(bRes);
      setSavingsTargets(stRes);
      setCategories(catRes);
      setLoadFailed(failed);
    } catch {
      // Offline fallback. If nothing came back, the screen says so.
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeCurrency, currentMonthStr]);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadFinancialData();
  };

  // A category belongs to one transaction type, so keep the selection valid
  // when the user flips between Expense and Income.
  useEffect(() => {
    setTxCategoryId((current) => nextSelectedCategoryId(categories, txType, current));
  }, [categories, txType]);

  const openTransactionModal = () => {
    setTxType('EXPENSE');
    setTxAmount('');
    setTxDescription('');
    setFormError('');
    setIsAddingCategory(false);
    setNewCategoryName('');
    setCategoryFormError('');
    setTxCategoryId(categoriesForType(categories, 'EXPENSE')[0]?.id ?? '');
    setCreateModalVisible(true);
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
      setCategoryFormError(
        err instanceof Error ? err.message : t('common.error')
      );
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
      setFormError('Invalid amount');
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
        date: new Date().toISOString().slice(0, 10),
      });
      setTxAmount('');
      setTxDescription('');
      setTxCategoryId('');
      setCreateModalVisible(false);
      loadFinancialData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error recording transaction');
    }
  };

  const openTransactionMenu = (transaction: TransactionDto) => setSheetTransaction(transaction);

  const openTransactionEdit = (transaction: TransactionDto) => {
    setEditingTransaction(transaction);
    setEditDraft(transactionDraftFrom(transaction));
    setEditError('');
  };

  const closeTransactionEdit = () => {
    setEditingTransaction(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveTransactionEdit = async () => {
    if (!editingTransaction || !editDraft) return;
    const parsed = Number(editDraft.amount.trim());
    if (!editDraft.amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setEditError('Invalid amount');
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
      closeTransactionEdit();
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

  const handleSheetAction = (key: string) => {
    const transaction = sheetTransaction;
    setSheetTransaction(null);
    if (!transaction) return;
    if (key === 'edit') openTransactionEdit(transaction);
    if (key === 'delete') confirmDeleteTransaction(transaction);
  };

  const transactionActions: SheetAction[] = [
    { key: 'edit', label: t('finances.editTransaction'), icon: 'edit' },
    { key: 'delete', label: t('finances.deleteTransaction'), icon: 'trash', destructive: true },
  ];

  const categoryNames = categoryNameMap(categories);

  const formatMoney = (amount: string | number) => {
    return formatMoneyDisplay({ amount: String(amount), currency: activeCurrency }, locale);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={[styles.content, { padding: spacing[4], paddingBottom: 80 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.action.primary}
          />
        }
      >
        {/* Header */}
        <View style={[styles.header, { flexDirection: rowDirection, marginBottom: spacing[3] }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text.primary, textAlign }]}>
              {t('finances.title')}
            </Text>
            <Text
              style={[
                styles.subtitle,
                { color: colors.text.secondary, textAlign, marginTop: 2 },
              ]}
            >
              {t('currency.newSypOnly')}
            </Text>
          </View>
          <Button
            variant="primary"
            size="sm"
            onPress={openTransactionModal}
            accessibilityLabel={t('finances.newTransaction')}
          >
            {t('finances.newTransaction')}
          </Button>
        </View>

        {/* Currency Switcher (Strict Isolation: FR-FIN-003, FR-FIN-011) */}
        <SegmentedControl
          options={[
            { value: 'USD', label: t('currency.usd') },
            { value: 'EGP', label: t('currency.egp') },
            { value: 'SYP', label: t('currency.syp') },
          ]}
          value={activeCurrency}
          onChange={(cur) => setActiveCurrency(cur as SupportedCurrency)}
          style={{ marginBottom: spacing[3] }}
        />

        {/* The month's one number: what came in, what went out, what is left. */}
        <FocusCard
          label={`${t('finances.netCashFlow')} · ${activeCurrency}`}
          title={formatMoney(cashFlow?.netCashFlow || '0.00')}
          meta={`${t('finances.totalIncome')} +${formatMoney(cashFlow?.totalIncome || '0.00')} · ${t('finances.totalExpenses')} -${formatMoney(cashFlow?.totalExpenses || '0.00')}`}
          actionLabel={t('finances.newTransaction')}
          onAction={openTransactionModal}
        />

        {/* Monthly Category Budgets with 80% / 100% Alerts (FR-FIN-005, FR-FIN-006) */}
        <View style={[styles.sectionHeader, { flexDirection: rowDirection, marginTop: spacing[2] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, flex: 1 }]}>
            {t('finances.budgets')}
          </Text>
        </View>

        {loadFailed && budgets.length === 0 && transactions.length === 0 ? (
          <LoadError
            onRetry={() => {
              setIsLoading(true);
              void loadFinancialData();
            }}
          />
        ) : budgets.length === 0 ? (
          <EmptyState
            iconName="finances"
            title={t('finances.noBudgets')}
            description={t('finances.noBudgetsDesc')}
          />
        ) : (
          budgets.map((b) => {
            const spent = transactions
              .filter((t) => t.categoryId === b.categoryId && t.type === 'EXPENSE')
              .reduce((sum, t) => sum + parseFloat(t.amount || '0'), 0);
            const limit = parseFloat(b.amount || '1');
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;

            return (
              <View key={b.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border.subtle, paddingVertical: spacing[3] }}>
                <View style={[styles.budgetRow, { flexDirection: rowDirection }]}>
                  <Text
                    style={[
                      styles.itemTitle,
                      { color: colors.text.primary, textAlign, flex: 1, fontWeight: '600' },
                    ]}
                  >
                    {categoryNameFor(categoryNames, b.categoryId, t('finances.category'))}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.text.secondary }]}>
                    {formatMoney(spent.toFixed(2))} / {formatMoney(b.amount)}
                  </Text>
                </View>
                <ProgressBar progress={pct} isBudget style={{ marginTop: spacing[2] }} />
                {pct >= (b.criticalThreshold || 100) ? (
                  <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginTop: spacing[1] }]}>
                    <Icon name="alertCircle" size={12} color={colors.feedback.error} />
                    <Text
                      style={[
                        styles.alertText,
                        { color: colors.feedback.error, marginStart: 4 },
                      ]}
                    >
                      {t('finances.budgetAlert100')}
                    </Text>
                  </View>
                ) : pct >= (b.warningThreshold || 80) ? (
                  <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginTop: spacing[1] }]}>
                    <Icon name="alertTriangle" size={12} color={colors.feedback.warning} />
                    <Text
                      style={[
                        styles.alertText,
                        { color: colors.feedback.warning, marginStart: 4 },
                      ]}
                    >
                      {t('finances.budgetAlert80')}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}

        {/* Savings Targets (FR-FIN-007) */}
        <View style={[styles.sectionHeader, { flexDirection: rowDirection, marginTop: spacing[3] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, flex: 1 }]}>
            {t('finances.savingsTargets')}
          </Text>
        </View>

        {savingsTargets.length === 0 ? (
          <EmptyState
            iconName="target"
            title={t('finances.noSavingsTargets')}
            description={t('finances.noSavingsDesc')}
          />
        ) : (
          savingsTargets.map((st) => {
            const saved = parseFloat(st.currentAmount || '0');
            const target = parseFloat(st.targetAmount || '1');
            const pct = Math.min(100, Math.round((saved / target) * 100));

            return (
              <View key={st.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border.subtle, paddingVertical: spacing[3] }}>
                <View style={[styles.budgetRow, { flexDirection: rowDirection }]}>
                  <Text
                    style={[
                      styles.itemTitle,
                      { color: colors.text.primary, textAlign, flex: 1, fontWeight: '600' },
                    ]}
                  >
                    {st.title}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.text.secondary }]}>
                    {formatMoney(st.currentAmount)} / {formatMoney(st.targetAmount)} ({formatNumber(pct, locale)}%)
                  </Text>
                </View>
                <ProgressBar progress={pct} color={colors.feedback.success} style={{ marginTop: spacing[2] }} />
              </View>
            );
          })
        )}

        {/* Transactions Ledger (FR-FIN-001) */}
        <View style={[styles.sectionHeader, { flexDirection: rowDirection, marginTop: spacing[3] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, flex: 1 }]}>
            {t('common.details')} ({transactions.length})
          </Text>
        </View>

        {transactions.length === 0 ? (
          <EmptyState
            iconName="finances"
            title={t('finances.noTransactions')}
            description={t('finances.noTransactionsDesc')}
            actionLabel={t('finances.newTransaction')}
            onAction={() => setCreateModalVisible(true)}
          />
        ) : (
          transactions.map((tx) => {
            const isInc = tx.type === 'INCOME';
            return (
              <View key={tx.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border.subtle, paddingVertical: spacing[3] }}>
                <View style={[styles.txRow, { flexDirection: rowDirection }]}>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.itemTitle,
                        { color: colors.text.primary, textAlign, fontWeight: '600' },
                      ]}
                    >
                      {tx.description ||
                        categoryNameFor(categoryNames, tx.categoryId, t('finances.category'))}
                    </Text>
                    <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginTop: 2 }]}>
                      <Icon name="calendar" size={14} color={colors.text.tertiary} />
                      <Text
                        style={[
                          styles.metaText,
                          { color: colors.text.tertiary, marginStart: 6 },
                        ]}
                      >
                        {formatDate(tx.date, locale)}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.txAmount,
                      {
                        color: isInc ? colors.feedback.success : colors.text.primary,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {isInc ? '+' : '-'}{formatMoney(tx.amount)}
                  </Text>
                  <RowMenuButton
                    label={t('common.actions')}
                    onPress={() => openTransactionMenu(tx)}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* New Transaction Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title={t('finances.newTransaction')}
      >
        <Text
          style={[
            styles.label,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
          ]}
        >
          {t('finances.transactionType')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'EXPENSE', label: t('finances.expense') },
            { value: 'INCOME', label: t('finances.income') },
          ]}
          value={txType}
          onChange={(val) => setTxType(val as TransactionType)}
          style={{ marginBottom: spacing[3] }}
        />

        <Input
          label={`${t('finances.amount')} (${activeCurrency})`}
          placeholder="0.00"
          value={txAmount}
          onChangeText={setTxAmount}
          keyboardType="decimal-pad"
          error={formError}
          autoFocus
        />

        <Input
          label={t('finances.description')}
          placeholder={t('finances.placeholderCategory')}
          value={txDescription}
          onChangeText={setTxDescription}
        />

        <Text
          style={[
            styles.label,
            { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
          ]}
        >
          {t('finances.category')}
        </Text>
        {categoriesForType(categories, txType).length === 0 ? (
          <Text style={[styles.metaText, { color: colors.text.tertiary, textAlign }]}>
            {t('finances.noCategoriesForType')}
          </Text>
        ) : (
          <View style={[styles.categoryChips, { flexDirection: rowDirection }]}>
            {categoriesForType(categories, txType).map((category) => {
              const selected = category.id === txCategoryId;
              return (
                <Pressable
                  key={category.id}
                  onPress={() => {
                    setTxCategoryId(category.id);
                    setFormError('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={category.name}
                  style={({ pressed }) => [
                    styles.categoryChip,
                    {
                      borderColor: selected ? colors.action.primary : colors.border.default,
                      backgroundColor: selected ? colors.action.primary : 'transparent',
                      borderRadius: radii.sm,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      { color: selected ? colors.text.inverse : colors.text.secondary },
                    ]}
                  >
                    {category.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {isAddingCategory ? (
          <View style={{ marginTop: spacing[2] }}>
            <Input
              label={t('finances.categoryName')}
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              error={categoryFormError}
              autoFocus
            />
            <View style={[{ flexDirection: rowDirection, gap: 8, marginTop: spacing[2] }]}>
              <Button
                variant="primary"
                size="sm"
                onPress={handleCreateCategory}
                loading={isCreatingCategory}
                style={{ flex: 1 }}
              >
                {t('common.save')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => {
                  setIsAddingCategory(false);
                  setNewCategoryName('');
                  setCategoryFormError('');
                }}
                style={{ flex: 1 }}
              >
                {t('common.cancel')}
              </Button>
            </View>
          </View>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => setIsAddingCategory(true)}
            style={{ alignSelf: 'flex-start', marginTop: spacing[1] }}
          >
            + {t('finances.addCategory')}
          </Button>
        )}

        <Button
          variant="primary"
          size="lg"
          onPress={handleCreateTransaction}
          style={{ marginTop: spacing[3] }}
        >
          {t('common.save')}
        </Button>
      </Modal>

      <ActionSheet
        visible={sheetTransaction !== null}
        title={
          sheetTransaction
            ? sheetTransaction.description ||
              categoryNameFor(categoryNames, sheetTransaction.categoryId, t('finances.category'))
            : undefined
        }
        actions={transactionActions}
        onSelect={handleSheetAction}
        onClose={() => setSheetTransaction(null)}
      />

      {/* Edit Transaction Modal */}
      <Modal
        visible={editingTransaction !== null}
        onClose={closeTransactionEdit}
        title={t('finances.editTransaction')}
      >
        {editDraft ? (
          <>
            <Text
              style={[
                styles.label,
                { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
              ]}
            >
              {t('finances.transactionType')}
            </Text>
            <SegmentedControl
              options={[
                { value: 'EXPENSE', label: t('finances.expense') },
                { value: 'INCOME', label: t('finances.income') },
              ]}
              value={editDraft.type}
              onChange={(val) =>
                setEditDraft({
                  ...editDraft,
                  type: val as TransactionType,
                  categoryId: nextSelectedCategoryId(
                    categories,
                    val as TransactionType,
                    editDraft.categoryId
                  ),
                })
              }
              style={{ marginBottom: spacing[3] }}
            />

            <Input
              label={`${t('finances.amount')} (${editDraft.currency})`}
              placeholder="0.00"
              value={editDraft.amount}
              onChangeText={(value) => setEditDraft({ ...editDraft, amount: value })}
              keyboardType="decimal-pad"
              error={editError}
            />

            <Input
              label={t('finances.description')}
              value={editDraft.description}
              onChangeText={(value) => setEditDraft({ ...editDraft, description: value })}
            />

            <Input
              label={t('finances.date')}
              placeholder={t('common.datePlaceholder')}
              value={editDraft.date}
              onChangeText={(value) => setEditDraft({ ...editDraft, date: value })}
            />

            <Text
              style={[
                styles.label,
                { color: colors.text.secondary, textAlign, marginBottom: spacing[1] },
              ]}
            >
              {t('finances.category')}
            </Text>
            <View style={[styles.categoryChips, { flexDirection: rowDirection }]}>
              {categoriesForType(categories, editDraft.type).map((category) => {
                const selected = category.id === editDraft.categoryId;
                return (
                  <Pressable
                    key={category.id}
                    onPress={() => {
                      setEditDraft({ ...editDraft, categoryId: category.id });
                      setEditError('');
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={category.name}
                    style={({ pressed }) => [
                      styles.categoryChip,
                      {
                        borderColor: selected ? colors.action.primary : colors.border.default,
                        backgroundColor: selected ? colors.action.primary : 'transparent',
                        borderRadius: radii.sm,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        { color: selected ? colors.text.inverse : colors.text.secondary },
                      ]}
                    >
                      {category.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Button
              variant="primary"
              size="lg"
              onPress={handleSaveTransactionEdit}
              loading={isSavingEdit}
              style={{ marginTop: spacing[3] }}
            >
              {t('common.save')}
            </Button>
          </>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  cashFlowGrid: {
    justifyContent: 'space-between',
  },
  cashFlowCol: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  budgetRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemTitle: {
    fontSize: 15,
  },
  alertText: {
    fontSize: 12,
    fontWeight: '600',
  },
  txRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  txAmount: {
    fontSize: 16,
  },
  metaText: {
    fontSize: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
  categoryChips: {
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
