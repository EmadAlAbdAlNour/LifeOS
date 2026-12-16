// Life OS — Version Metadata Route Handler
// Response contract: VersionInfoDto

import { NextResponse } from 'next/server';
import type { VersionInfoDto } from '@lifeos/contracts';
import { successResponse } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const data: VersionInfoDto = {
    version: '0.1.0',
    environment: process.env.NODE_ENV || 'development',
    buildTime: process.env.BUILD_TIME || new Date().toISOString(),
  };

  return successResponse(data, 200);
}
