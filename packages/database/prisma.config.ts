// Life OS — Prisma 7 CLI Configuration
// Official reference: https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference
// Standard: Migration operations consume direct unpooled URL (DIRECT_URL or DATABASE_URL_UNPOOLED)

import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url:
      process.env.DIRECT_URL ||
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DATABASE_URL ||
      'postgresql://lifeos_dev:lifeos_local_password_only@localhost:5432/lifeos_dev',
  },
});
