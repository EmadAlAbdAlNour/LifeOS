// Life OS Mobile — Finances Screen
// Standards: FR-FIN-001..012, Strict Currency Isolation, Exact Decimal Precision

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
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
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { ProgressBar } from '../../src/components/ui/ProgressBar';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Modal } from '../../src/components/ui/Modal';
import { Icon } from '../../src/components/ui/Icon';
import {
  categoriesForType,
  categoryNameFor,
  categoryNameMap,
  nextSelectedCategoryId,
} from '../../src/lib/finances';

export default function FinancesScreen() {
  const { colors, spacing, radii, isDark } = useTheme();
  const { t, textAlign, rowDirection, locale } = useTranslation();

  const [activeCurrency, setActiveCurrency] = useState<SupportedCurrency>('USD');
  const [cashFlow, setCashFlow] = useState<MonthlyCashFlowSummaryDto | null>(null);
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [categories, setCategories] = useState<FinanceCategoryDto[]>([]);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);
  const [savingsTargets, setSavingsTargets] = useState<SavingsTargetDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // New Transaction modal
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [formError, setFormError] = useState('');

  // Inline category creation inside the transaction modal (FR-FIN-004)
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryFormError, setCategoryFormError] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  const currentMonthStr = new Date().toISOString().slice(0, 7); // YYYY-MM

  const loadFinancialData = useCallback(async () => {
    try {
      const [cfRes, txRes, bRes, stRes, catRes] = await Promise.all([
        apiClient.finances.cashFlow
          .getMonthlySummary(currentMonthStr, activeCurrency)
          .catch(() => null),
        apiClient.finances.transactions
          .list({ currency: activeCurrency })
          .catch(() => []),
        apiClient.finances.budgets
          .list(currentMonthStr, activeCurrency)
          .catch(() => []),
        apiClient.finances.savingsTargets
          .list(activeCurrency)
          .catch(() => []),
        apiClient.finances.categories.list().catch(() => []),
      ]);

      setCashFlow(cfRes);
      setTransactions(txRes);
      setBudgets(bRes);
      setSavingsTargets(stRes);
      setCategories(catRes);
    } catch {
      // Offline fallback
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

  const categoryNames = categoryNameMap(categories);

  const formatMoney = (amount: string | number) => {
    return formatMoneyDisplay({ amount: String(amount), currency: activeCurrency }, locale);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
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
            { value: 'USD', label: formatCurrencyLabel('USD', locale) },
            { value: 'EGP', label: formatCurrencyLabel('EGP', locale) },
            { value: 'SYP', label: formatCurrencyLabel('SYP', locale) },
          ]}
          value={activeCurrency}
          onChange={(cur) => setActiveCurrency(cur as SupportedCurrency)}
          style={{ marginBottom: spacing[3] }}
        />

        {/* Monthly Cash Flow Card (FR-FIN-008) */}
        <Card style={{ marginBottom: spacing[3] }}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.text.primary, textAlign, marginBottom: spacing[3] },
            ]}
          >
            {t('finances.cashFlow')} ({activeCurrency})
          </Text>
          <View style={[styles.cashFlowGrid, { flexDirection: rowDirection }]}>
            <View style={styles.cashFlowCol}>
              <Text style={[styles.statLabel, { color: colors.text.secondary, textAlign }]}>
                {t('finances.totalIncome')}
              </Text>
              <Text
                style={[
                  styles.statValue,
                  { color: colors.feedback.success, textAlign, marginTop: 2 },
                ]}
              >
                +{formatMoney(cashFlow?.totalIncome || '0.00')}
              </Text>
            </View>

            <View style={styles.cashFlowCol}>
              <Text style={[styles.statLabel, { color: colors.text.secondary, textAlign }]}>
                {t('finances.totalExpenses')}
              </Text>
              <Text
                style={[
                  styles.statValue,
                  { color: colors.feedback.error, textAlign, marginTop: 2 },
                ]}
              >
                -{formatMoney(cashFlow?.totalExpenses || '0.00')}
              </Text>
            </View>

            <View style={styles.cashFlowCol}>
              <Text style={[styles.statLabel, { color: colors.text.secondary, textAlign }]}>
                {t('finances.netCashFlow')}
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {
                    color:
                      parseFloat(cashFlow?.netCashFlow || '0') >= 0
                        ? colors.action.primary
                        : colors.feedback.error,
                    textAlign,
                    marginTop: 2,
                  },
                ]}
              >
                {formatMoney(cashFlow?.netCashFlow || '0.00')}
              </Text>
            </View>
          </View>
        </Card>

        {/* Monthly Category Budgets with 80% / 100% Alerts (FR-FIN-005, FR-FIN-006) */}
        <View style={[styles.sectionHeader, { flexDirection: rowDirection, marginTop: spacing[2] }]}>
          <Text style={[styles.sectionTitle, { color: colors.text.primary, textAlign, flex: 1 }]}>
            {t('finances.budgets')}
          </Text>
        </View>

        {budgets.length === 0 ? (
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
              <Card key={b.id} style={{ marginBottom: spacing[2] }}>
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
              </Card>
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
              <Card key={st.id} style={{ marginBottom: spacing[2] }}>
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
                    {formatMoney(st.currentAmount)} / {formatMoney(st.targetAmount)} ({pct}%)
                  </Text>
                </View>
                <ProgressBar progress={pct} color={colors.feedback.success} style={{ marginTop: spacing[2] }} />
              </Card>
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
              <Card key={tx.id} style={{ marginBottom: spacing[2] }}>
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
                      <Icon name="calendar" size={11} color={colors.text.tertiary} />
                      <Text
                        style={[
                          styles.metaText,
                          { color: colors.text.tertiary, marginStart: 4 },
                        ]}
                      >
                        {tx.date}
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
                </View>
              </Card>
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
          label={t('finances.amount')}
          placeholder="0.00"
          value={txAmount}
          onChangeText={setTxAmount}
          keyboardType="decimal-pad"
          error={formError}
          autoFocus
        />

        <Input
          label={t('finances.description')}
          placeholder="e.g. groceries, hardware tools"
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
