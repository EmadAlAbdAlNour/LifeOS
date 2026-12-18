// Life OS Mobile — Projects View
// Standards: FR-PROJ-001..007, apple-design, animate-expo

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  calculateProjectProgress,
  type ProjectDto,
  type ProjectMilestone,
  type ProjectStatus,
  type TaskDto,
} from '@lifeos/contracts';
import { useTheme } from '../src/theme';
import { useTranslation } from '../src/lib/i18n';
import { apiClient } from '../src/services/api';
import { Card } from '../src/components/ui/Card';
import { FocusCard } from '../src/components/ui/FocusCard';
import { formatDate } from '../src/lib/receipt-format';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { ProgressBar } from '../src/components/ui/ProgressBar';
import { EmptyState } from '../src/components/ui/EmptyState';
import { LoadError } from '../src/components/ui/LoadError';
import { Modal } from '../src/components/ui/Modal';
import { ActionSheet, RowMenuButton, type SheetAction } from '../src/components/ui/ActionSheet';
import { Icon } from '../src/components/ui/Icon';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { enumLabel, PROJECT_STATUS_KEYS } from '../src/lib/enums';
import { projectDraftFrom, projectUpdateFrom, type ProjectDraft } from '../src/lib/edit-forms';

export default function ProjectsScreen() {
  const { colors, spacing, radii } = useTheme();
  const { t, locale, textAlign, rowDirection, isRTL } = useTranslation();

  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PLANNING' | 'COMPLETED'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // New Project modal state
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newStatus, setNewStatus] = useState<ProjectStatus>('PLANNING');
  const [formError, setFormError] = useState('');

  // Edit & delete behind the card's menu
  const [sheetProject, setSheetProject] = useState<ProjectDto | null>(null);
  const [editingProject, setEditingProject] = useState<ProjectDto | null>(null);
  const [editDraft, setEditDraft] = useState<ProjectDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Milestone modal state
  const [milestoneModalVisible, setMilestoneModalVisible] = useState(false);
  const [selectedProjectForMilestone, setSelectedProjectForMilestone] = useState<ProjectDto | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');

  const loadData = useCallback(async () => {
    let failed = false;
    try {
      const [projRes, tasksRes] = await Promise.all([
        apiClient.projects.list().catch(() => {
          failed = true;
          return [];
        }),
        apiClient.tasks.list().catch(() => []),
      ]);
      setProjects(projRes);
      setTasks(tasksRes);
      setLoadFailed(failed);
    } catch {
      // Offline fallback. If the cache had nothing, the list is unknown.
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      });
      setNewName('');
      setNewDescription('');
      setNewTargetDate('');
      setCreateModalVisible(false);
      loadData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Error creating project');
    }
  };

  const handleAddMilestone = async () => {
    if (!selectedProjectForMilestone || !milestoneTitle.trim()) return;

    try {
      await apiClient.projects.addMilestone(selectedProjectForMilestone.id, {
        title: milestoneTitle.trim(),
      });
      setMilestoneTitle('');
      setMilestoneModalVisible(false);
      setSelectedProjectForMilestone(null);
      loadData();
    } catch {
      // Handled
    }
  };

  const handleToggleMilestone = async (project: ProjectDto, milestone: ProjectMilestone) => {
    const nextCompleted = !milestone.isCompleted;

    // Tick optimistically so the counter and progress bar move at once, then
    // reload so the percentage uses the server's authoritative state.
    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? {
              ...p,
              milestones: p.milestones.map((m) =>
                m.id === milestone.id ? { ...m, isCompleted: nextCompleted } : m
              ),
            }
          : p
      )
    );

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

  const openProjectMenu = (project: ProjectDto) => setSheetProject(project);

  const openProjectEdit = (project: ProjectDto) => {
    setEditingProject(project);
    setEditDraft(projectDraftFrom(project));
    setEditError('');
  };

  const closeProjectEdit = () => {
    setEditingProject(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveProjectEdit = async () => {
    if (!editingProject || !editDraft) return;
    if (!editDraft.name.trim()) {
      setEditError(t('common.required'));
      return;
    }
    setEditError('');
    setIsSavingEdit(true);
    try {
      await apiClient.projects.update(editingProject.id, projectUpdateFrom(editDraft));
      closeProjectEdit();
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

  const handleSheetAction = (key: string) => {
    const project = sheetProject;
    setSheetProject(null);
    if (!project) return;
    if (key === 'edit') openProjectEdit(project);
    if (key === 'delete') confirmDeleteProject(project);
  };

  const projectActions: SheetAction[] = [
    { key: 'edit', label: t('projects.editProject'), icon: 'edit' },
    { key: 'delete', label: t('projects.deleteProject'), icon: 'trash', destructive: true },
  ];

  const filteredProjects = projects.filter((project) => {
    if (statusFilter === 'ALL') return project.status !== 'ARCHIVED';
    return project.status === statusFilter;
  });

  const progressOfProject = (project: (typeof projects)[number]): number => {
    const linked = tasks.filter((task) => task.projectId === project.id);
    return calculateProjectProgress(
      linked.filter((task) => task.status === 'DONE').length,
      linked.length,
      project.milestones
    );
  };
  const metaForProject = (project: (typeof projects)[number]): string => {
    const linked = tasks.filter((task) => task.projectId === project.id);
    const done = linked.filter((task) => task.status === 'DONE').length;
    return [
      enumLabel(t, project.status, PROJECT_STATUS_KEYS),
      t('projects.tasksDone', { done, total: linked.length }),
      project.targetDate ? formatDate(project.targetDate, locale) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };
  // One focus per screen: the active project whose target date is nearest, and
  // failing a date, the one furthest from done.
  const activeProjects = projects.filter((project) => project.status === 'ACTIVE');
  const dated = activeProjects.filter((project) => project.targetDate);
  const focusProject =
    (dated.length
      ? dated.slice().sort((a, b) => String(a.targetDate).localeCompare(String(b.targetDate)))[0]
      : activeProjects.slice().sort((a, b) => progressOfProject(a) - progressOfProject(b))[0]) ?? null;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.canvas }]}>
      <ScreenHeader
        title={t('projects.title')}
        action={
          <Button
            variant="secondary"
            size="sm"
            onPress={() => setCreateModalVisible(true)}
            accessibilityLabel={t('projects.newProject')}
          >
            {t('common.add')}
          </Button>
        }
      />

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
        {/* Status Filter */}
        <SegmentedControl
          options={[
            { value: 'ALL', label: t('projects.allStatuses') },
            { value: 'ACTIVE', label: t('status.active') },
            { value: 'PLANNING', label: t('status.planning') },
            { value: 'COMPLETED', label: t('status.completed') },
          ]}
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as typeof statusFilter)}
          style={{ marginBottom: spacing[4] }}
        />

        {focusProject ? (
          <FocusCard
            label={t('projects.focusLabel')}
            title={focusProject.name}
            meta={metaForProject(focusProject)}
            actionLabel={t('projects.addMilestone')}
            onAction={() => {
              setSelectedProjectForMilestone(focusProject);
              setMilestoneModalVisible(true);
            }}
            onMenu={() => openProjectMenu(focusProject)}
          />
        ) : null}

        {/* Project List */}
        {loadFailed && projects.length === 0 ? (
          <LoadError
            onRetry={() => {
              setIsLoading(true);
              void loadData();
            }}
          />
        ) : projects.length === 0 ? (
          <EmptyState
            iconName="projects"
            title={t('projects.emptyTitle')}
            description={t('projects.emptyDescription')}
            actionLabel={t('projects.newProject')}
            onAction={() => setCreateModalVisible(true)}
          />
        ) : filteredProjects.length === 0 ? (
          <EmptyState
            iconName="filter"
            title={t('projects.emptyTitle')}
            description={t('projects.filterByStatus')}
            actionLabel={t('common.all')}
            onAction={() => setStatusFilter('ALL')}
          />
        ) : (
          filteredProjects
            .filter((project) => project.id !== focusProject?.id)
            .map((project) => {
            const linkedTasks = tasks.filter((task) => task.projectId === project.id);
            const completedTasks = linkedTasks.filter((task) => task.status === 'DONE').length;
            const progressPct = calculateProjectProgress(
              completedTasks,
              linkedTasks.length,
              project.milestones
            );

            return (
              <Card key={project.id} style={styles.projectCard}>
                <View style={[styles.projectHeader, { flexDirection: rowDirection }]}>
                  <View style={{ flex: 1, marginEnd: spacing[2] }}>
                    <Text
                      style={[
                        styles.projectTitle,
                        { color: colors.text.primary, textAlign, fontWeight: '700' },
                      ]}
                    >
                      {project.name}
                    </Text>
                    {project.description ? (
                      <Text
                        style={[
                          styles.projectDesc,
                          { color: colors.text.secondary, textAlign, marginTop: 2 },
                        ]}
                        numberOfLines={2}
                      >
                        {project.description}
                      </Text>
                    ) : null}
                  </View>
                  <Badge
                    label={enumLabel(t, project.status, PROJECT_STATUS_KEYS)}
                    variant={
                      project.status === 'ACTIVE'
                        ? 'success'
                        : project.status === 'COMPLETED'
                        ? 'default'
                        : 'warning'
                    }
                  />
                  <RowMenuButton
                    label={t('common.actions')}
                    onPress={() => openProjectMenu(project)}
                  />
                </View>

                {/* Progress Bar (FR-PROJ-005) */}
                <View style={styles.progressSection}>
                  <View style={[styles.progressHeader, { flexDirection: rowDirection }]}>
                    <Text style={[styles.progressLabel, { color: colors.text.secondary }]}>
                      {t('projects.progress')}
                    </Text>
                    <Text style={[styles.progressValue, { color: colors.action.primary }]}>
                      {progressPct}% ({completedTasks}/{linkedTasks.length} {t('projects.tasks').toLowerCase()})
                    </Text>
                  </View>
                  <ProgressBar progress={progressPct} style={{ marginTop: spacing[1] }} />
                </View>

                {/* Milestones list (FR-PROJ-004) */}
                {project.milestones && project.milestones.length > 0 ? (
                  <View style={styles.milestonesSection}>
                    <View style={[{ flexDirection: rowDirection, alignItems: 'center', marginBottom: 6 }]}>
                      <Icon name="target" size={13} color={colors.text.secondary} />
                      <Text style={[styles.milestonesTitle, { color: colors.text.secondary, marginStart: 4 }]}>
                        {t('projects.milestones')} ({project.milestones.length})
                      </Text>
                    </View>
                    {project.milestones.map((m) => (
                      <Pressable
                        key={m.id}
                        onPress={() => handleToggleMilestone(project, m)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: m.isCompleted }}
                        accessibilityLabel={m.title}
                        style={({ pressed }) => [
                          styles.milestoneItem,
                          {
                            flexDirection: rowDirection,
                            alignItems: 'center',
                            paddingVertical: 3,
                            opacity: pressed ? 0.6 : 1,
                          },
                        ]}
                      >
                        <View style={{ marginEnd: 6 }}>
                          {m.isCompleted ? (
                            <Icon name="check" size={12} color={colors.feedback.success} strokeWidth={3} />
                          ) : (
                            <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.border.strong }} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.milestoneText,
                            {
                              color: m.isCompleted ? colors.text.tertiary : colors.text.primary,
                              textDecorationLine: m.isCompleted ? 'line-through' : 'none',
                              textAlign,
                              flex: 1,
                            },
                          ]}
                        >
                          {m.title}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {/* Action Footer */}
                <View style={[styles.cardFooter, { flexDirection: rowDirection, marginTop: spacing[3] }]}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => {
                      setSelectedProjectForMilestone(project);
                      setMilestoneModalVisible(true);
                    }}
                  >
                    {t('projects.addMilestone')}
                  </Button>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Create Project Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title={t('projects.newProject')}
      >
        <Input
          label={t('projects.projectName')}
          value={newName}
          onChangeText={setNewName}
          placeholder={t('projects.placeholderName')}
          error={formError}
          containerStyle={{ marginBottom: spacing[3] }}
        />
        <Input
          label={t('projects.description')}
          value={newDescription}
          onChangeText={setNewDescription}
          placeholder={t('projects.placeholderDescription')}
          multiline
          containerStyle={{ marginBottom: spacing[3] }}
        />
        <Input
          label={t('projects.targetDate')}
          value={newTargetDate}
          onChangeText={setNewTargetDate}
          placeholder={t('common.datePlaceholder')}
          containerStyle={{ marginBottom: spacing[3] }}
        />
        <SegmentedControl
          options={[
            { value: 'PLANNING', label: t('status.planning') },
            { value: 'ACTIVE', label: t('status.active') },
            { value: 'ON_HOLD', label: t('status.onHold') },
          ]}
          value={newStatus}
          onChange={(val) => setNewStatus(val as ProjectStatus)}
          style={{ marginBottom: spacing[4] }}
        />
        <Button variant="primary" size="lg" onPress={handleCreateProject}>
          {t('common.save')}
        </Button>
      </Modal>

      {/* Add Milestone Modal */}
      <Modal
        visible={milestoneModalVisible}
        onClose={() => setMilestoneModalVisible(false)}
        title={t('projects.addMilestone')}
      >
        <Input
          label={t('projects.milestoneTitle')}
          value={milestoneTitle}
          onChangeText={setMilestoneTitle}
          placeholder={t('projects.placeholderMilestone')}
          containerStyle={{ marginBottom: spacing[4] }}
        />
        <Button variant="primary" size="lg" onPress={handleAddMilestone}>
          {t('common.save')}
        </Button>
      </Modal>

      <ActionSheet
        visible={sheetProject !== null}
        title={sheetProject?.name}
        actions={projectActions}
        onSelect={handleSheetAction}
        onClose={() => setSheetProject(null)}
      />

      {/* Edit Project Modal */}
      <Modal
        visible={editingProject !== null}
        onClose={closeProjectEdit}
        title={t('projects.editProject')}
      >
        {editDraft ? (
          <>
            <Input
              label={t('projects.projectName')}
              value={editDraft.name}
              onChangeText={(value) => setEditDraft({ ...editDraft, name: value })}
              error={editError}
              containerStyle={{ marginBottom: spacing[3] }}
            />
            <Input
              label={t('projects.description')}
              value={editDraft.description}
              onChangeText={(value) => setEditDraft({ ...editDraft, description: value })}
              multiline
              containerStyle={{ marginBottom: spacing[3] }}
            />
            <Input
              label={t('projects.targetDate')}
              value={editDraft.targetDate}
              onChangeText={(value) => setEditDraft({ ...editDraft, targetDate: value })}
              placeholder={t('common.datePlaceholder')}
              containerStyle={{ marginBottom: spacing[3] }}
            />
            <SegmentedControl
              options={[
                { value: 'PLANNING', label: t('status.planning') },
                { value: 'ACTIVE', label: t('status.active') },
                { value: 'ON_HOLD', label: t('status.onHold') },
                { value: 'COMPLETED', label: t('status.completed') },
              ]}
              value={editDraft.status}
              onChange={(val) => setEditDraft({ ...editDraft, status: val as ProjectStatus })}
              style={{ marginBottom: spacing[4] }}
            />
            <Button
              variant="primary"
              size="lg"
              onPress={handleSaveProjectEdit}
              loading={isSavingEdit}
            >
              {t('common.save')}
            </Button>
          </>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    flexGrow: 1,
  },
  projectCard: {
    marginBottom: 16,
  },
  projectHeader: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  projectTitle: {
    fontSize: 16,
  },
  projectDesc: {
    fontSize: 13,
  },
  progressSection: {
    marginTop: 12,
  },
  progressHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  milestonesSection: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
  },
  milestonesTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  milestoneItem: {
    alignItems: 'center',
    marginTop: 2,
  },
  milestoneText: {
    fontSize: 13,
  },
  cardFooter: {
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
});
