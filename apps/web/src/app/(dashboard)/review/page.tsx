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
import { formatNumber } from '@/lib/i18n/format-duration';
import { formatDate } from '@/lib/i18n/format-date';
import { apiClient } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { ChevronRight, ChevronLeft } from 'lucide-react';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export default function WeeklyReviewPage() {
  const { t, locale, isRtl } = useTranslation();
  const { showToast } = useToast();
  const router = useRouter();

  const [review, setReview] = useState<WeeklyReviewDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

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
    let active = true;
    apiClient.review
      .getWeekly()
      .then((data) => {
        if (active) {
          setReview(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : t('review.error'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [t]);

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
      <div className="review-page">
        <div className="review-page-inner">
          <div className="review-skeleton" />
        </div>
      </div>
    );
  }

  if (error || !review) {
    return (
      <div className="review-page">
        <div className="review-page-inner">
          <p className="review-empty">{error ?? t('review.error')}</p>
          <button type="button" className="receipt-primary-link" onClick={() => void load()}>
            {t('review.retry')}
          </button>
        </div>
      </div>
    );
  }

  const stalledProjects = review.projects.filter((project) => project.isStalled);
  const rate = review.actual.planned > 0 ? Math.round((review.actual.done / review.actual.planned) * 100) : 0;
  const currentDay = review.days.find((day) => day.completedCount >= 0 && day.date === new Date().toISOString().slice(0, 10));

  return (
    <div className="review-page">
      <div className="review-page-inner">
        <div className="review-head">
          <div>
            <h1 className="review-title">{t('review.title')}</h1>
            <p className="review-subtitle">
              {t('review.subtitle', {
                start: formatDate(review.weekStart, locale),
                end: formatDate(review.weekEnd, locale),
                closed: review.daysClosed,
                total: review.daysInWeek,
              })}
            </p>
          </div>
          {/* The week is the context for everything under it, so it sits on its
              own line across the content instead of in the opposite corner from
              its own heading. It is a read-out of the week, not a picker: the
              API serves the current week only. */}
          <div className="review-week-row">
            <ol className="review-week-strip" aria-label={t('review.title')}>
              {review.days.map((day) => (
                <li
                  key={day.date}
                  className="review-week-day"
                  data-current={currentDay?.date === day.date}
                >
                  <div className="review-week-day-name">{weekdayLabel(day.dayOfWeek)}</div>
                  <div
                    className="review-week-day-count"
                    data-zero={day.completedCount === 0}
                  >
                    {formatNumber(day.completedCount, locale)}
                  </div>
                </li>
              ))}
            </ol>
            <button
              type="button"
              className="review-back"
              aria-label={t('review.back')}
              onClick={() => {
                // A deep link has no history to go back to; send it home instead
                // of leaving the app.
                if (typeof window !== 'undefined' && window.history.length > 1) {
                  router.back();
                } else {
                  router.push('/');
                }
              }}
            >
              {isRtl ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
            </button>
          </div>
        </div>

        <div className="review-layout">
          <section className="review-area-actual" aria-labelledby="review-actual-heading">
            <div className="review-section-title">
              <h2 id="review-actual-heading" className="review-section-heading">
                {t('review.actual')}
              </h2>
            </div>
            <div className="review-actual-card">
              <div className="review-actual-cell">
                <div className="review-actual-value receipt-numeric">{formatNumber(review.actual.planned, locale)}</div>
                <div className="review-actual-label">{t('review.planned')}</div>
              </div>
              <div className="review-actual-cell">
                <div className="review-actual-value receipt-numeric" data-tone="done">
                  {formatNumber(review.actual.done, locale)}
                </div>
                <div className="review-actual-label">{t('review.done')}</div>
              </div>
              <div className="review-actual-cell">
                <div className="review-actual-value receipt-numeric" data-tone="late">
                  {formatNumber(review.actual.late, locale)}
                </div>
                <div className="review-actual-label">{t('review.late')}</div>
              </div>
            </div>
          </section>

          <section className="review-area-projects" aria-labelledby="review-projects-heading">
            <div className="review-paper">
              <div className="review-paper-head">
                <h2 id="review-projects-heading" className="review-paper-title">
                  {t('review.movement')}
                </h2>
                <span className="review-paper-hint">{t('review.movementHint')}</span>
              </div>

              {review.projects.length === 0 ? (
                <p className="review-empty">{t('review.noProjects')}</p>
              ) : (
                review.projects.map((project) => (
                  <div
                    key={project.id}
                    className="review-project"
                    data-stalled={project.isStalled}
                    data-testid={`review-project-${project.id}`}
                  >
                    <div className="review-project-head">
                      <span className="review-project-name">{project.name}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        {project.isStalled ? (
                          <span className="review-stalled-chip">
                            {t('review.stalled', { days: project.stallDays })}
                          </span>
                        ) : null}
                        <span className="review-project-ratio receipt-numeric">
                          {t('review.doneOfPlanned', { done: project.done, planned: project.planned })}
                        </span>
                      </span>
                    </div>
                    <div
                      className="review-project-bar"
                      role="progressbar"
                      aria-valuenow={project.progressPercentage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={project.name}
                    >
                      <div
                        className="review-project-bar-fill"
                        style={{ width: `${project.progressPercentage}%` }}
                      />
                    </div>
                    {project.isStalled ? (
                      <div className="review-project-actions">
                        <button
                          type="button"
                          className="review-project-action"
                          data-variant="primary"
                          disabled={busyProjectId === project.id}
                          onClick={() => void setProjectStatus(project, 'ARCHIVED')}
                        >
                          {t('review.archive')}
                        </button>
                        <button
                          type="button"
                          className="review-project-action"
                          disabled={busyProjectId === project.id}
                          onClick={() => void setProjectStatus(project, 'DROPPED')}
                        >
                          {t('review.drop')}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </section>

          <div className="review-area-side" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
            <section aria-labelledby="review-slipped-heading">
              <div className="review-section-title">
                <h2 id="review-slipped-heading" className="review-section-heading" style={{ fontSize: 'var(--font-size-lg)' }}>
                  {t('review.slipped')}
                </h2>
                <span className="review-section-count">
                  {t('review.slippedCount', { count: review.slipped.length })}
                </span>
              </div>
              {review.slipped.length === 0 ? (
                <p className="review-empty">{t('review.noSlipped')}</p>
              ) : (
                <ul className="review-list">
                  {review.slipped.map((item: SlippedItemDto) => (
                    <li key={item.id} className="review-list-row" data-testid={`review-slip-${item.id}`}>
                      <div>
                        <div className="review-list-title">{item.title}</div>
                        {item.projectName ? <div className="review-list-meta">{item.projectName}</div> : null}
                      </div>
                      <span className="review-slip-count">
                        {item.slipCount === 2
                          ? t('review.slipTwice')
                          : t('review.slipTimes', { count: item.slipCount })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="review-next-heading">
              <div className="review-section-title">
                <h2 id="review-next-heading" className="review-section-heading" style={{ fontSize: 'var(--font-size-lg)' }}>
                  {t('review.nextWeek', { count: review.nextWeek.length })}
                </h2>
                <span className="review-section-count">
                  {t('review.nextWeekRange', {
                    start: formatDate(addDays(review.weekEnd, 1), locale),
                    end: formatDate(addDays(review.weekEnd, 7), locale),
                  })}
                </span>
              </div>
              {review.nextWeek.length === 0 ? (
                <p className="review-empty">{t('review.noNextWeek')}</p>
              ) : (
                <ul className="review-list">
                  {review.nextWeek.map((item) => (
                    <li key={item.taskId} className="review-next-item" data-testid={`review-next-${item.rank}`}>
                      <span className="review-next-rank">{item.rank}</span>
                      <div>
                        <div className="review-next-title">{item.title}</div>
                        <div className="review-next-meta">
                          {weekdayLabel(item.dayOfWeek)} · {item.startTime}
                          {item.projectName ? ` · ${item.projectName}` : ''}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {stalledProjects.length === 0 ? (
              <p className="review-empty">{t('review.noStalled')}</p>
            ) : null}
          </div>

          <section className="review-area-rate" aria-labelledby="review-rate-heading">
            <div className="review-rate-card">
              <div className="review-rate-value receipt-numeric">{formatNumber(rate, locale)}%</div>
              <div className="review-rate-body">
                <ol className="review-rate-segments" aria-hidden="true">
                  {review.days.map((day) => (
                    <li
                      key={day.date}
                      className="review-rate-segment"
                      data-active={day.completedCount > 0}
                    />
                  ))}
                </ol>
                <p id="review-rate-heading" className="review-rate-caption">
                  {t('review.weekRate', { rate })}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function addDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}
