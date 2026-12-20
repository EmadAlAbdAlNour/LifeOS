'use client';

// Life OS — Home
// Standards: FR-HOME-001..006, NFR-A11Y-002, AGENTS.md §3.2
//
// The reference screen. A photograph names the day and one quote sits on it;
// then six cards answer the same question from six sides — the day's receipt,
// the shape of the week, what is coming, habits, projects and money.
//
// Every figure comes from GET /api/home/dashboard, which computes it from the
// user's own rows. Where the model cannot supply a number the screen prints «—»
// and never a placeholder.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Flame,
  Folder,
  Hand,
  PieChart,
  Sparkles,
  Sprout,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { HomeDashboardDto } from '@lifeos/contracts';
import { useTranslation } from '@/lib/i18n';
import { displayText } from '@/lib/text';
import { formatNumber, splitMinutes } from '@/lib/i18n/format-duration';
import {
  AreaChart,
  Button,
  Card,
  CardHead,
  CardLink,
  CardTitle,
  EmptyLine,
  HeroMedia,
  IconChip,
  ProgressBar,
  Ring,
} from '@/components/design';

const CLIENT_TIME_ZONE_HEADER = 'x-client-timezone';
const DASH = '—';

function useDashboard() {
  const [dashboard, setDashboard] = useState<HomeDashboardDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await fetch('/api/home/dashboard', {
        headers: { [CLIENT_TIME_ZONE_HEADER]: timeZone },
        credentials: 'include',
        cache: 'no-store',
      });
      const body = await response.json();
      if (!response.ok || !body?.success) {
        throw new Error(body?.error?.message ?? 'Could not load the dashboard');
      }
      setDashboard(body.data as HomeDashboardDto);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load the dashboard');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // The dashboard is fetched once on mount and again on reload; the setState
    // calls inside load() land after the await, not during the effect body.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the fetch is the effect's whole purpose
    void load();
  }, [load]);

  return { dashboard, error, isLoading, reload: load };
}

