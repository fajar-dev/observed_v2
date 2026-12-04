import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'postgresql',
  ...(process.env.DATABASE_URL ? { dbCredentials: { url: process.env.DATABASE_URL } } : {}),
  schema: './server/platform/database/schema.ts',
  out: './server/platform/database/migrations',
  schemaFilter: ['observe'],
  migrations: {
    schema: 'observe',
    table: 'drizzle_migrations'
  }
})
