// Shared helpers for connected-system relationships. Every link target is
// ownership-checked in the service layer (composite FKs were evaluated and
// deferred: Prisma optional relations cannot carry the required userId field
// without rewriting every existing relation — see ADR-0002). DB FKs still
// guarantee referential integrity and SetNull deletion semantics.

import type { AreaSummary } from '@lifeos/contracts';
import { db } from '@lifeos/database';
import { ServiceError } from './base.service';

export type LinkKind = 'project' | 'goal' | 'area' | 'habit' | 'task' | 'category';

const FIELD: Record<LinkKind, string> = {
  project: 'projectId', goal: 'goalId', area: 'areaId',
  habit: 'habitDefinitionId', task: 'taskId', category: 'categoryId',
};
const MESSAGE_KEY: Record<LinkKind, string> = {
  project: 'VALIDATION_PROJECT_NOT_FOUND', goal: 'VALIDATION_GOAL_NOT_FOUND',
  area: 'VALIDATION_AREA_NOT_FOUND', habit: 'VALIDATION_HABIT_NOT_FOUND',
  task: 'VALIDATION_TASK_NOT_FOUND', category: 'VALIDATION_CATEGORY_NOT_FOUND',
};

/** Throws 400 INVALID_RELATIONSHIP when the target is missing or another user's. */
export async function assertOwnedLink(userId: string, kind: LinkKind, id: string | null | undefined): Promise<void> {
  if (!id) return;
  const where = { id, userId };
  const found =
    kind === 'project' ? await db.project.findFirst({ where, select: { id: true } })
    : kind === 'goal' ? await db.goal.findFirst({ where, select: { id: true } })
    : kind === 'area' ? await db.lifeArea.findFirst({ where, select: { id: true } })
    : kind === 'habit' ? await db.habitDefinition.findFirst({ where, select: { id: true } })
    : kind === 'task' ? await db.task.findFirst({ where, select: { id: true } })
    : await db.financeCategory.findFirst({ where, select: { id: true } });
  if (!found) {
    throw ServiceError.badRequest(`${kind} not found or belongs to another user`, [
      { field: FIELD[kind], code: 'INVALID_RELATIONSHIP', messageKey: MESSAGE_KEY[kind] },
    ]);
  }
}

export function serializeArea(
  area: { id: string; name: string; colorTag: string | null; iconTag: string | null } | null | undefined
): AreaSummary | null {
  return area ? { id: area.id, name: area.name, colorTag: area.colorTag, iconTag: area.iconTag } : null;
}

export const areaSelect = { select: { id: true, name: true, colorTag: true, iconTag: true } } as const;

/** areaId filter: undefined = all, 'none' = unassigned, uuid = that area. */
export function areaWhere(areaId: string | 'none' | undefined): { areaId: string | null } | Record<string, never> {
  if (areaId === undefined) return {};
  return { areaId: areaId === 'none' ? null : areaId };
}

export function searchWhere(fields: string[], search: string | undefined) {
  if (!search?.trim()) return {};
  const contains = { contains: search.trim(), mode: 'insensitive' as const };
  return { OR: fields.map((f) => ({ [f]: contains })) };
}

/** Exact decimal-string totals from Prisma Decimal sums (never floats). */
export function decimalString(value: { toFixed: (n: number) => string } | null | undefined): string {
  return value ? value.toFixed(2) : '0.00';
}
export function subtractDecimalStrings(a: string, b: string): string {
  const toCents = (s: string) => {
    const neg = s.startsWith('-');
    const [whole, frac = ''] = s.replace('-', '').split('.');
    const cents = BigInt(whole || '0') * 100n + BigInt((frac + '00').slice(0, 2));
    return neg ? -cents : cents;
  };
  const diff = toCents(a) - toCents(b);
  const neg = diff < 0n;
  const abs = neg ? -diff : diff;
  return `${neg ? '-' : ''}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`;
}
