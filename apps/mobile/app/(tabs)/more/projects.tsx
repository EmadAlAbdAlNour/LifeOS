// Life OS Mobile — Projects
// Standards: FR-PROJ-001..007, apple-design, animate-expo

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, Alert } from 'react-native';
import {
  calculateProjectProgress,
  type ProjectDto,
  type ProjectMilestone,
  type ProjectStatus,
  type TaskDto,
} from '@lifeos/contracts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../src/theme';
import { useTranslation } from '../../../src/lib/i18n';
import { apiClient } from '../../../src/services/api';
import { formatDate } from '../../../src/lib/receipt-format';
import {
  Screen,
  PageHead,
  Card,
  CardHead,
  Row,
  Button,
  Pill,
  FilterRow,
  Progress,
  Sheet,
  Field,
  TextField,
  EmptyState,
  Loading,
  Figure,
} from '../../../src/components/design';
import { FolderKanban } from 'lucide-react-native';
import { enumLabel, PROJECT_STATUS_KEYS } from '../../../src/lib/enums';
import { emptyLink, projectDraftFrom, projectUpdateFrom, type LinkDraft, type ProjectDraft } from '../../../src/lib/edit-forms';
import { contextMeta } from '../../../src/lib/connected';
import { EntityPicker } from '../../../src/components/connected/EntityPicker';
import { AreaFilter, matchesArea, useAreas, type AreaFilterValue } from '../../../src/components/connected/bits';
import { useCacheStamp } from '../../../src/lib/use-cache-stamp';
import { CachedAt } from '../../../src/components/ui/CachedAt';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { useLocalSearchParams, useRouter } from 'expo-router';

type StatusFilter = 'ALL' | 'ACTIVE' | 'PLANNING' | 'COMPLETED';

