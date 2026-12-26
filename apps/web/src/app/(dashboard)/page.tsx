'use client';

// Life OS — Home
// Standards: FR-HOME-001..006, NFR-A11Y-002, AGENTS.md §3.2
//
// The reference screen. A photograph names the day and one quote sits on it;
// then nine cards answer the same question from nine sides — the day's receipt,
// the four rings, what is coming, the streak, projects, money, notes and the
// four things a person starts most often.
//
// Every figure comes from GET /api/home/dashboard, which computes it from the
// user's own rows. Where the model cannot supply a number the screen prints «—»
// and never a placeholder.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flame,
  Folder,
  Hand,
  Plus,
  StickyNote,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { HomeDashboardDto } from '@lifeos/contracts';
import { apiClient } from '@/lib/api';
import { SmartCapture } from '@/components/home/smart-capture';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/i18n/format-date';
import { entityHref, type DashboardX } from '@/lib/connected';
import { cacheKeyFor, readCacheAt, wasServedFromCache } from '@/lib/offline';
import { useTranslation } from '@/lib/i18n';
import { displayText } from '@/lib/text';
import { formatNumber, splitMinutes, formatPercent } from '@/lib/i18n/format-duration';
import {
  AreaChart,
  Button,
  Card,
  CardHead,
  CardLink,
  CardTitle,
  EmptyLine,
  HeroMedia,
  List,
  ProgressBar,
  Row,
  Ring,
  Sparkline,
} from '@/components/design';

const DASH = '—';

function useDashboard() {
  const [dashboard, setDashboard] = useState<HomeDashboardDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const inFlight = useRef(false);
  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const data = await apiClient.home.getDashboard();
      setDashboard(data);
      setCachedAt(wasServedFromCache('home.getDashboard') ? await readCacheAt(cacheKeyFor('home.getDashboard', [])) : null);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load the dashboard');
    } finally {
      inFlight.current = false;
      setIsLoading(false);
    }
  }, []);
  useEffect(() => {
    const task = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(task);
  }, [load]);
  return { dashboard, error, isLoading, cachedAt, reload: load };
}

/** "2h ago" in the reader's own language, from a timestamp. */
function relativeTime(iso: string, locale: string, now: Date): string {
  const minutes = Math.round((new Date(iso).getTime() - now.getTime()) / 60000);
  const formatter = new Intl.RelativeTimeFormat(`${locale === 'ar' ? 'ar-EG' : 'en-GB'}-u-nu-latn`, {
    numeric: 'auto',
    style: 'short',
    // Latin digits in both languages. The tag pins it and this option holds it
    // even where an engine honours the option but not the -u-nu- extension;
    // the cast is only because the TS lib has not typed this standard option.
    numberingSystem: 'latn',
  } as Intl.RelativeTimeFormatOptions & { numberingSystem: 'latn' });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour');
  return formatter.format(Math.round(hours / 24), 'day');
}

