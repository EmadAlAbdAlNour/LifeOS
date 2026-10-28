// Life OS — Database Client Singleton & Neon / Postgres Adapter Setup
// Standards: AGENTS.md §2.2, §2.6, §5.1

import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from './generated/prisma/client';

export * from './generated/prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __lifeos_prisma: PrismaClient | undefined;
}

/**
 * Creates a configured PrismaClient with either the Neon serverless adapter
 * or standard pg adapter depending on the runtime connection string.
 */
export function createPrismaClient(databaseUrl?: string): PrismaClient {
  const url =
    databaseUrl ||
    process.env.DATABASE_URL ||
    'postgresql://lifeos_dev:lifeos_local_password_only@localhost:5432/lifeos_dev';

  const isNeon = url.includes('neon.tech') || url.includes('-pooler');

  const adapter = isNeon
    ? new PrismaNeon({ connectionString: url })
    : new PrismaPg(url);

  return new PrismaClient({ adapter });
}

/**
 * Global singleton instance of PrismaClient for serverless and development environments.
 */
export const db: PrismaClient = globalThis.__lifeos_prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__lifeos_prisma = db;
}

export { PrismaClient, Prisma };
