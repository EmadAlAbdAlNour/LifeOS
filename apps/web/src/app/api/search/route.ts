// Life OS — Global Search Route Handler
// One query across the three things a person looks for from the shell: tasks,
// notes and projects. Deliberately small: a case-insensitive substring match on
// the fields a person would recognise, capped per type, so the results list is
// something a dropdown can render without paging.

import { db } from '@lifeos/database';
import { successResponse } from '../../../lib/api/response';
import { requireAuthenticatedUser } from '../../../lib/auth/session';
import { handleServiceError } from '../../../lib/services/base.service';

const PER_TYPE = 6;

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.authenticated) return auth.response;

  const url = new URL(request.url);
  const raw = (url.searchParams.get('q') ?? '').trim();

  if (raw.length < 2) {
    return successResponse({ query: raw, results: [], total: 0 });
  }

  const query = raw.slice(0, 80);
  const contains = { contains: query, mode: 'insensitive' as const };

  try {
    const [tasks, notes, projects] = await Promise.all([
      db.task.findMany({
        where: {
          userId: auth.user.id,
          OR: [{ title: contains }, { description: contains }],
        },
        select: { id: true, title: true, status: true, priority: true },
        orderBy: { updatedAt: 'desc' },
        take: PER_TYPE,
      }),
      db.note.findMany({
        where: {
          userId: auth.user.id,
          OR: [{ title: contains }, { content: contains }, { tags: { has: query } }],
        },
        select: { id: true, title: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: PER_TYPE,
      }),
      db.project.findMany({
        where: {
          userId: auth.user.id,
          OR: [{ name: contains }, { description: contains }],
        },
        select: { id: true, name: true, status: true },
        orderBy: { updatedAt: 'desc' },
        take: PER_TYPE,
      }),
    ]);

    const results = [
      ...tasks.map((t) => ({
        type: 'task' as const,
        id: t.id,
        title: t.title,
        // A status code or a priority code, never prose: each client
        // translates its own enums through the shared maps.
        meta: t.status === 'DONE' ? 'DONE' : t.priority,
      })),
      ...notes.map((n) => ({
        type: 'note' as const,
        id: n.id,
        title: n.title,
        // The product writes dates as year/month/day everywhere else.
        meta: n.updatedAt.toISOString().slice(0, 10).replace(/-/g, '/'),
      })),
      ...projects.map((p) => ({
        type: 'project' as const,
        id: p.id,
        title: p.name,
        meta: p.status,
      })),
    ];

    return successResponse({ query, results, total: results.length });
  } catch (error) {
    return handleServiceError(error);
  }
}
