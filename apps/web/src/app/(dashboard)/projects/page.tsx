'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';
import { apiClient } from '@/lib/api';
import type { ProjectDto, ProjectMilestone, ProjectStatus, GoalDto } from '@lifeos/contracts';
import { formatDate } from '@/lib/i18n/format-date';
import { keepWordHyphens } from '@/lib/text';
import { formatPercent } from '@/lib/i18n/format-duration';
import { enumLabel, PROJECT_STATUS_KEYS } from '@/lib/i18n/enums';
import { calculateProjectProgress } from '@lifeos/contracts';
import {
  Button,
  Card,
  Check,
  EmptyLine,
  EmptyState,
  Field,
  FocusCard,
  List,
  Page,
  PageHead,
  Ring,
  Row,
  RowAction,
  FilterChip,
  SelectInput,
  Sheet,
  TextArea,
  TextInput,
} from '@/components/design';
import { FolderKanban } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { useRouter } from 'next/navigation';
import { EntityPicker } from '@/components/connected/entity-picker';
import { AreaFilterChips, ContextMeta } from '@/components/connected/shared';
import type { ProjectX } from '@/lib/connected';

export default function ProjectsPage() {
  const router = useRouter();
  const quickAddHandled = useRef(false);
  const editHandled = useRef(false);
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [areaFilter, setAreaFilter] = useState('');

  // Modals
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeProject, setActiveProject] = useState<ProjectDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Project Form
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>('ACTIVE');
  const [projectTargetDate, setProjectTargetDate] = useState('');
  const [projectGoalId, setProjectGoalId] = useState('');
  const [projectAreaId, setProjectAreaId] = useState('');

  // Milestone Form
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneTargetDate, setMilestoneTargetDate] = useState('');

  const fetchProjects = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {};
      if (statusFilter !== 'ALL') filter.status = statusFilter;
    if (areaFilter) filter.areaId = areaFilter;
      if (areaFilter) filter.areaId = areaFilter;

      const [projData, goalData] = await Promise.all([
        apiClient.projects.list(filter),
        apiClient.goals.list().catch(() => []),
      ]);

      setProjects(projData);
      setGoals(goalData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [statusFilter, areaFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {};
    if (statusFilter !== 'ALL') filter.status = statusFilter;
    if (areaFilter) filter.areaId = areaFilter;

    Promise.all([
      apiClient.projects.list(filter),
      apiClient.goals.list().catch(() => []),
    ])
      .then(([projData, goalData]) => {
        if (!active) return;
        setProjects(projData);
        setGoals(goalData);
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
  }, [statusFilter, areaFilter, t]);

  const openCreateProjectModal = useCallback(() => {
    setActiveProject(null);
    setProjectName('');
    setProjectDesc('');
    setProjectStatus('ACTIVE');
    setProjectTargetDate('');
    setProjectGoalId('');
    setProjectAreaId('');
    setIsProjectModalOpen(true);
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('quickAdd') !== 'project') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    openCreateProjectModal();
    url.searchParams.delete('quickAdd');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, openCreateProjectModal]);

  const openEditProjectModal = (project: ProjectDto) => {
    setActiveProject(project);
    setProjectName(project.name);
    setProjectDesc(project.description || '');
    setProjectStatus(project.status);
    setProjectTargetDate(project.targetDate ? project.targetDate.split('T')[0] : '');
    setProjectGoalId(project.goalId || '');
    setProjectAreaId((project as ProjectX).areaId || '');
    setIsProjectModalOpen(true);
  };

  // Opening the sheet named by ?edit= is this effect's job: one open per
  // deep link, guarded by editHandled.
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading || editHandled.current) return;
    const url = new URL(window.location.href);
    const editId = url.searchParams.get('edit');
    if (!editId) return;
    const found = projects.find((row) => row.id === editId);
    if (!found) return;
    editHandled.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link sheet open, guarded above
    openEditProjectModal(found);
    url.searchParams.delete('edit');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [isLoading, projects]);


  const openAddMilestoneModal = (project: ProjectDto) => {
    setActiveProject(project);
    setMilestoneTitle('');
    setMilestoneTargetDate('');
    setIsMilestoneModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    // A completion date that has already passed cannot be planned against.
    if (projectTargetDate && projectTargetDate < new Date().toISOString().slice(0, 10)) {
      showToast({ type: 'error', title: t('common.error'), message: t('projects.targetDatePast') });
      return;
    }

    setIsSubmitting(true);
    try {
      if (activeProject) {
        await apiClient.projects.update(activeProject.id, {
          name: projectName.trim(),
          description: projectDesc.trim() || null,
          status: projectStatus,
          targetDate: projectTargetDate || null,
          goalId: projectGoalId || null,
          areaId: projectAreaId || null,
        });
        showToast({ type: 'success', title: t('projects.updateSuccess') });
      } else {
        await apiClient.projects.create({
          name: projectName.trim(),
          description: projectDesc.trim() || null,
          status: projectStatus,
          targetDate: projectTargetDate || null,
          goalId: projectGoalId || null,
          areaId: projectAreaId || null,
        });
        showToast({ type: 'success', title: t('projects.createSuccess') });
      }

      setIsProjectModalOpen(false);
      fetchProjects();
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

  // Milestones had no control at all, so the counter could never move.
  const handleToggleMilestone = async (projectId: string, milestone: ProjectMilestone) => {
    try {
      await apiClient.projects.updateMilestone(projectId, milestone.id, {
        isCompleted: !milestone.isCompleted,
      });
      fetchProjects();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: t('common.error'),
        message: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !milestoneTitle.trim()) return;

    setIsSubmitting(true);
    try {
      await apiClient.projects.addMilestone(activeProject.id, {
        title: milestoneTitle.trim(),
        targetDate: milestoneTargetDate || null,
      });
      showToast({ type: 'success', title: t('projects.milestoneAdded') });
      setIsMilestoneModalOpen(false);
      fetchProjects();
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

  const handleDeleteProject = async () => {
    if (!activeProject) return;

    setIsSubmitting(true);
    try {
      await apiClient.projects.delete(activeProject.id);
      showToast({ type: 'success', title: t('projects.deleteSuccess') });
      setIsDeleteModalOpen(false);
      setActiveProject(null);
      fetchProjects();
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

  const progressOf = (project: (typeof projects)[number]): number =>
    calculateProjectProgress(
      project.taskCounts?.completed ?? 0,
      project.taskCounts?.total ?? 0,
      project.milestones
    );

  // A project with nothing to count has no progress to report: zero is not the
  // same as none done, so it shows a dash rather than «0%».
  const unmeasured = (project: (typeof projects)[number]): boolean =>
    (project.taskCounts?.total ?? 0) === 0 && (project.milestones ?? []).length === 0;

  // A finished project is finished whatever its stored status still says.
  const shownStatus = (project: (typeof projects)[number]): string =>
    project.status === 'ACTIVE' && !unmeasured(project) && progressOf(project) === 100
      ? 'COMPLETED'
      : project.status;

  // One focus per screen: the active project whose target date is nearest, and
  // failing a date, the one furthest from done. The list below is the rest.
  const activeProjects = projects.filter((project) => project.status === 'ACTIVE');
  const dated = activeProjects.filter((project) => project.targetDate);
  const focusProject =
    (dated.length
      ? [...dated].sort((a, b) => String(a.targetDate).localeCompare(String(b.targetDate)))[0]
      : [...activeProjects].sort((a, b) => progressOf(a) - progressOf(b))[0]) ?? null;
  const listProjects = projects.filter((project) => project.id !== focusProject?.id);

  return (
    <Page>
      <PageHead
        title={t('projects.title')}
        subtitle={t('projects.subtitle')}
        icon={<FolderKanban size={20} strokeWidth={1.9} aria-hidden="true" />}
        tone="warning"
      >
        <Button tone="warning" onClick={openCreateProjectModal}>+ {t('projects.create')}</Button>
      </PageHead>

      {/* One filter pattern on every list: a row of chips. */}
      <div className="ui-page-tools">
        {(
          [
            ['ALL', t('projects.allStatuses')],
            ...(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'] as const).map(
              (value) => [value, enumLabel(t, value, PROJECT_STATUS_KEYS)] as const
            ),
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} active={statusFilter === value} onClick={() => setStatusFilter(value)}>
            {label}
          </FilterChip>
        ))}
      </div>

      <AreaFilterChips value={areaFilter} onChange={setAreaFilter} />

      {focusProject ? (
        <FocusCard
          // The card sorts by nearest deadline when any project has one, and by
          // distance from done when none does. The title says which it is doing.
          label={dated.length ? t('projects.focusLabel') : t('projects.focusLabelNoDates')}
          title={keepWordHyphens(focusProject.name)}
          meta={
            <>
              <span>{enumLabel(t, shownStatus(focusProject), PROJECT_STATUS_KEYS)}</span>
              <span>
                {unmeasured(focusProject)
                  ? t('projects.noTasksYet')
                  : t('projects.tasksDone', {
                      done: focusProject.taskCounts?.completed ?? 0,
                      total: focusProject.taskCounts?.total ?? 0,
                    })}
              </span>
              {focusProject.targetDate ? <span>{formatDate(focusProject.targetDate, locale)}</span> : null}
            </>
          }
          onOpen={() => router.push(`/projects/${focusProject.id}`)}
          actions={
            <>
              <Button tone="warning" onClick={() => openAddMilestoneModal(focusProject)}>
                + {t('projects.addMilestone')}
              </Button>
              <RowAction onClick={() => openEditProjectModal(focusProject)}>{t('common.edit')}</RowAction>
            </>
          }
        >
          <div className="ui-metric ui-metric--ring">
            <Ring
              value={progressOf(focusProject)}
              size={68}
              stroke={7}
              color="var(--home-tile-amber-fg)"
            >
              <span className={unmeasured(focusProject) ? 'ui-ring-mid ui-ring-empty' : 'ui-ring-mid'}>
                {unmeasured(focusProject) ? '—' : formatPercent(progressOf(focusProject), locale)}
              </span>
            </Ring>
          </div>
          {/* The focused project is not in the list below, so its milestones
              have to stay reachable here or they could not be ticked at all. */}
          {(focusProject.milestones ?? []).length > 0 ? (
            <span className="ui-checklist">
              {(focusProject.milestones ?? []).map((milestone) => (
                <span key={milestone.id} className="ui-checklist-item">
                  <Check
                    checked={milestone.isCompleted}
                    label={milestone.title}
                    onChange={() => handleToggleMilestone(focusProject.id, milestone)}
                  />
                  <span dir="auto" className={milestone.isCompleted ? 'ui-row-title--done' : undefined}>
                    {milestone.title}
                  </span>
                </span>
              ))}
            </span>
          ) : null}
        </FocusCard>
      ) : null}

      {/* The card holds the rest of the list. When the focused project is the
          only one there is no list, so there is no card and no remark. */}
      {isLoading || error || projects.length === 0 || listProjects.length > 0 ? (
      <Card>
        {isLoading ? (
          <EmptyLine>{t('common.loading')}</EmptyLine>
        ) : error ? (
          <EmptyState
            title={t('common.error')}
            description={error}
            action={<Button onClick={fetchProjects}>{t('common.retry')}</Button>}
          />
        ) : projects.length === 0 ? (
          <EmptyState
            title={t('projects.emptyTitle')}
            description={t('projects.emptyDescription')}
            action={<Button tone="warning" onClick={openCreateProjectModal}>+ {t('projects.create')}</Button>}
          />
        ) : (
          <List>
            {listProjects.map((project) => {
              const totalTasks = project.taskCounts?.total || 0;
              const completedTasks = project.taskCounts?.completed || 0;
              const progress = progressOf(project);
              const milestones = project.milestones ?? [];
              const milestonesDone = milestones.filter((milestone) => milestone.isCompleted).length;

              return (
                <Row
                  key={project.id}
                  title={keepWordHyphens(project.name)}
                  meta={
                    <>
                      <span>{enumLabel(t, shownStatus(project), PROJECT_STATUS_KEYS)}</span>
                      <ContextMeta
                        goalName={(project as ProjectX).goal?.title ?? goals.find((goal) => goal.id === project.goalId)?.title ?? null}
                        area={(project as ProjectX).area}
                      />
                      <span>
                        {unmeasured(project)
                          ? t('projects.noTasksYet')
                          : t('projects.tasksDone', { done: completedTasks, total: totalTasks })}
                      </span>
                      {milestones.length > 0 ? (
                        <span>
                          {t('projects.milestonesDone', { done: milestonesDone, total: milestones.length })}
                        </span>
                      ) : null}
                      {project.targetDate ? <span>{formatDate(project.targetDate, locale)}</span> : null}
                      {/* The ring beside the row already says the rate; the
                          meta line says what the rate is made of. */}
                      {milestones.length > 0 ? (
                        <span className="ui-checklist">
                          {milestones.map((milestone) => (
                            <span key={milestone.id} className="ui-checklist-item">
                              <Check
                                checked={milestone.isCompleted}
                                label={milestone.title}
                                onChange={() => handleToggleMilestone(project.id, milestone)}
                              />
                              <span dir="auto" className={milestone.isCompleted ? 'ui-row-title--done' : undefined}>
                                {milestone.title}
                              </span>
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </>
                  }
                  side={
                    <Ring value={progress} size={44} stroke={5} color="var(--home-tile-amber-fg)">
                      <span className={unmeasured(project) ? 'ui-ring-mini ui-ring-empty' : 'ui-ring-mini'}>
                        {unmeasured(project) ? '—' : formatPercent(progress, locale)}
                      </span>
                    </Ring>
                  }
                  onOpen={() => router.push(`/projects/${project.id}`)}
                />
              );
            })}
          </List>
        )}
      </Card>
      ) : null}

      {/* Project Create/Edit Modal */}
      <Sheet
        open={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        title={activeProject ? t('projects.edit') : t('projects.create')}
        footer={
          <div className="ui-sheet-actions ui-sheet-actions--split">
            {activeProject ? (
              <span className="ui-sheet-actions-start">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setIsProjectModalOpen(false);
                    openAddMilestoneModal(activeProject);
                  }}
                >
                  + {t('projects.addMilestone')}
                </Button>
                <Button
                  variant="ghost"
                  className="ui-button--danger"
                  onClick={() => {
                    setIsProjectModalOpen(false);
                    setIsDeleteModalOpen(true);
                  }}
                >
                  {t('common.delete')}
                </Button>
              </span>
            ) : (
              <span />
            )}
            <span className="ui-sheet-actions-end">
              <Button variant="ghost" onClick={() => setIsProjectModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button form="project-sheet-form" type="submit" tone="warning" disabled={isSubmitting}>
                {t('common.save')}
              </Button>
            </span>
          </div>
        }
      >
        <form id="project-sheet-form" onSubmit={handleSaveProject} className="ui-form">
          <Field label={t('projects.name')} htmlFor="project-name-input">
            <TextInput
              id="project-name-input"
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field label={t('projects.description')} htmlFor="project-desc-input">
            <TextArea
              id="project-desc-input"
              value={projectDesc}
              onChange={(event) => setProjectDesc(event.target.value)}
              rows={3}
            />
          </Field>

          <div className="ui-form-grid">
            <Field label={t('projects.status')} htmlFor="project-status-select">
              <SelectInput
                id="project-status-select"
                value={projectStatus}
                onChange={(event) => setProjectStatus(event.target.value as ProjectStatus)}
                options={(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'] as const).map((value) => ({
                  value,
                  label: enumLabel(t, value, PROJECT_STATUS_KEYS),
                }))}
              />
            </Field>

            <Field label={t('projects.targetDate')} htmlFor="project-target-date">
              <TextInput
                id="project-target-date"
                type="date"
                value={projectTargetDate}
                onChange={(event) => setProjectTargetDate(event.target.value)}
              />
            </Field>
          </div>

          <div className="ui-form-grid">
            <Field label={t('projects.linkedGoal')}>
              <EntityPicker
                type="goal"
                value={projectGoalId || null}
                valueLabel={goals.find((goal) => goal.id === projectGoalId)?.title ?? null}
                label={t('projects.linkedGoal')}
                onChange={(id) => setProjectGoalId(id ?? '')}
              />
            </Field>
            <Field label={t('connected.area.label')}>
              <EntityPicker
                type="area"
                value={projectAreaId || null}
                label={t('connected.area.label')}
                onChange={(id) => setProjectAreaId(id ?? '')}
              />
            </Field>
          </div>

        </form>
      </Sheet>

      {/* Add Milestone Modal */}
      <Sheet
        open={isMilestoneModalOpen}
        onClose={() => setIsMilestoneModalOpen(false)}
        title={t('projects.addMilestone')}
        footer={
          <div className="ui-sheet-actions">
            <Button variant="ghost" onClick={() => setIsMilestoneModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button form="project-milestone-form" type="submit" tone="warning" disabled={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <form id="project-milestone-form" onSubmit={handleAddMilestone} className="ui-form">
          <Field label={t('projects.milestoneTitle')} htmlFor="milestone-title-input">
            <TextInput
              id="milestone-title-input"
              value={milestoneTitle}
              onChange={(event) => setMilestoneTitle(event.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field label={t('projects.targetDate')} htmlFor="milestone-target-date">
            <TextInput
              id="milestone-target-date"
              type="date"
              value={milestoneTargetDate}
              onChange={(event) => setMilestoneTargetDate(event.target.value)}
            />
          </Field>

        </form>
      </Sheet>

      {/* Delete Project Confirmation Modal */}
      <Sheet
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('projects.deleteConfirmTitle')}
      >
        <p className="ui-empty-desc">{t('projects.deleteConfirmDesc')}</p>
        <p className="ui-empty-desc">{t('projects.deleteDisassociateNotice')}</p>
        <div className="ui-sheet-actions">
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleDeleteProject} disabled={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Sheet>
    </Page>
  );
}
