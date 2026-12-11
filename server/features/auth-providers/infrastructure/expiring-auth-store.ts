import { and, eq, gt, lte } from 'drizzle-orm'
import type { ExpiringAuthStore } from '../domain/auth-provider.ports'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { authTransient } from '~~/server/platform/database/schema'

export class PostgresExpiringAuthStore implements ExpiringAuthStore {
  constructor(private readonly database: PostgresDatabase) {}

  put(key: string, value: string, expiresAt: Date) {
    return this.database.transaction(async (db) => {
      await db.delete(authTransient).where(lte(authTransient.expires_at, new Date()))

      return !!(
        await db
          .insert(authTransient)
          .values({
            key,
            value,
            expires_at: expiresAt
          })
          .onConflictDoNothing()
          .returning({ key: authTransient.key })
      ).length
    })
  }

  get(key: string) {
    return this.database.read(async (db) => {
      const [row] = await db
        .select({ value: authTransient.value })
        .from(authTransient)
        .where(and(eq(authTransient.key, key), gt(authTransient.expires_at, new Date())))

      return row?.value ?? null
    })
  }

  consume(key: string) {
    return this.database.read(async (db) => {
      const [row] = await db
        .delete(authTransient)
        .where(and(eq(authTransient.key, key), gt(authTransient.expires_at, new Date())))
        .returning({ value: authTransient.value })

      return row?.value ?? null
    })
  }

  remove(key: string) {
    return this.database.read(async (db) => {
      const [row] = await db
        .delete(authTransient)
        .where(eq(authTransient.key, key))
        .returning({ value: authTransient.value })

      return row?.value ?? null
    })
  }
}
