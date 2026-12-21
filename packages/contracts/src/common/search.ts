// Life OS — the shell's search contract
// Standards: FR-SEARCH-001
//
// One shape for the three things a person looks for from the shell: tasks,
// notes and projects. The route caps each type, so a results list is something
// a dropdown or a phone list can render without paging.

export type SearchResultType = 'task' | 'note' | 'project';

export interface SearchResultDto {
  readonly type: SearchResultType;
  readonly id: string;
  readonly title: string;
  /** A status, a priority or a date, depending on the type. */
  readonly meta: string;
}

export interface SearchResponseDto {
  readonly query: string;
  readonly results: readonly SearchResultDto[];
  readonly total: number;
}
