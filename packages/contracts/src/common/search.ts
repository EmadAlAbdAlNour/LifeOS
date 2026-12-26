// Life OS — the shell's search contract
// Standards: FR-SEARCH-001
//
// One shape for the three things a person looks for from the shell: tasks,
// notes and projects. The route caps each type, so a results list is something
// a dropdown or a phone list can render without paging.

export type SearchResultType = 'task' | 'note' | 'project' | 'goal' | 'habit' | 'savingsTarget' | 'category';

export interface SearchResultDto {
  readonly type: SearchResultType;
  readonly id: string;
  readonly title: string;
  /**
   * A code, not prose: a task reports its priority, or DONE once it is
   * finished; a project reports its status; a note reports its date. Each
   * client translates these through its own enum maps.
   */
  readonly meta: string;
  readonly context?: string | null;
}

export interface SearchResponseDto {
  readonly query: string;
  readonly results: readonly SearchResultDto[];
  readonly total: number;
}
