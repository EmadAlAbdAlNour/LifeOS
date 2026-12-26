'use client';

// Life OS — Weekly review: "كشف الأسبوع" (design direction A)
// Standards: FR-HOME-006, FR-PROJ-005, NFR-A11Y-002
//
// Four questions, all answered from real data: what actually got done, what
// slipped more than once, which project stopped moving, and the three items
// that carry next week. The API computes every number; this screen only
// presents it.

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ProjectMovementDto, SlippedItemDto, WeeklyReviewDto } from '@lifeos/contracts';
import { useTranslation } from '@/lib/i18n';
import {  formatNumber, formatPercent } from '@/lib/i18n/format-duration';
import { formatDate } from '@/lib/i18n/format-date';
import { apiClient } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  Chip,
  EmptyLine,
  List,
  Page,
  PageHead,
  Ring,
  Row,
  RowAction,
} from '@/components/design';
import { ArrowLeft, ArrowLeftRight, CalendarCheck, CalendarPlus, CalendarRange, Percent, RotateCcw, Sparkles } from 'lucide-react';
import { connectedApi } from '@/lib/connected';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function WeeklyReviewPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();
  const router = useRouter();

  const [review, setReview] = useState<WeeklyReviewDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);
  const [organizeCount, setOrganizeCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    connectedApi.organize
      .suggestions()
      .then((res) => {
        if (active) setOrganizeCount(res.total ?? 0);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await apiClient.review.getWeekly();
      setReview(data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('review.error'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    // Use the same loader as retry and post-mutation refresh. The previous
    // inline request duplicated this call on every mount.
    // Defer loading so state updates happen outside the effect's synchronous body.
    void Promise.resolve().then(() => load());
  }, [load]);

  const setProjectStatus = async (project: ProjectMovementDto, status: 'ARCHIVED' | 'DROPPED') => {
    setBusyProjectId(project.id);
    try {
      await apiClient.projects.update(project.id, { status });
      showToast({
        type: 'success',
        title: status === 'DROPPED' ? t('review.dropSuccess') : t('review.archiveSuccess'),
      });
      await load();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyProjectId(null);
    }
  };

  const weekdayLabel = (dayOfWeek: number) => t(`enums.weekday.${WEEKDAY_KEYS[dayOfWeek]}`);

  if (isLoading) {
    return (
      <Page>
        <PageHead title={t('review.title')} />
        <Card>
          <EmptyLine>{t('common.loading')}</EmptyLine>
        </Card>
      </Page>
    );
  }

  if (error || !review) {
    return (
      <Page>
        <PageHead title={t('review.title')} />
        <Card>
          <EmptyLine>{error ?? t('review.error')}</EmptyLine>
          <div className="ui-sheet-actions">
            <Button onClick={() => void load()}>{t('review.retry')}</Button>
          </div>
        </Card>
      </Page>
    );
  }

  const stalledProjects = review.projects.filter((project) => project.isStalled);
  // Nothing planned is no rate at all: the week's figure is a dash, not 0%.
  const rate =
    review.actual.planned > 0 ? Math.round((review.actual.done / review.actual.planned) * 100) : null;
  const currentDay = review.days.find((day) => day.date === localDateKey());

  return (
    <Page>
      <PageHead
        title={t('review.title')}
        icon={<CalendarRange size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="purple"
      >
        <RowAction
          onClick={() => {
            // A deep link has no history to go back to; send it home instead of
            // leaving the app.
            if (typeof window !== 'undefined' && window.history.length > 1) {
              router.back();
            } else {
              router.push('/');
            }
          }}
        >
          <ArrowLeft className="ui-arrow" size={14} aria-hidden="true" />
          {t('review.back')}
        </RowAction>
      </PageHead>

      <p className="ui-page-sub">
        {t('review.subtitle', {
          start: formatDate(review.weekStart, locale),
          end: formatDate(review.weekEnd, locale),
          closed: review.daysClosed,
          total: review.daysInWeek,
        })}
      </p>

      <div className="ui-review-top">
        <Card>
          <CardHead>
            <CardTitle icon={<CalendarCheck size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">
              {t('review.actual')}
            </CardTitle>
          </CardHead>
          <div className="ui-stat-row">
            <div className="ui-stat">
              <span className="ui-figure">{formatNumber(review.actual.planned, locale)}</span>
              <span className="ui-stat-label">{t('review.planned')}</span>
            </div>
            <div className="ui-stat">
              <span className="ui-figure">{formatNumber(review.actual.done, locale)}</span>
              <span className="ui-stat-label">{t('review.done')}</span>
            </div>
            <div className="ui-stat">
              <span className="ui-figure ui-figure--late">{formatNumber(review.actual.late, locale)}</span>
              <span className="ui-stat-label">{t('review.late')}</span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHead>
            <CardTitle icon={<Percent size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">
              {rate === null ? t('review.weekRateNone') : t('review.weekRate', { rate })}
            </CardTitle>
          </CardHead>
          <div className="ui-review-rate">
            {rate === null ? (
              <span className="ui-review-rate-tile">—</span>
            ) : (
              <Ring value={rate} size={116} color="var(--home-ring-blue)">
                <span className="ui-ring-value">{formatPercent(rate, locale)}</span>
              </Ring>
            )}
            <ol className="ui-week" aria-label={t('review.title')}>
              {review.days.map((day) => (
                <li
                  key={day.date}
                  className="ui-week-day"
                  data-current={currentDay?.date === day.date || undefined}
                  data-zero={day.completedCount === 0 || undefined}
                >
                  <span className="ui-week-name">{weekdayLabel(day.dayOfWeek)}</span>
                  <span className="ui-week-count">{formatNumber(day.completedCount, locale)}</span>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      </div>

      <Card>
        <CardHead>
          <CardTitle icon={<ArrowLeftRight size={17} strokeWidth={1.9} aria-hidden="true" />} tone="accent">
            {t('review.movement')}
          </CardTitle>
          <span className="ui-card-hint">{t('review.movementHint')}</span>
        </CardHead>
        {review.projects.length === 0 ? (
          <EmptyLine>{t('review.noProjects')}</EmptyLine>
        ) : (
          <div className="ui-meter-list">
            {review.projects.map((project) => (
              <div key={project.id} className="ui-meter-item" data-testid={`review-project-${project.id}`}>
                <div className="ui-meter-head">
                  <span className="ui-meter-name">{project.name}</span>
                  {/* A project with nothing planned cannot have stalled: the
                      card already says so, and a duration would measure
                      nothing. */}
                  {project.isStalled && project.planned > 0 ? (
                    <Chip tone="late">{t('review.stalled', { days: project.stallDays })}</Chip>
                  ) : null}
                  <span className="ui-meter-ratio">
                    {project.planned > 0
                      ? t('review.doneOfPlanned', { done: project.done, planned: project.planned })
                      : t('review.nothingPlanned')}
                  </span>
                </div>
                <div
                  className="ui-meter"
                  role="progressbar"
                  aria-valuenow={project.progressPercentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={project.name}
                >
                  <div className="ui-meter-fill" style={{ width: `${project.progressPercentage}%` }} />
                </div>
                {project.isStalled ? (
                  <div className="ui-meter-actions">
                    <Button
                      variant="ghost"
                      onClick={() => void setProjectStatus(project, 'ARCHIVED')}
                      disabled={busyProjectId === project.id}
                    >
                      {t('review.archive')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="ui-button--danger"
                      onClick={() => void setProjectStatus(project, 'DROPPED')}
                      disabled={busyProjectId === project.id}
                    >
                      {t('review.drop')}
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
            {review.unassigned ? (
              <div className="ui-meter-item" data-testid="review-project-unassigned">
                <div className="ui-meter-head">
                  <span className="ui-meter-name">{t('review.noProject')}</span>
                  <span className="ui-meter-ratio">
                    {review.unassigned.planned > 0
                      ? t('review.doneOfPlanned', {
                          done: review.unassigned.done,
                          planned: review.unassigned.planned,
                        })
                      : t('review.nothingPlanned')}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </Card>

      <div className="ui-review-split">
        <Card>
          <CardHead>
            <CardTitle icon={<RotateCcw size={17} strokeWidth={1.9} aria-hidden="true" />} tone="warning">
              {t('review.slipped')}
            </CardTitle>
            <span className="ui-card-hint">{t('review.slippedCount', { count: review.slipped.length })}</span>
          </CardHead>
          {review.slipped.length === 0 ? (
            <EmptyLine>{t('review.noSlipped')}</EmptyLine>
          ) : (
            <List>
              {review.slipped.map((item: SlippedItemDto) => (
                <Row
                  key={item.id}
                  title={item.title}
                  meta={item.projectName ? <span>{item.projectName}</span> : null}
                  side={
                    <Chip tone="late">
                      {item.slipCount === 2
                        ? t('review.slipTwice')
                        : t('review.slipTimes', { count: item.slipCount })}
                    </Chip>
                  }
                />
              ))}
            </List>
          )}
        </Card>

        <Card>
          <CardHead>
            <CardTitle icon={<CalendarPlus size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">
              {t('review.nextWeek', { count: review.nextWeek.length })}
            </CardTitle>
            <span className="ui-card-hint">
              {t('review.nextWeekRange', {
                start: formatDate(review.nextWeekStart, locale),
                end: formatDate(review.nextWeekEnd, locale),
              })}
            </span>
          </CardHead>
          {review.nextWeek.length === 0 ? (
            <EmptyLine>{t('review.noNextWeek')}</EmptyLine>
          ) : (
            <List>
              {review.nextWeek.map((item) => (
                <Row
                  key={item.taskId}
                  check={<span className="ui-rank">{item.rank}</span>}
                  title={item.title}
                  meta={
                    <span>
                      {weekdayLabel(item.dayOfWeek)} · {item.startTime}
                      {item.projectName ? ` · ${item.projectName}` : ''}
                    </span>
                  }
                />
              ))}
            </List>
          )}
        </Card>
      </div>

      {/* A week with no projects moved nothing and stopped nothing; saying
          every project moved would be a claim about a set that is empty. */}
      {stalledProjects.length === 0 && review.projects.length > 0 ? (
        <p className="ui-page-sub">{t('review.noStalled')}</p>
      ) : null}

      <Card label={t('connected.organize.sectionTitle')}>
        <CardHead>
          <CardTitle icon={<Sparkles size={17} strokeWidth={1.9} aria-hidden="true" />} tone="purple">
            {t('connected.organize.sectionTitle')}
            {organizeCount !== null ? ` · ${organizeCount}` : ''}
          </CardTitle>
        </CardHead>
        <p className="ui-empty-desc">{t('connected.organize.sectionBody')}</p>
        <Button variant="ghost" href="/organize">
          {t('connected.organize.view')}
        </Button>
      </Card>
    </Page>
  );
}
