// Life OS Mobile — Shared Design Tokens Prototype Screen (Phase 3)
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  I18nManager,
} from 'react-native';
import { formatMoneyDisplay, Money, SupportedCurrency } from '@lifeos/contracts';
import { useAppTheme, ThemeMode } from '../src/theme';

interface CardItem {
  id: string;
  title: string;
  category: string;
  amount: Money;
  status: 'COMPLETED' | 'PENDING' | 'OVERDUE';
  tag: string;
}

const DEMO_ITEMS: CardItem[] = [
  {
    id: 'item-1',
    title: 'Review quarterly savings target',
    category: 'Personal Finance',
    amount: { amount: '1250.00', currency: 'USD' },
    status: 'COMPLETED',
    tag: 'Priority',
  },
  {
    id: 'item-2',
    title: 'Daily evening reflection & recovery plan',
    category: 'Habit Replacement',
    amount: { amount: '450.50', currency: 'EGP' },
    status: 'PENDING',
    tag: 'Daily Habit',
  },
  {
    id: 'item-3',
    title: 'Monthly emergency fund contribution',
    category: 'Savings',
    amount: { amount: '850000.00', currency: 'SYP' },
    status: 'OVERDUE',
    tag: 'New SYP',
  },
];

const WORST_CASE_ITEMS: CardItem[] = [
  {
    id: 'worst-1',
    title: 'د. فاطمة الزهراء بنت عبد الرحمن الإدريسي — استعراض محفظة الادخار الاستراتيجي',
    category: 'التخطيط المالي المعقد',
    amount: { amount: '999999999999.99', currency: 'USD' },
    status: 'COMPLETED',
    tag: 'حد السعة الأقصى',
  },
  {
    id: 'worst-2',
    title: 'Aleksandra Wiśniewska-Kowalczyk — Cross-Platform Stress Evaluation',
    category: 'Engineering & Verification',
    amount: { amount: '0.05', currency: 'EGP' },
    status: 'PENDING',
    tag: 'Unbreakable-Tag',
  },
  {
    id: 'worst-3',
    title: 'شراء لوازم ورشة العمل وتجديد اشتراك الخادم المحلي (سداد نقدي بالليرة السورية الجديدة)',
    category: 'نفقات طارئة',
    amount: { amount: '123456789.75', currency: 'SYP' },
    status: 'OVERDUE',
    tag: 'SYP كسور عشرية',
  },
];

