// Life OS — Latest Release Programmatic API Route
// Standards: NFR-SEC-001, FR-DATA-002, Vercel Hobby execution limits

import { NextResponse } from 'next/server';
import { getLatestRelease } from '@/lib/release';
import { successResponse, errorResponse } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const latest = await getLatestRelease();
    if (!latest) {
      return errorResponse({
        code: 'NOT_FOUND',
        message: 'No release has been published yet.',
        status: 404,
      });
    }
    return successResponse(latest, 200);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to query release metadata';
    return errorResponse({
      code: 'INTERNAL_ERROR',
      message,
      status: 500,
    });
  }
}
