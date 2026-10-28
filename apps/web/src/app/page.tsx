'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { formatMoneyDisplay, Money } from '@lifeos/contracts';

type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM';
type LanguagePreference = 'en' | 'ar';
type DatasetMode = 'demo' | 'worst';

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
    title: 'د. فاطمة الزهراء بنت عبد الرحمن الإدريسي — استعراض محفظة الادخار الاستراتيجي طويلة الأجل',
    category: 'التخطيط المالي المعقد',
    amount: { amount: '999999999999.99', currency: 'USD' },
    status: 'COMPLETED',
    tag: 'حد السعة الأقصى',
  },
  {
    id: 'worst-2',
    title: 'Aleksandra Wiśniewska-Kowalczyk — Comprehensive Cross-Platform Stress Evaluation for Micro-Interactions',
    category: 'Engineering & Verification',
    amount: { amount: '0.05', currency: 'EGP' },
    status: 'PENDING',
    tag: 'Unbreakable-Hyphenated-Compound-Tag-Label',
  },
  {
    id: 'worst-3',
    title: 'شراء لوازم ورشة العمل وتجديد اشتراك الخادم المحلي (سداد نقدي فوري بالليرة السورية الجديدة)',
    category: 'نفقات طارئة',
    amount: { amount: '123456789.75', currency: 'SYP' },
    status: 'OVERDUE',
    tag: 'SYP كسور عشرية',
  },
];