export default function HomePage() {
  const { t, locale } = useTranslation();
  const { dashboard, error, isLoading, reload } = useDashboard();

  const now = useMemo(() => new Date(), []);

  if (isLoading) {
    return (
      <div className="home">
        <div className="ui-skeleton hero" />
        <div className="home-grid">
          {[0, 1, 2, 3, 4, 5].map((key) => (
            <div key={key} className="ui-skeleton home-col-4" style={{ minHeight: 190 }} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="home">
        <Card role="alert">
          <EmptyLine>{error ?? t('common.error')}</EmptyLine>
          <Button variant="primary" onClick={() => void reload()}>
            {t('common.retry')}
          </Button>
        </Card>
      </div>
    );
  }

  const { receipt, overview, finance, projects, upcoming } = dashboard;
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hour12: false,
      timeZone: dashboard.timezone,
    }).format(now)
  );
  const greetingKey =
    hour < 12 ? 'homeDash.greetingMorning' : hour < 18 ? 'homeDash.greetingAfternoon' : 'homeDash.greetingEvening';
  // The name is wrapped in bidi isolates: an Arabic name inside an English
  // sentence (or the reverse) keeps its own direction instead of dragging the
  // line with it.
  const isolatedName = `\u2068${dashboard.greetingName ?? ''}\u2069`;
  const greeting = t(greetingKey, { name: isolatedName }).trim();

  const dateLabel = new Intl.DateTimeFormat(`${locale === 'ar' ? 'ar-EG' : 'en-GB'}-u-nu-latn`, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: dashboard.timezone,
  }).format(now);

  const closed = receipt.closedCount;
  const total = receipt.totalCount;
  const percent = total > 0 ? Math.round((closed / total) * 100) : 0;
  const remainingMinutes = receipt.lines
    .filter((line) => !line.isDone)
    .reduce((sum, line) => sum + line.durationMinutes, 0);
  const lateCount = dashboard.overdueCount;

  const money = (value: number | null, currency: string) =>
    value === null ? DASH : `${formatNumber(value, locale, { grouping: true })} ${currency}`;

  // The fourth ring is money: how much of what came in this month is still
  // there. With nothing coming in there is no share to draw, so the ring stays
  // empty and the figure prints «—» rather than a made-up arc.
  const balanceShare =
    finance.income !== null && finance.income > 0 && finance.net !== null
      ? Math.max(0, Math.min(100, (finance.net / finance.income) * 100))
      : 0;

  const deltaUp = finance.changePercentage !== null && finance.changePercentage >= 0;

  return (
    <div className="home">
      {/* ------------------------------------------------------------- hero */}
      <section className="hero" aria-label={t('homeDash.greetingLabel')}>
        <HeroMedia desktop="/home/hero-desktop.png" mobile="/home/hero-mobile.png" />

        <div className="hero-body">
          <h1 className="hero-greeting">
            {greeting}
            <Hand className="hero-wave" size={26} aria-hidden="true" />
          </h1>
          <p className="hero-sub">{t('homeDash.sub')}</p>
          <p className="hero-date">{dateLabel}</p>
          <Button variant="onImage" href="/review" className="hero-cta">
            {t('homeDash.openReceipt')}
            <ArrowRight className="ui-arrow" size={15} aria-hidden="true" />
          </Button>
        </div>

        <figure className="hero-quote">
          <span className="hero-quote-mark" aria-hidden="true">
            &ldquo;
          </span>
          <p className="hero-quote-text">{t('homeDash.quote')}</p>
        </figure>
      </section>

      <div className="home-grid">
        {/* ------------------------------------------------------ receipt */}
        <Card className="home-col-4" label={t('receipt.title')}>
          <CardHead>
            <CardTitle icon={<CalendarDays size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('receipt.title')}
            </CardTitle>
          </CardHead>

          <p className="home-receipt-date">{dateLabel}</p>

          <div className="home-receipt-body">
            <div className="home-receipt-ring">
              <Ring
                value={percent}
                size={106}
                stroke={9.5}
                color="var(--home-ring-receipt)"
                label={`${formatNumber(percent, locale)}%`}
              />
            </div>
            <div className="home-receipt-count">
              <span className="home-receipt-figure">
                {t('homeDash.ofTotal', {
                  closed: formatNumber(closed, locale),
                  total: formatNumber(total, locale),
                })}
              </span>
              <span className="home-receipt-figure-label">{t('homeDash.completed')}</span>
            </div>
          </div>

          <ProgressBar value={percent} />

          <div className="home-receipt-foot">
            <IconChip tone="warning">
              <Trophy size={16} strokeWidth={1.9} aria-hidden="true" />
            </IconChip>
            <span className="home-receipt-foot-text">
              <b>
                {lateCount > 0
                  ? t('homeDash.lateNow', { count: lateCount })
                  : closed === 0
                    ? t('homeDash.nothingYet')
                    : t('homeDash.greatProgress')}
              </b>
              <span className="home-receipt-foot-sub">
                {lateCount > 0 ? (
                  <Link className="ui-card-link" href="/tasks">
                    {t('homeDash.seeTasks')}
                  </Link>
                ) : closed === 0 ? (
                  t('homeDash.startOne')
                ) : (
                  (() => {
                    const { hours, minutes } = splitMinutes(remainingMinutes);
                    return hours > 0
                      ? t('homeDash.timeLeftHM', {
                          hours: formatNumber(hours, locale),
                          minutes: formatNumber(minutes, locale),
                        })
                      : t('homeDash.timeLeftM', { minutes: formatNumber(minutes, locale) });
                  })()
                )}
              </span>
            </span>
            <span className="home-receipt-spark" aria-hidden="true">
              <Sparkles size={18} strokeWidth={1.7} />
            </span>
          </div>
        </Card>

        {/* ----------------------------------------------------- overview */}
        <Card className="home-col-5" label={t('homeDash.overview')}>
          <CardHead>
            <CardTitle icon={<PieChart size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.overview')}
            </CardTitle>
            <span className="ui-chip ui-chip--period">
              {t('homeDash.thisWeek')}
              <ChevronDown size={13} strokeWidth={2.2} aria-hidden="true" />
            </span>
          </CardHead>

          <div className="home-rings">
            <div className="home-ring-cell">
              <Ring value={percent} size={88} stroke={9} color="var(--home-ring-blue)">
                <span className="ui-ring-icon" style={{ color: 'var(--home-ring-blue)' }}>
                  <Check size={20} strokeWidth={2.6} aria-hidden="true" />
                </span>
              </Ring>
              <span className="home-ring-label">{t('homeDash.ringTasks')}</span>
              <span className="home-ring-value">{formatNumber(percent, locale)}%</span>
            </div>

            <div className="home-ring-cell">
              <Ring
                value={overview.habitsAdherence ?? 0}
                size={88}
                stroke={9}
                color="var(--home-ring-green)"
              >
                <span className="ui-ring-icon" style={{ color: 'var(--home-ring-green)' }}>
                  <Flame size={20} strokeWidth={1.9} aria-hidden="true" />
                </span>
              </Ring>
              <span className="home-ring-label">{t('homeDash.ringHabits')}</span>
              <span className="home-ring-value">
                {overview.habitsAdherence === null
                  ? DASH
                  : `${formatNumber(overview.habitsAdherence, locale)}%`}
              </span>
            </div>

            <div className="home-ring-cell">
              <Ring
                value={overview.goalsProgress ?? 0}
                size={88}
                stroke={9}
                color="var(--home-ring-purple)"
              >
                <span className="ui-ring-icon" style={{ color: 'var(--home-ring-purple)' }}>
                  <Target20 />
                </span>
              </Ring>
              <span className="home-ring-label">{t('homeDash.ringGoals')}</span>
              <span className="home-ring-value">
                {overview.goalsProgress === null
                  ? DASH
                  : `${formatNumber(overview.goalsProgress, locale)}%`}
              </span>
            </div>

            <div className="home-ring-cell">
              <Ring value={balanceShare} size={88} stroke={9} color="var(--home-ring-balance)">
                <span className="ui-ring-icon" style={{ color: 'var(--home-ring-balance)' }}>
                  <Wallet size={20} strokeWidth={1.9} aria-hidden="true" />
                </span>
              </Ring>
              <span className="home-ring-label">{t('homeDash.ringBalance')}</span>
              <span className="home-ring-value">
                {overview.balance === null ? (
                  DASH
                ) : (
                  <>
                    {formatNumber(overview.balance, locale, { grouping: true })}
                    <span className="home-ring-unit">{overview.balanceCurrency}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </Card>

        {/* ------------------------------------------------------ upcoming */}
        <Card className="home-col-3" label={t('homeDash.upcoming')}>
          <CardHead>
            <CardTitle icon={<CalendarDays size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.upcoming')}
            </CardTitle>
            <CardLink href="/tasks">{t('homeDash.viewAll')}</CardLink>
          </CardHead>

          {upcoming.length === 0 ? (
            <EmptyLine>{t('homeDash.noUpcoming')}</EmptyLine>
          ) : (
            <div className="home-upcoming">
              {upcoming.map((item) => (
                <div key={`${item.kind}-${item.id}`} className="home-upcoming-row">
                  <span
                    className={`ui-tile ${
                      item.kind === 'GOAL'
                        ? 'ui-tile--amber'
                        : item.kind === 'PROJECT'
                          ? 'ui-tile--green'
                          : 'ui-tile--blue'
                    }`}
                  >
                    {item.kind === 'GOAL' ? (
                      <Trophy size={18} strokeWidth={1.9} aria-hidden="true" />
                    ) : item.kind === 'PROJECT' ? (
                      <Folder size={18} strokeWidth={1.9} aria-hidden="true" />
                    ) : (
                      <CalendarDays size={18} strokeWidth={1.9} aria-hidden="true" />
                    )}
                  </span>
                  <div className="home-upcoming-main">
                    <span className="home-upcoming-title">{displayText(item.title)}</span>
                    <span className="home-upcoming-meta">
                      {new Intl.DateTimeFormat(`${locale === 'ar' ? 'ar-EG' : 'en-GB'}-u-nu-latn`, {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      }).format(new Date(`${item.dueDate}T12:00:00Z`))}
                      {item.dueTime ? ` · ${item.dueTime}` : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ------------------------------------------------------- habits */}
        <Card className="home-col-4" label={t('homeDash.habits')}>
          <CardHead>
            <CardTitle icon={<Flame size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.habits')}
            </CardTitle>
            <CardLink href="/habits">{t('homeDash.viewAll')}</CardLink>
          </CardHead>

          <div className="home-habits-lead">
            <span className="ui-tile ui-tile--green">
              <Sprout size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div>
              <div className="home-habits-title">{t('homeDash.keepGoing')}</div>
              <div className="home-habits-sub">{t('homeDash.buildingHabits')}</div>
            </div>
          </div>

          <div className="home-habits-chart">
            {overview.habitsSeries.length >= 2 ? (
              <AreaChart
                series={overview.habitsSeries}
                color="var(--home-chart-line)"
                fill="var(--home-chart-fill)"
                height={104}
              />
            ) : (
              <EmptyLine>{t('homeDash.noHabits')}</EmptyLine>
            )}
          </div>
        </Card>

        {/* ----------------------------------------------------- projects */}
        <Card className="home-col-4" label={t('homeDash.projects')}>
          <CardHead>
            <CardTitle icon={<Folder size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.projects')}
            </CardTitle>
            <CardLink href="/projects">{t('homeDash.viewAll')}</CardLink>
          </CardHead>

          {projects.length === 0 ? (
            <EmptyLine>{t('homeDash.noProjects')}</EmptyLine>
          ) : (
            <div className="home-projects">
              {projects.map((project, index) => (
                <div key={project.id} className="home-project-row">
                  <span
                    className={`ui-tile ${
                      index === 1 ? 'ui-tile--purple' : index === 2 ? 'ui-tile--amber' : 'ui-tile--blue'
                    }`}
                  >
                    <Folder size={18} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div className="home-project-main">
                    <span className="home-project-name">{displayText(project.name)}</span>
                    <ProgressBar
                      value={project.progressPercentage}
                      tone={index === 1 ? 'goals' : index === 2 ? 'warning' : 'accent'}
                    />
                  </div>
                  <span className="home-project-pct">
                    {formatNumber(project.progressPercentage, locale)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ------------------------------------------------------ finance */}
        <Card className="home-col-4" label={t('homeDash.finance')}>
          <CardHead>
            <CardTitle icon={<Wallet size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.finance')}
            </CardTitle>
            <span className="ui-chip ui-chip--period">
              {t('homeDash.thisMonth')}
              <ChevronDown size={13} strokeWidth={2.2} aria-hidden="true" />
            </span>
          </CardHead>

          <div className="home-finance-top">
            <div>
              <span className="ui-figure">
                {finance.net === null ? DASH : formatNumber(finance.net, locale, { grouping: true })}
              </span>
              <span className="ui-figure-unit">{finance.currency}</span>
            </div>
            {finance.changePercentage !== null ? (
              <span className={`ui-delta ui-delta--${deltaUp ? 'up' : 'down'}`}>
                <ArrowUpRight
                  size={14}
                  strokeWidth={2.4}
                  aria-hidden="true"
                  style={deltaUp ? undefined : { transform: 'rotate(90deg)' }}
                />
                {`${finance.changePercentage > 0 ? '+' : ''}${finance.changePercentage}%`}
              </span>
            ) : null}
          </div>

          <div className="home-finance-chart">
            {finance.series.length >= 2 ? (
              <AreaChart
                series={finance.series}
                color="var(--home-chart-blue-line)"
                fill="var(--home-chart-blue-fill)"
                height={84}
              />
            ) : (
              <EmptyLine>{t('homeDash.noMoney')}</EmptyLine>
            )}
          </div>

          <div className="home-finance-legend">
            <div className="home-finance-legend-item">
              <span className="home-finance-legend-label">
                <i className="ui-legend-dot ui-legend-dot--income" aria-hidden="true" />
                {t('homeDash.income')}
              </span>
              <span className="ui-legend-value">{money(finance.income, finance.currency)}</span>
            </div>
            <div className="home-finance-legend-item">
              <span className="home-finance-legend-label">
                <i className="ui-legend-dot ui-legend-dot--expense" aria-hidden="true" />
                {t('homeDash.expense')}
              </span>
              <span className="ui-legend-value">{money(finance.expense, finance.currency)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

/** The goals ring carries the target mark, drawn at the ring's own weight. */
function Target20() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}