export default function HomeScreen() {
  const [themePref, setThemePref] = useState<ThemeMode>('SYSTEM');
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [dataset, setDataset] = useState<'demo' | 'worst'>('demo');

  const { theme, colors, spacing, radii, typography, shadows, isDark } = useAppTheme(themePref);
  const items = dataset === 'demo' ? DEMO_ITEMS : WORST_CASE_ITEMS;
  const isRTL = lang === 'ar' || I18nManager.isRTL;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg.canvas }]}
      contentContainerStyle={[styles.content, { padding: spacing[4] }]}
    >
      {/* Header & Status */}
      <View style={[styles.header, { borderBottomColor: colors.border.subtle }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text.primary }]}>
            {lang === 'ar' ? 'نظام لايف أو إس للهاتف' : 'Life OS Mobile'}
          </Text>
          <View
            style={[
              styles.phaseBadge,
              {
                backgroundColor: colors.status.info.bgSubtle,
                borderColor: colors.status.info.border,
              },
            ]}
          >
            <Text style={[styles.phaseBadgeText, { color: colors.status.info.text }]}>
              Phase 3
            </Text>
          </View>
        </View>
        <Text style={[styles.subtitle, { color: colors.text.secondary }]}>
          {lang === 'ar'
            ? 'نموذج أولي لرموز التصميم المشتركة ودعم اللغات والمظهرين'
            : 'Shared Design System & Native Token Integration Prototype'}
        </Text>
      </View>

      {/* Control Switchers */}
      <View style={styles.controlSection}>
        {/* Theme Segmented Switcher */}
        <View
          style={[
            styles.segmentedGroup,
            {
              backgroundColor: colors.bg.surfaceInset,
              borderColor: colors.border.subtle,
              borderRadius: radii.md,
            },
          ]}
        >
          {(['LIGHT', 'DARK', 'SYSTEM'] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setThemePref(mode)}
              style={({ pressed }) => [
                styles.segmentButton,
                {
                  borderRadius: radii.sm,
                  backgroundColor: themePref === mode ? colors.bg.surface : 'transparent',
                  opacity: pressed ? 0.8 : 1,
                },
                themePref === mode ? shadows.sm : null,
              ]}
            >
              <Text
                style={[
                  styles.segmentButtonText,
                  {
                    color: themePref === mode ? colors.text.primary : colors.text.secondary,
                    fontWeight: themePref === mode ? '600' : '400',
                  },
                ]}
              >
                {mode === 'LIGHT' ? 'Light' : mode === 'DARK' ? 'Dark' : 'Auto'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Language & Dataset Buttons */}
        <View style={styles.buttonRow}>
          <Pressable
            onPress={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
            style={({ pressed }) => [
              styles.actionButton,
              {
                backgroundColor: colors.action.secondaryBg,
                borderColor: colors.action.secondaryBorder,
                borderRadius: radii.md,
                opacity: pressed ? 0.8 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Text style={[styles.actionButtonText, { color: colors.action.secondaryText }]}>
              {lang === 'en' ? 'العربية (RTL)' : 'English (LTR)'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setDataset((prev) => (prev === 'demo' ? 'worst' : 'demo'))}
            style={({ pressed }) => [
              styles.actionButton,
              {
                backgroundColor:
                  dataset === 'worst' ? colors.status.warning.bgSubtle : colors.bg.surfaceInset,
                borderColor:
                  dataset === 'worst' ? colors.status.warning.border : colors.border.subtle,
                borderRadius: radii.md,
                opacity: pressed ? 0.8 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Text
              style={[
                styles.actionButtonText,
                {
                  color:
                    dataset === 'worst' ? colors.status.warning.text : colors.text.secondary,
                },
              ]}
            >
              {dataset === 'demo' ? 'Worst-Case Data' : 'Demo Data'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Multi-Currency Domain Cards */}
      <View style={styles.cardSection}>
        <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>
          {lang === 'ar' ? 'بطاقات النطاقات والعملات الثلاث' : 'Multi-Currency Domain Cards'}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.text.secondary }]}>
          {lang === 'ar'
            ? 'USD و EGP والليرة السورية الجديدة (New SYP فقط) مع عزل مالي تام'
            : 'USD, EGP, and New SYP isolated display formatting'}
        </Text>

        {items.map((item) => {
          const formatted = formatMoneyDisplay(item.amount, lang);
          const isCompleted = item.status === 'COMPLETED';
          const isOverdue = item.status === 'OVERDUE';

          return (
            <View
              key={item.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.bg.surface,
                  borderColor: colors.border.subtle,
                  borderRadius: radii.lg,
                  padding: spacing[4],
                  marginBottom: spacing[3],
                },
                shadows.sm,
              ]}
            >
              <View style={[styles.cardHeader, isRTL ? styles.rowReverse : null]}>
                <Text style={[styles.cardCategory, { color: colors.text.tertiary }]}>
                  {item.category}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      borderRadius: radii.full,
                      backgroundColor: isCompleted
                        ? colors.status.success.bgSubtle
                        : isOverdue
                        ? colors.status.danger.bgSubtle
                        : colors.status.warning.bgSubtle,
                      borderColor: isCompleted
                        ? colors.status.success.border
                        : isOverdue
                        ? colors.status.danger.border
                        : colors.status.warning.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      {
                        color: isCompleted
                          ? colors.status.success.text
                          : isOverdue
                          ? colors.status.danger.text
                          : colors.status.warning.text,
                      },
                    ]}
                  >
                    {item.status}
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.cardTitle,
                  {
                    color: colors.text.primary,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {item.title}
              </Text>

              <View
                style={[
                  styles.cardFooter,
                  { borderTopColor: colors.border.subtle },
                  isRTL ? styles.rowReverse : null,
                ]}
              >
                <Text style={[styles.cardTag, { color: colors.text.tertiary }]}>
                  {item.tag}
                </Text>
                <Text style={[styles.cardAmount, { color: colors.text.primary }]}>
                  {formatted}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Interactive Button Demonstration */}
      <View style={styles.interactiveSection}>
        <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>
          {lang === 'ar' ? 'أزرار تفاعلية لمسية (44pt+)' : 'Touch Targets & Press Feedback'}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.text.secondary }]}>
          {lang === 'ar'
            ? 'استجابة ضغط فيزيائية متوافقة مع إرشادات آبل والحد الأدنى 44pt'
            : '44pt minimum touch height with tactile scale feedback'}
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.primaryButton,
            {
              backgroundColor: colors.action.primaryBg,
              borderRadius: radii.md,
              opacity: pressed ? 0.9 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
        >
          <Text style={[styles.primaryButtonText, { color: colors.action.primaryText }]}>
            {lang === 'ar' ? 'زر رئيسي تجريبي' : 'Primary Interactive Button'}
          </Text>
        </Pressable>
      </View>

      {/* Footer Info */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.text.tertiary }]}>
          Life OS Mobile Phase 3 • WCAG 2.1 AA Contrast Verified
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  phaseBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: 9999,
  },
  phaseBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  controlSection: {
    marginBottom: 24,
    gap: 12,
  },
  segmentedGroup: {
    flexDirection: 'row',
    padding: 3,
    borderWidth: 1,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentButtonText: {
    fontSize: 13,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    minHeight: 44, // 44pt minimum touch target
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  cardSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    marginBottom: 12,
  },
  card: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  cardCategory: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  cardTag: {
    fontSize: 12,
  },
  cardAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  interactiveSection: {
    marginBottom: 24,
  },
  primaryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 16,
  },
  footerText: {
    fontSize: 11,
  },
});