export default function ProjectsScreen() {
  const router = useRouter();
  const { quickAdd, focus, open: openToken } = useLocalSearchParams<{ quickAdd?: string; focus?: string; open?: string }>();
  const quickAddHandled = useRef(false);
  const { home } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale, textAlign, rowDirection } = useTranslation();

  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const cachedAt = useCacheStamp('projects.list', projects);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const { areas } = useAreas();
  const [areaFilter, setAreaFilter] = useState<AreaFilterValue>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // A load that failed is not a list with nothing in it.
  const [loadFailed, setLoadFailed] = useState(false);

  // Create
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newStatus, setNewStatus] = useState<ProjectStatus>('PLANNING');
  const [newGoal, setNewGoal] = useState<LinkDraft>(emptyLink);
  const [newArea, setNewArea] = useState<LinkDraft>(emptyLink);
  const [formError, setFormError] = useState('');

  // The record's one editor: the milestones it owns, its fields, its status,
  // and the only place a project is deleted.
  const [editingProject, setEditingProject] = useState<ProjectDto | null>(null);
  const [editDraft, setEditDraft] = useState<ProjectDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [milestoneTitle, setMilestoneTitle] = useState('');

  // Open the project named by a weekly-review row. A fresh token lets the same
  // project be opened again after returning to the list.
  const focusOpened = useRef<string | null>(null);
  useEffect(() => {
    if (!focus || !openToken || focusOpened.current === openToken) return;
    const target = projects.find((project) => project.id === focus);
    if (!target) return;
    focusOpened.current = openToken;
    setEditingProject(target);
    setEditDraft(projectDraftFrom(target));
    setEditError('');
    setMilestoneTitle('');
  }, [focus, openToken, projects]);

  const loadData = useCallback(async () => {
    let failed = false;
    try {
      const [projRes, tasksRes] = await Promise.all([
        apiClient.projects.list({ limit: 100 }).catch(() => {
          failed = true;
          return [];
        }),
        apiClient.tasks.list().catch(() => []),
      ]);
      setProjects(projRes);
      setTasks(tasksRes);
      setLoadFailed(failed);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (quickAdd !== 'project') {
      quickAddHandled.current = false;
      return;
    }
    if (quickAddHandled.current) return;
    quickAddHandled.current = true;
    setCreateOpen(true);
    router.setParams({ quickAdd: undefined });
  }, [quickAdd, router]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  const handleCreateProject = async () => {
    if (!newName.trim()) {
      setFormError(t('common.required'));
      return;
    }
    setFormError('');
    try {
      await apiClient.projects.create({
        name: newName.trim(),
        description: newDescription.trim() || undefined,
        targetDate: newTargetDate.trim() || undefined,
        status: newStatus,
        goalId: newGoal.id,
        areaId: newArea.id,
      } as never);
      setNewName('');
      setNewDescription('');
      setNewTargetDate('');
      setNewGoal(emptyLink);
      setNewArea(emptyLink);
      setCreateOpen(false);
      loadData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const openProject = (project: ProjectDto) => {
    setEditingProject(project);
    setEditDraft(projectDraftFrom(project));
    setEditError('');
    setMilestoneTitle('');
  };

  const closeProject = () => {
    setEditingProject(null);
    setEditDraft(null);
    setEditError('');
    setMilestoneTitle('');
  };

  const handleAddMilestone = async () => {
    if (!editingProject || !milestoneTitle.trim()) return;
    try {
      await apiClient.projects.addMilestone(editingProject.id, {
        title: milestoneTitle.trim(),
      });
      setMilestoneTitle('');
      // Read the saved list back so the open sheet shows the milestone the
      // server actually stored, with its own id.
      const fresh = await apiClient.projects.list();
      setProjects(fresh);
      const updated = fresh.find((item) => item.id === editingProject.id);
      if (updated) setEditingProject(updated);
    } catch {
      // The field keeps what was typed; the same tap adds it again.
    }
  };

  const handleToggleMilestone = async (project: ProjectDto, milestone: ProjectMilestone) => {
    const nextCompleted = !milestone.isCompleted;

    // Tick optimistically so the counter and progress bar move at once, then
    // reload so the percentage uses the server's authoritative state.
    const apply = (p: ProjectDto): ProjectDto =>
      p.id === project.id
        ? {
            ...p,
            milestones: p.milestones.map((m) =>
              m.id === milestone.id ? { ...m, isCompleted: nextCompleted } : m
            ),
          }
        : p;

    setProjects((prev) => prev.map(apply));
    setEditingProject((current) => (current ? apply(current) : current));

    try {
      await apiClient.projects.updateMilestone(project.id, milestone.id, {
        isCompleted: nextCompleted,
      });
    } catch {
      // Ignored: the reload below restores the stored state.
    } finally {
      loadData();
    }
  };

  const handleSaveEdit = async () => {
    if (!editingProject || !editDraft) return;
    if (!editDraft.name.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.projects.update(editingProject.id, projectUpdateFrom(editDraft));
      closeProject();
      loadData();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const deleteProject = async (project: ProjectDto) => {
    try {
      await apiClient.projects.delete(project.id);
      setProjects((prev) => prev.filter((item) => item.id !== project.id));
      closeProject();
      loadData();
    } catch {
      Alert.alert(t('common.error'), t('common.retry'));
    }
  };

  const confirmDeleteProject = (project: ProjectDto) => {
    Alert.alert(t('projects.deleteProject'), t('projects.confirmDelete'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void deleteProject(project) },
    ]);
  };

  // The server already counts the project's tasks; the task list this screen
  // holds is only the page it loaded, so counting from it reported a project
  // as finished when most of its tasks were never in hand.
  const taskCountsOf = (project: ProjectDto): { done: number; total: number } => {
    if (project.taskCounts) {
      return { done: project.taskCounts.completed, total: project.taskCounts.total };
    }
    const linked = tasks.filter((task) => task.projectId === project.id);
    return { done: linked.filter((task) => task.status === 'DONE').length, total: linked.length };
  };

  const progressOfProject = (project: ProjectDto): number => {
    const { done, total } = taskCountsOf(project);
    return calculateProjectProgress(done, total, project.milestones);
  };

  const metaForProject = (project: ProjectDto): string => {
    const { done, total } = taskCountsOf(project);
    return [
      enumLabel(t, shownStatus(project), PROJECT_STATUS_KEYS),
      unmeasured(project) ? t('projects.noTasksYet') : t('projects.tasksDone', { done, total }),
      project.targetDate ? formatDate(project.targetDate, locale) : null,
      contextMeta(project),
    ]
      .filter(Boolean)
      .join(' · ');
  };

  // A project with nothing to count has no progress to report, and a finished
  // project is finished whatever its stored status still says.
  const unmeasured = (project: ProjectDto): boolean =>
    taskCountsOf(project).total === 0 && (project.milestones ?? []).length === 0;

  const shownStatus = (project: ProjectDto): string =>
    project.status === 'ACTIVE' && !unmeasured(project) && progressOfProject(project) === 100
      ? 'COMPLETED'
      : project.status;

  const filteredProjects = projects.filter(
    (project) =>
      matchesArea(project, areaFilter) &&
      (statusFilter === 'ALL' ? project.status !== 'ARCHIVED' : project.status === statusFilter)
  );

  // A focus card is a call to act, so it only takes a project with something to
  // measure: milestones or linked tasks. A project with neither would sit there
  // at 0 من 0 with an empty bar and nothing to do about it.
  const measurable = (project: ProjectDto): boolean =>
    project.milestones.length > 0 || taskCountsOf(project).total > 0;

  // One focus per screen: the active, measurable project whose target date is
  // nearest, and failing a date, the one furthest from done.
  const activeProjects = projects.filter((project) => project.status === 'ACTIVE' && measurable(project));
  const dated = activeProjects.filter((project) => project.targetDate);
  const focusProject =
    (dated.length
      ? dated.slice().sort((a, b) => String(a.targetDate).localeCompare(String(b.targetDate)))[0]
      : activeProjects.slice().sort((a, b) => progressOfProject(a) - progressOfProject(b))[0]) ?? null;
  const listProjects = filteredProjects.filter((project) => project.id !== focusProject?.id);

  return (
    <Screen>
      <ScreenHeader onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 + insets.bottom, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        <PageHead
          title={t('projects.title')}
          icon={<FolderKanban size={20} />}
          tone="warning"
          action={<Button tone="warning" label={t('projects.newProject')} onPress={() => setCreateOpen(true)} />}
        />
        <CachedAt cachedAt={cachedAt} style={{ color: home.textMuted, textAlign }} />

        <FilterRow>
          {(['ALL', 'ACTIVE', 'PLANNING', 'COMPLETED'] as const).map((value) => (
            <Pill
              key={value}
              label={
                value === 'ALL'
                  ? t('projects.allStatuses')
                  : value === 'ACTIVE'
                    ? t('status.active')
                    : value === 'PLANNING'
                      ? t('status.planning')
                      : t('status.completed')
              }
              active={statusFilter === value}
              onPress={() => setStatusFilter(value)}
            />
          ))}
        </FilterRow>

        <AreaFilter value={areaFilter} onChange={setAreaFilter} areas={areas} />

        {isLoading ? (
          <Loading />
        ) : loadFailed && projects.length === 0 ? (
          <Card>
            <EmptyState title={t('common.loadFailed')} description={t('common.loadFailedBody')} />
            <View style={{ marginTop: 12 }}>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void loadData()} />
            </View>
          </Card>
        ) : projects.length === 0 ? (
          <Card>
            <EmptyState title={t('projects.emptyTitle')} description={t('projects.emptyDescription')} />
            <View style={{ marginTop: 12 }}>
              <Button tone="warning" label={t('projects.newProject')} onPress={() => setCreateOpen(true)} />
            </View>
          </Card>
        ) : (
          <>
            {focusProject ? (
              <Card label={t('projects.focusLabel')}>
                <CardHead
                  title={dated.length ? t('projects.focusLabel') : t('projects.focusLabelNoDates')}
                  icon={<FolderKanban size={17} />}
                  tone="warning"
                />
                <Row
                  first
                  title={focusProject.name}
                  meta={metaForProject(focusProject)}
                  progress={unmeasured(focusProject) ? undefined : progressOfProject(focusProject)}
                  progressTone="warning"
                  onOpen={() => router.push(`/project/${focusProject.id}` as never)}
                />
                <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button tone="warning" label={t('projects.addMilestone')} onPress={() => openProject(focusProject)} />
                  </View>
                </View>
              </Card>
            ) : null}

            {filteredProjects.length === 0 ? (
              <Card>
                <EmptyState title={t('projects.emptyTitle')} description={t('projects.filterByStatus')} />
                <View style={{ marginTop: 12 }}>
                  <Button
                    label={t('common.all')}
                    variant="secondary"
                    onPress={() => setStatusFilter('ALL')}
                  />
                </View>
              </Card>
            ) : listProjects.length === 0 ? null : (
              <Card>
                <CardHead
                  title={t('projects.rowsHeading', { count: listProjects.length })}
                  icon={<FolderKanban size={17} />}
                  tone="warning"
                />
                {listProjects.map((project, index) => (
                  <Row
                    key={project.id}
                    first={index === 0}
                    title={project.name}
                    meta={metaForProject(project)}
                    progress={unmeasured(project) ? undefined : progressOfProject(project)}
                    progressTone="warning"
                    onOpen={() => router.push(`/project/${project.id}` as never)}
                  />
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>

      {/* create */}
      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('projects.newProject')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button label={t('common.cancel')} variant="secondary" onPress={() => setCreateOpen(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="warning" label={t('common.create')} onPress={() => void handleCreateProject()} />
            </View>
          </>
        }
      >
        <Field label={t('projects.projectName')}>
          <TextField value={newName} onChangeText={setNewName} placeholder={t('projects.placeholderName')} autoFocus />
        </Field>
        <Field label={t('projects.description')}>
          <TextField
            value={newDescription}
            onChangeText={setNewDescription}
            placeholder={t('projects.placeholderDescription')}
            multiline
          />
        </Field>
        <Field label={t('projects.targetDate')}>
          <TextField
            value={newTargetDate}
            onChangeText={setNewTargetDate}
            placeholder={t('common.datePlaceholder')}
          />
        </Field>
        <Field label={t('projects.status')}>
          <View style={{ flexDirection: rowDirection, gap: 8 }}>
            {(['PLANNING', 'ACTIVE', 'ON_HOLD'] as const).map((value) => (
              <Pill
                key={value}
                label={
                  value === 'PLANNING'
                    ? t('status.planning')
                    : value === 'ACTIVE'
                      ? t('status.active')
                      : t('status.onHold')
                }
                active={newStatus === value}
                onPress={() => setNewStatus(value)}
              />
            ))}
          </View>
        </Field>
        <EntityPicker label={t('connected.link.goal')} type="goal" value={newGoal} onChange={setNewGoal} />
        <EntityPicker label={t('connected.link.area')} type="area" value={newArea} onChange={setNewArea} />
        {formError ? <Text style={{ color: home.danger, fontSize: 12 }}>{formError}</Text> : null}
      </Sheet>

      {/* the record's editor */}
      <Sheet
        open={!!editingProject}
        onClose={closeProject}
        title={editingProject?.name ?? t('projects.editProject')}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <Button
                label={t('projects.deleteProject')}
                variant="danger"
                onPress={() => editingProject && confirmDeleteProject(editingProject)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button tone="warning" label={t('common.save')} disabled={isSavingEdit} onPress={() => void handleSaveEdit()} />
            </View>
          </>
        }
      >
        {editingProject ? (
          <>
            <View style={{ flexDirection: rowDirection, gap: 24 }}>
              <Figure
                label={t('projects.progress')}
                value={
                  unmeasured(editingProject)
                    ? '—'
                    : `${Math.round(progressOfProject(editingProject))}%`
                }
              />
              <Figure
                label={t('projects.linkedTasks')}
                value={`${taskCountsOf(editingProject).done} / ${taskCountsOf(editingProject).total}`}
              />
            </View>
            {unmeasured(editingProject) ? null : <Progress value={progressOfProject(editingProject)} />}

            <View style={{ gap: 2 }}>
              <Text style={{ color: home.textSecondary, fontSize: 12, fontWeight: '600', textAlign }}>
                {t('projects.milestones')}
              </Text>
              {editingProject.milestones.length === 0 ? (
                <Text style={{ color: home.textMuted, fontSize: 12, textAlign }}>
                  {t('projects.noMilestones')}
                </Text>
              ) : (
                editingProject.milestones.map((milestone) => (
                  <Pressable
                    key={milestone.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: milestone.isCompleted }}
                    accessibilityLabel={milestone.title}
                    onPress={() => void handleToggleMilestone(editingProject, milestone)}
                    style={{ flexDirection: rowDirection, alignItems: 'center', gap: 10, paddingVertical: 6 }}
                  >
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 5,
                        borderWidth: 1.5,
                        borderColor: milestone.isCompleted ? home.accent : home.textMuted,
                        backgroundColor: milestone.isCompleted ? home.accent : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {milestone.isCompleted ? (
                        <Text style={{ color: home.accentText, fontSize: 10 }}>✓</Text>
                      ) : null}
                    </View>
                    <Text
                      style={{
                        flex: 1,
                        color: milestone.isCompleted ? home.textMuted : home.textPrimary,
                        fontSize: 12.5,
                        textDecorationLine: milestone.isCompleted ? 'line-through' : 'none',
                        textAlign,
                      }}
                    >
                      {milestone.title}
                    </Text>
                  </Pressable>
                ))
              )}
              <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 6 }}>
                <View style={{ flex: 1 }}>
                  <TextField
                    value={milestoneTitle}
                    onChangeText={setMilestoneTitle}
                    placeholder={t('projects.placeholderMilestone')}
                  />
                </View>
                <Button
                  label={t('projects.addMilestone')}
                  variant="secondary"
                  disabled={!milestoneTitle.trim()}
                  onPress={() => void handleAddMilestone()}
                />
              </View>
            </View>

            {editDraft ? (
              <>
                <Field label={t('projects.projectName')}>
                  <TextField
                    value={editDraft.name}
                    onChangeText={(next) => setEditDraft({ ...editDraft, name: next })}
                  />
                </Field>
                <Field label={t('projects.description')}>
                  <TextField
                    value={editDraft.description}
                    onChangeText={(next) => setEditDraft({ ...editDraft, description: next })}
                    placeholder={t('projects.placeholderDescription')}
                    multiline
                  />
                </Field>
                <Field label={t('projects.targetDate')}>
                  <TextField
                    value={editDraft.targetDate}
                    onChangeText={(next) => setEditDraft({ ...editDraft, targetDate: next })}
                    placeholder={t('common.datePlaceholder')}
                  />
                </Field>
                <Field label={t('projects.status')}>
                  <View style={{ flexDirection: rowDirection, gap: 8 }}>
                    {(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'] as const).map((value) => (
                      <Pill
                        key={value}
                        label={
                          value === 'PLANNING'
                            ? t('status.planning')
                            : value === 'ACTIVE'
                              ? t('status.active')
                              : value === 'ON_HOLD'
                                ? t('status.onHold')
                                : t('status.completed')
                        }
                        active={editDraft.status === value}
                        onPress={() => setEditDraft({ ...editDraft, status: value as ProjectStatus })}
                      />
                    ))}
                  </View>
                </Field>
                <EntityPicker label={t('connected.link.goal')} type="goal" value={editDraft.goal} onChange={(goal) => setEditDraft({ ...editDraft, goal })} />
                <EntityPicker label={t('connected.link.area')} type="area" value={editDraft.area} onChange={(area) => setEditDraft({ ...editDraft, area })} />
                {editError ? <Text style={{ color: home.danger, fontSize: 12 }}>{editError}</Text> : null}
              </>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