export default function HomePage() {
  const { t, locale } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const { dashboard, error, isLoading, cachedAt, reload } = useDashboard();

  const now = useMemo(() => new Date(), []);

  if (isLoading) {
    return (
      <div className="home">
        <div className="ui-skeleton hero" />
        <div className="home-grid">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((key) => (
            <div key={key} className="ui-skeleton" style={{ minHeight: 190 }} />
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

  const { receipt, overview, finance, projects, openTasks, notes, streak } = dashboard;
  const connected = dashboard as DashboardX;
  const homeBlocks = user?.preferences?.homeBlocks ?? null;
  const blockVisible = (key: string) => homeBlocks?.[key] !== false;
  const financeByCurrency = (connected.financeByCurrency ?? []).map((row) => ({
    currency: row.currency,
    income: (row as { income?: string; incomeTotal?: string }).income ?? (row as { incomeTotal?: string }).incomeTotal ?? '0',
    expense: (row as { expense?: string; expenseTotal?: string }).expense ?? (row as { expenseTotal?: string }).expenseTotal ?? '0',
    net: (row as { net?: string; netTotal?: string }).net ?? (row as { netTotal?: string }).netTotal ?? '0',
  }));
  // Something has to have happened for a verdict to be about anything: a
  // streak day, a closed task, a measured habit rate, or a goal that moved.
  const hasStreakOrHabits = streak.days > 0 || (overview.habitsCheckIns ?? 0) > 0;
  const hasAnythingToShow =
    streak.days > 0 ||
    receipt.closedCount > 0 ||
    overview.habitsAdherence !== null ||
    overview.goalsProgress !== null;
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
  // The greeting is drawn as two runs: the sentence around the name, comma
  // included, keeps the UI's own font, and the name keeps the script and font
  // it was written in. A name is never transliterated to fit a sentence.
  const nameSlot = '\u0000';
  const greetParts = t(greetingKey, { name: nameSlot }).split(nameSlot);
  const greetBefore = greetParts[0];
  const greetAfter = greetParts.length > 1 ? greetParts[1] : '';

  // The receipt's own subtitle is the day's name, not a second date format.
  // Every date in the interface is year/month/day (formatDate); a "Monday 21
  // December" here put two formats on one screen and made the English side
  // read as two different calendars.
  const dateLabel = new Intl.DateTimeFormat(`${locale === 'ar' ? 'ar-EG' : 'en-GB'}-u-nu-latn`, {
    weekday: 'long',
    timeZone: dashboard.timezone,
  }).format(now);

  const closed = receipt.closedCount;
  const total = receipt.totalCount;
  // A share of nothing is not zero percent: with no tasks in the day there is
  // no rate to print, so the figure is a dash and nothing draws an arc.
  const percent = total > 0 ? Math.round((closed / total) * 100) : null;
  const remainingMinutes = receipt.lines
    .filter((line) => !line.isDone)
    .reduce((sum, line) => sum + line.durationMinutes, 0);
  const lateCount = dashboard.overdueCount;

  // Money arrives as exact decimal strings; display them as-is, never float.
  const money = (value: string | null, currency: string) =>
    value === null ? DASH : `${value} ${currency}`;

  const deltaUp = finance.changePercentage !== null && finance.changePercentage >= 0;

  const quickActions = [
    { href: '/tasks?quickAdd=task', label: t('homeDash.newTask'), tone: 'blue', icon: <Check size={17} strokeWidth={2.2} /> },
    { href: '/habits?quickCheckIn=1', label: t('homeDash.checkInHabit'), tone: 'green', icon: <Flame size={17} strokeWidth={1.9} /> },
    { href: '/finances?quickAdd=expense', label: t('homeDash.newExpense'), tone: 'teal', icon: <Wallet size={17} strokeWidth={1.9} /> },
    { href: '/goals?quickAdd=goal', label: t('homeDash.newGoal'), tone: 'purple', icon: <Target20 /> },
    { href: '/projects?quickAdd=project', label: t('homeDash.newProject'), tone: 'teal', icon: <Folder size={17} strokeWidth={1.9} /> },
    { href: '/notes/new', label: t('homeDash.newNote'), tone: 'amber', icon: <StickyNote size={17} strokeWidth={1.9} /> },
  ] as const;

  return (
    <div className="home">
      {/* ------------------------------------------------------------- hero */}
      <section className="hero" aria-label={t('homeDash.greetingLabel')}>
        <HeroMedia desktop="/home/hero-desktop.png" mobile="/home/hero-mobile.png" />

        <div className="hero-body">
          <h1 className={`hero-greeting${locale === 'ar' ? '' : ' hero-greeting--latin'}`}>
            {greetBefore}
            {greetParts.length > 1 ? <span className="hero-name">{isolatedName}</span> : null}
            {greetAfter}
            <Hand className="hero-wave" size={26} strokeWidth={1.8} aria-hidden="true" />
          </h1>
          <p className="hero-sub">{t('homeDash.sub')}</p>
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

      <SmartCapture />

      {blockVisible('counts') && ((connected.inboxCount ?? 0) > 0 || (connected.organizeCount ?? 0) > 0) ? (
        <p className="cx-home-line">
          {(connected.inboxCount ?? 0) > 0 ? (
            <Link href="/inbox">{t('connected.home.inboxLine', { count: connected.inboxCount ?? 0 })}</Link>
          ) : null}
          {(connected.organizeCount ?? 0) > 0 ? (
            <Link href="/organize">{t('connected.home.organizeLine', { count: connected.organizeCount ?? 0 })}</Link>
          ) : null}
        </p>
      ) : null}

      <div className="home-grid">
        {/* ------------------------------------------------------ receipt */}
        <Card label={t('receipt.title')}>
          <CardHead>
            <CardTitle icon={<CalendarDays size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('receipt.title')}
            </CardTitle>
          </CardHead>

          <p className="home-receipt-date">{dateLabel}</p>
          {cachedAt ? <p className="mt-1 text-xs opacity-70">{t('offline.cachedData', { time: new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(cachedAt)) })}</p> : null}

          <div className="home-receipt-body">
            <div className="home-receipt-ring">
              {percent === null ? (
                <span className="home-receipt-tile home-receipt-tile-lg" aria-hidden="true">
                  {DASH}
                </span>
              ) : (
                <Ring
                  value={percent}
                  size={112}
                  stroke={11}
                  color="var(--home-ring-receipt)"
                  gradient={{ from: 'var(--home-ring-receipt-from)', to: 'var(--home-ring-receipt-to)' }}
                  label={`${formatPercent(percent, locale)}`}
                />
              )}
            </div>
            <div className="home-receipt-count">
              <span className="home-receipt-figure">
                {t('homeDash.ofTotal', {
                  closed: formatNumber(closed, locale),
                  total: formatNumber(total, locale),
                })}
              </span>
              <span className="home-receipt-figure-label">{t('homeDash.todaysPlan')}</span>
            </div>
          </div>

          {percent === null ? null : <ProgressBar value={percent} />}

          <div className="home-receipt-foot">
            <span className="ui-tile ui-tile--amber home-receipt-tile" aria-hidden="true">
              <Trophy size={16} strokeWidth={1.9} />
            </span>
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
          </div>
        </Card>

        {/* -------------------------------------------------------- rings */}
        <Card label={t('homeDash.overview')}>
          <CardHead>
            <CardTitle icon={<Flame size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.habits')}
            </CardTitle>
            <CardLink href="/habits">{t('homeDash.viewAll')}</CardLink>
          </CardHead>

          <div className="home-rings">
            <div className="home-ring-cell">
              {percent === null ? (
                <span className="home-ring-tile" aria-hidden="true">
                  <Check size={22} strokeWidth={1.9} />
                </span>
              ) : (
                <Ring value={percent} size={92} stroke={10} color="var(--home-ring-blue)">
                  <span className="ui-ring-icon" style={{ color: 'var(--home-ring-blue)' }}>
                    <Check size={20} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                </Ring>
              )}
              <span className="home-ring-label">{t('homeDash.ringTasks')}</span>
              <span className="home-ring-value">
                {percent === null ? DASH : formatPercent(percent, locale)}
              </span>
            </div>

            <div className="home-ring-cell">
              {overview.habitsAdherence === null ? (
                <span className="home-ring-tile" aria-hidden="true">
                  <Flame size={22} strokeWidth={1.9} />
                </span>
              ) : (
                <Ring
                  value={overview.habitsAdherence}
                  size={92}
                  stroke={10}
                  color="var(--home-ring-green)"
                >
                  <span className="ui-ring-icon" style={{ color: 'var(--home-ring-green)' }}>
                    <Flame size={20} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                </Ring>
              )}
              <span className="home-ring-label">{t('homeDash.ringHabits')}</span>
              <span className="home-ring-value">
                {overview.habitsAdherence === null
                  ? DASH
                  : `${formatPercent(overview.habitsAdherence, locale)}`}
              </span>
            </div>

            <div className="home-ring-cell">
              {overview.goalsProgress === null ? (
                <span className="home-ring-tile" aria-hidden="true">
                  <Target20 />
                </span>
              ) : (
                <Ring
                  value={overview.goalsProgress}
                  size={92}
                  stroke={10}
                  color="var(--home-ring-purple)"
                >
                  <span className="ui-ring-icon" style={{ color: 'var(--home-ring-purple)' }}>
                    <Target20 />
                  </span>
                </Ring>
              )}
              <span className="home-ring-label">{t('homeDash.ringGoals')}</span>
              <span className="home-ring-value">
                {overview.goalsProgress === null
                  ? DASH
                  : `${formatPercent(overview.goalsProgress, locale)}`}
              </span>
            </div>

            {/* Balance is an amount, not a share of anything, so it carries no
                ring: the same footprint, filled instead of tracked, so the row
                reads as three proportions and one figure rather than four
                proportions with one missing its arc. */}
            <div className="home-ring-cell">
              <span className="home-ring-tile" aria-hidden="true">
                <Wallet size={22} strokeWidth={1.9} />
              </span>
              <span className="home-ring-label">{t('homeDash.ringBalance')}</span>
              <span className="home-ring-value">
                {overview.balance === null ? (
                  DASH
                ) : (
                  <>
                    {overview.balance}
                    <span className="home-ring-unit"> {overview.balanceCurrency}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </Card>

        {/* ----------------------------------------------------- upcoming */}
        <Card label={t('homeDash.upcoming')}>
          <CardHead>
            <CardTitle icon={<CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.tasks')}
            </CardTitle>
            <CardLink href="/tasks">{t('homeDash.viewAll')}</CardLink>
          </CardHead>

          {openTasks.length === 0 ? (
            <EmptyLine>{t('homeDash.noTasks')}</EmptyLine>
          ) : (
            <ul className="home-tasks">
              {openTasks.slice(0, 3).map((task) => (
                <li key={task.id} className="home-task-row">
                  <span className="home-task-box" aria-hidden="true" />
                  <span className="home-task-main">
                    <Link className="home-task-title" href={`/tasks/${task.id}`}>{displayText(task.title)}</Link>
                    <span
                      className={`home-task-meta ${
                        task.isOverdue
                          ? 'home-task-meta--late'
                          : task.isDueToday
                            ? 'home-task-meta--today'
                            : 'home-task-meta--later'
                      }`}
                    >
                      {task.isOverdue
                        ? t('homeDash.overdue')
                        : task.isDueToday
                          ? t('homeDash.tasks')
                          : t('homeDash.upcoming')}
                      {task.dueTime ? ` · ${task.dueTime}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ------------------------------------------------------- streak
            A streak of nothing is not a streak, and a Check In button with no
            habits to check into is a call to action with nothing behind it. */}
        {hasStreakOrHabits ? (

        <section className="home-streak" aria-label={t('homeDash.streakTitle', { count: streak.days })}>
          <div className="home-streak-head">
            <Flame size={18} strokeWidth={2} aria-hidden="true" />
            <span className="home-streak-title">
              {t('homeDash.streakTitle', { count: streak.days })}
            </span>
          </div>
          <p className="home-streak-sub">{t('homeDash.streakHint')}</p>

          <div className="home-streak-chart">
            {streak.series.length >= 2 ? (
              <Sparkline series={streak.series} width={168} height={56} color="rgba(255,255,255,0.92)" />
            ) : null}
          </div>

          <Link className="home-streak-cta" href="/habits">
            <Check size={15} strokeWidth={2.6} aria-hidden="true" />
            {t('homeDash.streakCheckIn')}
          </Link>
        </section>
        ) : null}

        {/* ----------------------------------------------------- projects */}
        <Card label={t('homeDash.projects')}>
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
                      index === 1 ? 'ui-tile--purple' : index === 2 ? 'ui-tile--teal' : 'ui-tile--blue'
                    }`}
                  >
                    <Folder size={18} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div className="home-project-main">
                    <Link className="home-project-name" href={`/projects/${project.id}`}>{displayText(project.name)}</Link>
                    {project.progressPercentage === null ? null : (
                    <ProgressBar
                      value={project.progressPercentage}
                      color={
                        index % 3 === 1
                          ? 'var(--home-ring-purple)'
                          : index % 3 === 2
                            ? 'var(--home-ring-teal)'
                            : 'var(--home-accent)'
                      }
                    />
                    )}
                  </div>
                  <span className="home-project-pct">
                    {project.progressPercentage === null
                      ? DASH
                      : formatPercent(project.progressPercentage, locale)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ------------------------------------------------------ finance */}
        <Card label={t('homeDash.finance')}>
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
                {finance.net === null ? DASH : finance.net}
              </span>
              {/* A dash is not an amount, so it carries no currency. */}
              {finance.net === null ? null : (
                <span className="ui-figure-unit"> {finance.currency}</span>
              )}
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
                height={96}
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

        {/* -------------------------------------------------------- notes */}
        <Card label={t('homeDash.recentNotes')}>
          <CardHead>
            <CardTitle icon={<StickyNote size={17} strokeWidth={1.9} aria-hidden="true" />}>
              {t('homeDash.recentNotes')}
            </CardTitle>
            <CardLink href="/notes">{t('homeDash.viewAll')}</CardLink>
          </CardHead>

          {notes.length === 0 ? (
            <EmptyLine>{t('homeDash.noNotes')}</EmptyLine>
          ) : (
            <ul className="home-notes">
              {notes.map((note, index) => (
                <li key={note.id} className="home-note-row">
                  <span
                    className={`ui-tile ${
                      index === 1 ? 'ui-tile--purple' : index === 2 ? 'ui-tile--teal' : 'ui-tile--amber'
                    }`}
                  >
                    <StickyNote size={17} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <span className="home-note-main">
                    <Link className="home-note-title" href={`/notes/${note.id}`}>{displayText(note.title)}</Link>
                    <span className="home-note-meta">
                      {note.tag ? `${note.tag} · ${note.snippet}` : note.snippet}
                    </span>
                  </span>
                  <span className="home-note-time">{relativeTime(note.updatedAt, locale, now)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ------------------------------------------- connected: upcoming */}
        {blockVisible('upcoming') ? (
          <Card label={t('connected.home.upcoming')}>
            <CardHead>
              <CardTitle icon={<CalendarDays size={17} strokeWidth={1.9} aria-hidden="true" />}>
                {t('connected.home.upcoming')}
              </CardTitle>
              <CardLink href="/calendar">{t('homeDash.viewAll')}</CardLink>
            </CardHead>
            {(dashboard.upcoming ?? []).length === 0 ? (
              <EmptyLine>{t('connected.home.noUpcoming')}</EmptyLine>
            ) : (
              <List>
                {(dashboard.upcoming ?? []).slice(0, 5).map((item) => (
                  <Row
                    key={`${item.kind}-${item.id}`}
                    title={displayText(item.title)}
                    meta={
                      <>
                        <span>{t(`connected.entity.${item.kind.toLowerCase()}`)}</span>
                        <span>{formatDate(item.dueDate, locale)}</span>
                        {item.dueTime ? <span>{item.dueTime}</span> : null}
                      </>
                    }
                    onOpen={() => {
                      router.push(entityHref(item.kind.toLowerCase(), item.id));
                    }}
                  />
                ))}
              </List>
            )}
          </Card>
        ) : null}

        {/* ------------------------------------- connected: money by currency */}
        {blockVisible('financeByCurrency') ? (
          <Card label={t('connected.home.financeByCurrency')}>
            <CardHead>
              <CardTitle icon={<Wallet size={17} strokeWidth={1.9} aria-hidden="true" />}>
                {t('connected.home.financeByCurrency')}
              </CardTitle>
              <CardLink href="/finances">{t('homeDash.viewAll')}</CardLink>
            </CardHead>
            {financeByCurrency.length === 0 ? (
              <EmptyLine>{t('connected.home.noFinance')}</EmptyLine>
            ) : (
              financeByCurrency.map((row) => (
                <div key={row.currency} className="cx-spend-row">
                  <strong>{row.currency}</strong>
                  <span>
                    {t('connected.detail.income')}: <bdi className="cx-money cx-money--income">{row.income}</bdi>
                  </span>
                  <span>
                    {t('connected.detail.expense')}: <bdi className="cx-money cx-money--expense">{row.expense}</bdi>
                  </span>
                  <span>
                    {t('connected.detail.net')}: <bdi className="cx-money">{row.net}</bdi>
                  </span>
                </div>
              ))
            )}
          </Card>
        ) : null}

        {/* --------------------------------------- connected: recent activity */}
        {blockVisible('recentActivity') ? (
          <Card label={t('connected.home.recentActivity')}>
            <CardHead>
              <CardTitle icon={<CheckCircle2 size={17} strokeWidth={1.9} aria-hidden="true" />}>
                {t('connected.home.recentActivity')}
              </CardTitle>
            </CardHead>
            {(connected.recentActivity ?? []).length === 0 ? (
              <EmptyLine>{t('connected.home.noActivity')}</EmptyLine>
            ) : (
              <List>
                {(connected.recentActivity ?? []).slice(0, 5).map((item) => (
                  <Row
                    key={`${item.type}-${item.id}`}
                    title={displayText(item.title)}
                    meta={
                      <>
                        <span>{t(`connected.entity.${item.type}`) === `connected.entity.${item.type}` ? item.type : t(`connected.entity.${item.type}`)}</span>
                        <span>{relativeTime(item.updatedAt, locale, now)}</span>
                      </>
                    }
                    onOpen={() => {
                      router.push(entityHref(item.type, item.id));
                    }}
                  />
                ))}
              </List>
            )}
          </Card>
        ) : null}

        {/* ------------------------------------------------- quick actions */}
        <Card label={t('homeDash.quickActions')}>
          <CardHead>
            <CardTitle icon={<Plus size={17} strokeWidth={2.2} aria-hidden="true" />}>
              {t('homeDash.quickActions')}
            </CardTitle>
          </CardHead>

          <ul className="home-quick">
            {quickActions.map((action) => (
              <li key={action.href}>
                <Link className="home-quick-row" href={action.href}>
                  <span className={`ui-tile ui-tile--${action.tone}`}>{action.icon}</span>
                  <span className="home-quick-label">{action.label}</span>
                  <ChevronRight className="home-quick-chevron" size={16} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {/* --------------------------------------------------- motivation
            A verdict needs something behind it. With nothing done, no habit
            measured and no goal moving, "you're doing great" is the first
            thing a new account would read, and it would be describing
            nothing, so the card waits until there is something to describe. */}
        {hasAnythingToShow ? (
        <section className="home-motivate" aria-label={t('homeDash.motivateTitle')}>
          <HeroMedia desktop="/home/hero-desktop.png" mobile="/home/hero-mobile.png" />
          <div className="home-motivate-body">
            <p className="home-motivate-title">{t('homeDash.motivateTitle')}</p>
            <p className="home-motivate-sub">{t('homeDash.motivateSub')}</p>
          </div>
        </section>
        ) : null}
      </div>
    </div>
  );
}

/** The goals mark, drawn at the ring's own weight. */
function Target20() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}