function subscribeSystemTheme(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function getSystemThemeSnapshot() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getSystemThemeServerSnapshot() {
  return false;
}

export default function DesignSystemPrototypePage() {
  const [themePref, setThemePref] = useState<ThemePreference>('SYSTEM');
  const [lang, setLang] = useState<LanguagePreference>('en');
  const [dataset, setDataset] = useState<DatasetMode>('demo');

  const systemIsDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemThemeSnapshot,
    getSystemThemeServerSnapshot,
  );

  const activeTheme = themePref === 'SYSTEM' ? (systemIsDark ? 'DARK' : 'LIGHT') : themePref;

  useEffect(() => {
    const root = document.documentElement;
    if (themePref === 'SYSTEM') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', themePref.toLowerCase());
    }
  }, [themePref]);

  useEffect(() => {
    document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  const items = dataset === 'demo' ? DEMO_ITEMS : WORST_CASE_ITEMS;

  return (
    <div style={{ minHeight: '100vh', padding: 'var(--space-6) var(--space-4)' }}>
      {/* Top Header / Switcher Bar */}
      <header
        style={{
          maxWidth: '1080px',
          margin: '0 auto var(--space-8) auto',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-4)',
          borderBottom: '1px solid var(--color-border-subtle)',
          paddingBottom: 'var(--space-4)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
              {lang === 'ar' ? 'نظام لايف أو إس — مرحلة التصميم المشترك' : 'Life OS — Shared Design System'}
            </h1>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--color-status-info-bg-subtle)',
                color: 'var(--color-status-info-text)',
                border: '1px solid var(--color-status-info-border)',
              }}
            >
              Phase 3
            </span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
            {lang === 'ar'
              ? 'نموذج أولي تفاعلي للتحقق من رموز التصميم المشتركة، والتباين، ودعم اللغتين والمظهرين.'
              : 'Interactive static prototype validating tokens, WCAG AA contrast, dual localization, and theming.'}
          </p>
        </div>

        {/* Global Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)' }}>
          {/* Theme Selector */}
          <div
            role="group"
            aria-label="Theme Selector"
            style={{
              display: 'inline-flex',
              padding: '2px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-bg-surface-inset)',
              border: '1px solid var(--color-border-subtle)',
            }}
          >
            {(['LIGHT', 'DARK', 'SYSTEM'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setThemePref(t)}
                style={{
                  padding: '6px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: themePref === t ? 'var(--color-bg-surface)' : 'transparent',
                  color: themePref === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                  boxShadow: themePref === t ? 'var(--shadow-sm)' : 'none',
                  transition: 'background-color var(--motion-duration-fast) var(--motion-ease-out)',
                }}
              >
                {t === 'LIGHT' ? 'Light' : t === 'DARK' ? 'Dark' : 'Auto'}
              </button>
            ))}
          </div>

          {/* Language / Direction Toggle */}
          <button
            onClick={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
            style={{
              padding: '6px 14px',
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-action-secondary-bg)',
              color: 'var(--color-action-secondary-text)',
              border: '1px solid var(--color-action-secondary-border)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>{lang === 'en' ? 'العربية (RTL)' : 'English (LTR)'}</span>
          </button>

          {/* break-ui Stress Data Switcher */}
          <button
            onClick={() => setDataset((prev) => (prev === 'demo' ? 'worst' : 'demo'))}
            style={{
              padding: '6px 12px',
              fontSize: '0.75rem',
              fontWeight: 600,
              borderRadius: 'var(--radius-md)',
              backgroundColor: dataset === 'worst' ? 'var(--color-status-warning-bg-subtle)' : 'var(--color-bg-surface-inset)',
              color: dataset === 'worst' ? 'var(--color-status-warning-text)' : 'var(--color-text-secondary)',
              border: `1px solid ${dataset === 'worst' ? 'var(--color-status-warning-border)' : 'var(--color-border-subtle)'}`,
            }}
          >
            {dataset === 'demo' ? 'Try Worst-Case Data' : 'Reset to Demo Data'}
          </button>
        </div>
      </header>

      {/* Main Content Showcase */}
      <main style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
        {/* Section 1: Overview Banner */}
        <section
          style={{
            padding: 'var(--space-6)',
            borderRadius: 'var(--radius-xl)',
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border-subtle)',
            boxShadow: 'var(--shadow-sm)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 'var(--space-2)' }}>
              {lang === 'ar' ? 'حالة الرموز المشتركة' : 'Shared Design Tokens'}
            </h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              {lang === 'ar'
                ? 'مستخرجة مباشرة من حزمة @lifeos/design-tokens دون مكتبات واجهة تابعة.'
                : 'Zero runtime UI library overhead; pure semantic CSS custom properties in sync with React Native.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
            <div
              style={{
                padding: 'var(--space-3) var(--space-4)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-status-success-bg-subtle)',
                border: '1px solid var(--color-status-success-border)',
                color: 'var(--color-status-success-text)',
                fontSize: '0.8125rem',
                fontWeight: 600,
              }}
            >
              ✓ WCAG 2.1 AA Contrast Passed
            </div>
            <div
              style={{
                padding: 'var(--space-3) var(--space-4)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-bg-surface-inset)',
                border: '1px solid var(--color-border-subtle)',
                color: 'var(--color-text-secondary)',
                fontSize: '0.8125rem',
                fontWeight: 600,
              }}
            >
              Active: {activeTheme}
            </div>
          </div>
        </section>

        {/* Section 2: Multi-Currency Card Feed */}
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700 }}>
                {lang === 'ar' ? 'بطاقات النطاقات متعددة العملات' : 'Multi-Currency Domain Cards'}
              </h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                {lang === 'ar'
                  ? 'عرض مستقل لـ USD و EGP والليرة السورية الجديدة (New SYP فقط) بدقة عشرية مفصولة.'
                  : 'Isolated display of USD, EGP, and New SYP with decoupled database storage precision.'}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 'var(--space-4)',
            }}
          >
            {items.map((item) => {
              const formatted = formatMoneyDisplay(item.amount, lang);
              const isOverdue = item.status === 'OVERDUE';
              const isCompleted = item.status === 'COMPLETED';

              return (
                <div
                  key={item.id}
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-5)',
                    boxShadow: 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minWidth: 0,
                    overflowWrap: 'break-word',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                      <span
                        style={{
                          fontSize: '0.6875rem',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          color: 'var(--color-text-tertiary)',
                        }}
                      >
                        {item.category}
                      </span>
                      <span
                        style={{
                          fontSize: '0.6875rem',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 'var(--radius-full)',
                          backgroundColor: isCompleted
                            ? 'var(--color-status-success-bg-subtle)'
                            : isOverdue
                            ? 'var(--color-status-danger-bg-subtle)'
                            : 'var(--color-status-warning-bg-subtle)',
                          color: isCompleted
                            ? 'var(--color-status-success-text)'
                            : isOverdue
                            ? 'var(--color-status-danger-text)'
                            : 'var(--color-status-warning-text)',
                          border: `1px solid ${
                            isCompleted
                              ? 'var(--color-status-success-border)'
                              : isOverdue
                              ? 'var(--color-status-danger-border)'
                              : 'var(--color-status-warning-border)'
                          }`,
                          flexShrink: 0,
                        }}
                      >
                        {item.status}
                      </span>
                    </div>

                    <h3
                      style={{
                        fontSize: '0.9375rem',
                        fontWeight: 600,
                        lineHeight: 1.4,
                        marginBottom: 'var(--space-4)',
                        minWidth: 0,
                      }}
                    >
                      <bdi>{item.title}</bdi>
                    </h3>
                  </div>

                  <div
                    style={{
                      borderTop: '1px solid var(--color-border-subtle)',
                      paddingTop: 'var(--space-3)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: 'var(--space-2)',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-tertiary)' }}>
                      {item.tag}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '1.0625rem',
                        fontWeight: 700,
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      <bdi>{formatted}</bdi>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Interactive Micro-Interactions & Buttons (Emil Kowalski / Apple Standards) */}
        <section
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 'var(--radius-xl)',
            padding: 'var(--space-6)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ marginBottom: 'var(--space-5)' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700 }}>
              {lang === 'ar' ? 'عناصر التحكم والاستجابة اللمسية' : 'Interactive Controls & Touch Targets'}
            </h2>
            <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
              {lang === 'ar'
                ? 'استجابة ضغط فورية (:active scale 0.97)، والحد الأدنى للمنطقة التفاعلية 44×44 بكسل (NFR-A11Y-005).'
                : 'Instant press feedback (:active scale 0.97), minimum 44x44px touch target (NFR-A11Y-005), and sub-300ms transitions.'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', alignItems: 'center' }}>
            {/* Primary Action Button */}
            <button
              style={{
                minHeight: '44px',
                padding: '0 var(--space-5)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-action-primary-bg)',
                color: 'var(--color-action-primary-text)',
                fontWeight: 600,
                fontSize: '0.875rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform var(--motion-duration-fast) var(--motion-ease-out), background-color var(--motion-duration-fast) var(--motion-ease-out)',
              }}
              onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.97)')}
              onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
            >
              {lang === 'ar' ? 'إجراء رئيسي' : 'Primary Action'}
            </button>

            {/* Secondary Action Button */}
            <button
              style={{
                minHeight: '44px',
                padding: '0 var(--space-5)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-action-secondary-bg)',
                color: 'var(--color-action-secondary-text)',
                border: '1px solid var(--color-action-secondary-border)',
                fontWeight: 600,
                fontSize: '0.875rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform var(--motion-duration-fast) var(--motion-ease-out), background-color var(--motion-duration-fast) var(--motion-ease-out)',
              }}
              onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.97)')}
              onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
            >
              {lang === 'ar' ? 'إجراء ثانوي' : 'Secondary Action'}
            </button>

            {/* Status Pills */}
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <span style={{ padding: '6px 12px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-status-success-bg-subtle)', color: 'var(--color-status-success-text)', fontSize: '0.75rem', fontWeight: 600, border: '1px solid var(--color-status-success-border)' }}>
                ● Success
              </span>
              <span style={{ padding: '6px 12px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-status-warning-bg-subtle)', color: 'var(--color-status-warning-text)', fontSize: '0.75rem', fontWeight: 600, border: '1px solid var(--color-status-warning-border)' }}>
                ▲ Warning
              </span>
              <span style={{ padding: '6px 12px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-status-danger-bg-subtle)', color: 'var(--color-status-danger-text)', fontSize: '0.75rem', fontWeight: 600, border: '1px solid var(--color-status-danger-border)' }}>
                ■ Danger
              </span>
              <span style={{ padding: '6px 12px', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-status-info-bg-subtle)', color: 'var(--color-status-info-text)', fontSize: '0.75rem', fontWeight: 600, border: '1px solid var(--color-status-info-border)' }}>
                ◆ Info
              </span>
            </div>
          </div>
        </section>

        {/* Section 4: Typography Hierarchy Sample */}
        <section
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 'var(--radius-xl)',
            padding: 'var(--space-6)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: 'var(--space-4)' }}>
            {lang === 'ar' ? 'سلسلة الخطوط البصرية' : 'Typography Scale Hierarchy'}
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              2xl / 24px — Header Title (العنوان الرئيسي)
            </p>
            <p style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
              lg / 18px — Section Subheading (العنوان الفرعي للقسم)
            </p>
            <p style={{ fontSize: '1rem', fontWeight: 400, color: 'var(--color-text-primary)' }}>
              base / 16px — Standard Body Text with ample readability and contrast (النص العادي الأساسي)
            </p>
            <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              sm / 14px — Secondary Context and Metadata (البيانات الوصفية والمعلومات الثانوية)
            </p>
            <p style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-tertiary)' }}>
              xs / 12px — Badges, Footnotes, and Secondary Labels (الشارات والهوامش التوضيحية)
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer style={{ maxWidth: '1080px', margin: 'var(--space-10) auto 0 auto', textAlign: 'center', fontSize: '0.75rem', color: 'var(--color-text-tertiary)' }}>
        Life OS Phase 3 Prototype • Verified WCAG AA Contrast • Multi-Currency Precision & Isolation
      </footer>
    </div>
  );
}
