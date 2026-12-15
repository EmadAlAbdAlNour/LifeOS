'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';
import { apiClient } from '@/lib/api';
import type { ProjectDto, ProjectMilestone, ProjectStatus, GoalDto } from '@lifeos/contracts';
import { formatDate } from '@/lib/i18n/format-date';
import { keepWordHyphens } from '@/lib/text';
import { enumLabel, PROJECT_STATUS_KEYS } from '@/lib/i18n/enums';
import { calculateProjectProgress } from '@lifeos/contracts';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { Calendar, CheckSquare, Flag } from 'lucide-react';

export default function ProjectsPage() {
  const { t, locale } = useTranslation();
  const { showToast } = useToast();

  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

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

  // Milestone Form
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneTargetDate, setMilestoneTargetDate] = useState('');

  const fetchProjects = useCallback(async () => {
    try {
      const filter: Record<string, string | number | boolean | undefined> = {};
      if (statusFilter !== 'ALL') filter.status = statusFilter;

      const [projData, goalData] = await Promise.all([
        apiClient.projects.list(filter),
        apiClient.goals.list().catch(() => []),
      ]);

      setProjects(projData);
      setGoals(goalData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [statusFilter, t]);

  useEffect(() => {
    let active = true;
    const filter: Record<string, string | number | boolean | undefined> = {};
    if (statusFilter !== 'ALL') filter.status = statusFilter;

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
  }, [statusFilter, t]);

  const openCreateProjectModal = () => {
    setActiveProject(null);
    setProjectName('');
    setProjectDesc('');
    setProjectStatus('ACTIVE');
    setProjectTargetDate('');
    setProjectGoalId('');
    setIsProjectModalOpen(true);
  };

  const openEditProjectModal = (project: ProjectDto) => {
    setActiveProject(project);
    setProjectName(project.name);
    setProjectDesc(project.description || '');
    setProjectStatus(project.status);
    setProjectTargetDate(project.targetDate ? project.targetDate.split('T')[0] : '');
    setProjectGoalId(project.goalId || '');
    setIsProjectModalOpen(true);
  };

  const openAddMilestoneModal = (project: ProjectDto) => {
    setActiveProject(project);
    setMilestoneTitle('');
    setMilestoneTargetDate('');
    setIsMilestoneModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    setIsSubmitting(true);
    try {
      if (activeProject) {
        await apiClient.projects.update(activeProject.id, {
          name: projectName.trim(),
          description: projectDesc.trim() || null,
          status: projectStatus,
          targetDate: projectTargetDate || null,
          goalId: projectGoalId || null,
        });
        showToast({ type: 'success', title: t('projects.updateSuccess') });
      } else {
        await apiClient.projects.create({
          name: projectName.trim(),
          description: projectDesc.trim() || null,
          status: projectStatus,
          targetDate: projectTargetDate || null,
          goalId: projectGoalId || null,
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

  return (
    <div className="receipt-page">
      <div className="receipt-page-inner" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 'var(--font-size-2xl)',
              fontWeight: 'var(--font-weight-bold)',
              letterSpacing: '-0.02em',
              color: 'var(--color-text-primary)',
            }}
          >
            {t('projects.title')}
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--space-1)',
            }}
          >
            {t('projects.subtitle')}
          </p>
        </div>

        <Button variant="primary" onClick={openCreateProjectModal}>
          + {t('projects.create')}
        </Button>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-4)',
            padding: 'var(--space-4)',
          }}
        >
          <div style={{ width: '220px' }}>
            <Select
              id="projects-status-filter"
              aria-label={t('projects.filterByStatus') || 'Filter by status'}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'ALL', label: t('projects.allStatuses') },
                ...(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'] as const).map((value) => ({
                  value,
                  label: enumLabel(t, value, PROJECT_STATUS_KEYS),
                })),
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {/* Projects Grid */}
      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-6)' }}>
          <Skeleton height="220px" />
          <Skeleton height="220px" />
        </div>
      ) : error ? (
        <EmptyState
          title={t('common.error')}
          description={error}
          action={
            <Button variant="primary" onClick={fetchProjects}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title={t('projects.emptyTitle')}
          description={t('projects.emptyDescription')}
          action={
            <Button variant="primary" onClick={openCreateProjectModal}>
              + {t('projects.create')}
            </Button>
          }
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 'var(--space-6)' }}>
          {projects.map((project) => {
            const totalTasks = project.taskCounts?.total || 0;
            const completedTasks = project.taskCounts?.completed || 0;
            const progress = calculateProjectProgress(
              completedTasks,
              totalTasks,
              project.milestones
            );

            return (
              <Card key={project.id} style={{ display: 'flex', flexDirection: 'column' }}>
                <CardHeader>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <CardTitle>{keepWordHyphens(project.name)}</CardTitle>
                      {project.targetDate && (
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 'var(--space-1)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={12} />
                          <span>{formatDate(project.targetDate, locale)}</span>
                        </div>
                      )}
                    </div>
                    <Badge
                      variant={
                        project.status === 'ACTIVE'
                          ? 'primary'
                          : project.status === 'COMPLETED'
                          ? 'success'
                          : 'neutral'
                      }
                      size="sm"
                    >
                      {enumLabel(t, project.status, PROJECT_STATUS_KEYS)}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {project.description && (
                    <p
                      dir="auto"
                      style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}
                    >
                      {project.description}
                    </p>
                  )}

                  {/* Dynamic Progress Indicator (FR-PROJ-005) */}
                  <div>
                    <ProgressBar
                      value={progress}
                      label={`${progress}%`}
                      showValueLabel
                      variant={progress === 100 ? 'success' : 'primary'}
                    />
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginTop: 'var(--space-2)',
                        fontSize: 'var(--font-size-xs)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckSquare size={12} />
                        <span>{completedTasks}/{totalTasks} {t('projects.tasks')}</span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Flag size={12} />
                        <span>{project.milestones ? project.milestones.filter((m) => m.isCompleted).length : 0}/
                        {project.milestones ? project.milestones.length : 0} {t('projects.milestones')}</span>
                      </span>
                    </div>
                  </div>

                  {/* Milestones List */}
                  {project.milestones && project.milestones.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-3)' }}>
                      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-medium)', color: 'var(--color-text-secondary)', display: 'block', marginBottom: 'var(--space-2)' }}>
                        {t('projects.milestones')}:
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                        {project.milestones.map((m) => (
                          <div
                            key={m.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: 'var(--font-size-xs)',
                              padding: 'var(--space-1) var(--space-2)',
                              backgroundColor: 'var(--color-bg-elevated)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          >
                            <label
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 'var(--space-2)',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={m.isCompleted}
                                onChange={() => handleToggleMilestone(project.id, m)}
                                aria-label={m.title}
                              />
                              <span style={{ textDecoration: m.isCompleted ? 'line-through' : 'none' }}>
                                {m.title}
                              </span>
                            </label>
                            {m.targetDate && (
                              <span style={{ color: 'var(--color-text-tertiary)' }}>
                                {formatDate(m.targetDate, locale)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 'auto',
                      paddingTop: 'var(--space-4)',
                      borderTop: '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <Button variant="ghost" size="sm" onClick={() => openAddMilestoneModal(project)}>
                      + {t('projects.addMilestone')}
                    </Button>
                    <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                      <Button variant="ghost" size="sm" onClick={() => openEditProjectModal(project)}>
                        {t('common.edit')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setActiveProject(project);
                          setIsDeleteModalOpen(true);
                        }}
                        style={{ color: 'var(--color-status-danger)' }}
                      >
                        {t('common.delete')}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Project Create/Edit Modal */}
      <Dialog
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        title={activeProject ? t('projects.edit') : t('projects.create')}
      >
        <form onSubmit={handleSaveProject} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="project-name-input"
            label={t('projects.name')}
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            required
            autoFocus
          />

          <div>
            <label
              htmlFor="project-desc-input"
              style={{
                display: 'block',
                fontSize: 'var(--font-size-sm)',
                fontWeight: 'var(--font-weight-medium)',
                marginBottom: 'var(--space-1)',
                color: 'var(--color-text-primary)',
              }}
            >
              {t('projects.description')}
            </label>
            <textarea
              id="project-desc-input"
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
              rows={3}
              style={{
                width: '100%',
                padding: 'var(--space-2) var(--space-3)',
                backgroundColor: 'var(--color-bg-surface)',
                border: '1px solid var(--color-border-subtle)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-text-primary)',
                fontSize: 'var(--font-size-sm)',
                fontFamily: 'inherit',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <Select
              id="project-status-select"
              label={t('projects.status')}
              value={projectStatus}
              onChange={(e) => setProjectStatus(e.target.value as ProjectStatus)}
              options={(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'] as const).map(
                (value) => ({ value, label: enumLabel(t, value, PROJECT_STATUS_KEYS) })
              )}
            />

            <Input
              id="project-target-date"
              type="date"
              label={t('projects.targetDate')}
              value={projectTargetDate}
              onChange={(e) => setProjectTargetDate(e.target.value)}
            />
          </div>

          <Select
            id="project-goal-select"
            label={t('projects.linkedGoal')}
            value={projectGoalId}
            onChange={(e) => setProjectGoalId(e.target.value)}
            options={[
              { value: '', label: t('tasks.none') },
              ...goals.map((g) => ({ value: g.id, label: g.title })),
            ]}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsProjectModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Milestone Modal */}
      <Dialog
        isOpen={isMilestoneModalOpen}
        onClose={() => setIsMilestoneModalOpen(false)}
        title={t('projects.addMilestone')}
      >
        <form onSubmit={handleAddMilestone} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Input
            id="milestone-title-input"
            label={t('projects.milestoneTitle')}
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
            required
            autoFocus
          />

          <Input
            id="milestone-target-date"
            type="date"
            label={t('projects.targetDate')}
            value={milestoneTargetDate}
            onChange={(e) => setMilestoneTargetDate(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <Button type="button" variant="ghost" onClick={() => setIsMilestoneModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Project Confirmation Modal */}
      <Dialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={t('projects.deleteConfirmTitle')}
      >
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-4)' }}>
          {t('projects.deleteConfirmDesc')}
        </p>
        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)', marginBottom: 'var(--space-6)' }}>
          {t('projects.deleteDisassociateNotice')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={handleDeleteProject} isLoading={isSubmitting}>
            {t('common.delete')}
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
}
