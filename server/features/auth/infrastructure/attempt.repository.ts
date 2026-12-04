import { eq, sql } from 'drizzle-orm'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { authThrottles as attempts } from '~~/server/platform/database/schema'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import { ApplicationError } from '~~/server/domain/application-error'

export class PostgresAttemptRepository implements Pick<
  AuthenticationRepository,
  'resetThrottle' | 'throttle'
> {
  constructor(private readonly database: PostgresDatabase) {}

  async resetThrottle(key: string) {
    await this.database.read(db => db.delete(attempts).where(eq(attempts.key, key)))
  }

  async throttle(key: string, limit: number) {
    const [row] = await this.database.read(db =>
      db
        .insert(attempts)
        .values({
          key,
          attempts: 1,
          resets_at: sql`now()+interval '15 minutes'`
        })
        .onConflictDoUpdate({
          target: attempts.key,
          set: {
            attempts: sql`case when ${attempts.resets_at}<now() then 1 else ${attempts.attempts}+1 end`,
            resets_at: sql`case when ${attempts.resets_at}<now() then now()+interval '15 minutes' else ${attempts.resets_at} end`
          }
        })
        .returning({ attempts: attempts.attempts })
    )

    if (row!.attempts > limit) {
      throw new ApplicationError({
        statusCode: 429,
        statusMessage: 'Too many attempts. Try again in 15 minutes.'
      })
    }
  }
}
