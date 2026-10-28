// Life OS — Health Check Route Handler
// Standard: NFR-ERR-001, AGENTS.md §2.6
// Response contract: HealthStatusDto

import { NextResponse } from 'next/server';
import { db } from '@lifeos/database';
import type { HealthStatusDto } from '@lifeos/contracts';
import { successResponse } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const startTime = Date.now();
  let dbStatus: 'connected' | 'disconnected' = 'disconnected';

  try {
    // Light ping query to verify database connectivity
    await db.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch {
    dbStatus = 'disconnected';
  }

  const isHealthy = dbStatus === 'connected';
  const data: HealthStatusDto = {
    status: isHealthy ? 'ok' : 'unavailable',
    timestamp: new Date().toISOString(),
    database: dbStatus,
    uptime: Math.round(process.uptime()),
  };

  const response = successResponse(data, isHealthy ? 200 : 503);
  response.headers.set('X-Response-Time', `${Date.now() - startTime}ms`);
  return response;
}
