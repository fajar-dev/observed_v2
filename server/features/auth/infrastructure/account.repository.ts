import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import { randomUUID } from 'node:crypto'
import {
  and, count, eq, isNull, sql
} from 'drizzle-orm'
import type { PostgresDatabase, DatabaseSession } from '~~/server/platform/database/database'
import { authSetup, authSessions, users } from '~~/server/platform/database/schema'
import type { AuthenticationRepository, UserRecord } from '../domain/authentication.ports'
import type { UserInput, NotificationPreferences } from '#shared/domain/auth'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser, conflict } from './user-mapping'
import type { UserRow } from './user-mapping'

export class PostgresAccountRepository implements Pick<
  AuthenticationRepository,
  | 'isSetupComplete'
  | 'findUser'
  | 'getUser'
  | 'saveUser'
  | 'deleteUser'
  | 'updateProfile'
  | 'updateNotificationPreferences'
> {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  private capture(before: UserRow | undefined, after: UserRow | undefined) {
    this.activity?.record(
      'user',
      (after ?? before)!.id,
      before
        ? {
            ...mapUser(before),
            password: before.password_hash
          }
        : undefined,
      after
        ? {
            ...mapUser(after),
            password: after.password_hash
          }
        : undefined
    )
  }

  private async setupComplete(db: DatabaseSession) {
    return (
      !!(await db.select({ id: authSetup.singleton }).from(authSetup).limit(1)).length
      || !!(await db.select({ id: users.id }).from(users).limit(1)).length
    )
  }

  isSetupComplete() {
    return this.database.read(db => this.setupComplete(db))
  }

  private record(row: UserRow | undefined): UserRecord | undefined {
    return row
      ? {
          ...mapUser(row),
          passwordHash: row.password_hash
        }
      : undefined
  }

  findUser(email: string) {
    return this.database.read(async db =>
      this.record((await db.select().from(users).where(eq(users.email, email)).limit(1))[0])
    )
  }

  getUser(id: string) {
    return this.database.read(async db =>
      this.record((await db.select().from(users).where(eq(users.id, id)).limit(1))[0])
    )
  }

  saveUser(
    input: UserInput,
    passwordHash: string | null,
    id?: string,
    actorId?: string,
    first = false
  ) {
    return this.database.transaction(async (db) => {
      await db.execute(sql`select pg_advisory_xact_lock(hashtextextended('observe:users',0))`)

      if (first && (await this.setupComplete(db))) {
        throw conflict('Initial setup is already complete. Sign in with your account.')
      }

      if (id) {
        const [previous] = await db.select().from(users).where(eq(users.id, id)).for('update')

        if (!previous) {
          throw new ApplicationError({
            statusCode: 404,
            statusMessage: 'User not found'
          })
        }

        if (id === actorId && (!input.enabled || input.role !== previous.role)) {
          throw conflict('You cannot disable your own account or change your own role')
        }

        await this.protectAdmin(db, previous, input.role === 'admin' && input.enabled)
        const [row] = await db
          .update(users)
          .set({
            email: input.email,
            name: input.name,
            role: input.role,
            enabled: input.enabled,
            password_hash: passwordHash ?? previous.password_hash
          })
          .where(eq(users.id, id))
          .returning()

        if (
          passwordHash
          || !input.enabled
          || previous.role !== input.role
          || previous.email !== input.email
        ) {
          await db
            .update(authSessions)
            .set({ revoked_at: sql`now()` })
            .where(and(eq(authSessions.user_id, id), isNull(authSessions.revoked_at)))
        }

        this.capture(previous, row)

        return mapUser(row!)
      }

      const [row] = await db
        .insert(users)
        .values({
          id: randomUUID(),
          email: input.email,
          name: input.name,
          role: input.role,
          enabled: input.enabled,
          password_hash: passwordHash
        })
        .returning()

      if (first) {
        await db.insert(authSetup).values({ singleton: true })
      }

      this.capture(undefined, row)

      return mapUser(row!)
    })
  }

  private async protectAdmin(db: DatabaseSession, user: UserRow, staysAdmin: boolean) {
    if (user.role !== 'admin' || !user.enabled || staysAdmin) {
      return
    }

    const [row] = await db
      .select({ count: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.enabled, true)))

    if (row!.count <= 1) {
      throw conflict('Keep at least one active administrator')
    }
  }

  async deleteUser(id: string, actorId?: string) {
    await this.database.transaction(async (db) => {
      await db.execute(sql`select pg_advisory_xact_lock(hashtextextended('observe:users',0))`)

      if (id === actorId) {
        throw conflict('You cannot delete your own account')
      }

      const [row] = await db.select().from(users).where(eq(users.id, id)).for('update')

      if (!row) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'User not found'
        })
      }

      await this.protectAdmin(db, row, false)
      await db.delete(users).where(eq(users.id, id))
      this.capture(row, undefined)
    })
  }

  updateProfile(id: string, name: string, passwordHash?: string, expectedHash?: string) {
    return this.database.transaction(async (db) => {
      const [previous] = await db.select().from(users).where(eq(users.id, id)).for('update')
      const [row] = await db
        .update(users)
        .set({
          name,
          ...(passwordHash ? { password_hash: passwordHash } : {})
        })
        .where(
          and(
            eq(users.id, id),
            eq(users.enabled, true),
            expectedHash === undefined ? undefined : eq(users.password_hash, expectedHash)
          )
        )
        .returning()

      if (!row) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Your account changed. Sign in again.'
        })
      }

      if (passwordHash) {
        await db
          .update(authSessions)
          .set({ revoked_at: sql`now()` })
          .where(eq(authSessions.user_id, id))
      }

      this.capture(previous, row)

      return mapUser(row)
    })
  }

  updateNotificationPreferences(userId: string, input: NotificationPreferences) {
    return this.database.transaction(async (db) => {
      const [previous] = await db.select().from(users).where(eq(users.id, userId)).for('update')
      const [row] = await db
        .update(users)
        .set({ realtime_alert_toasts: input.realtimeAlertToasts })
        .where(and(eq(users.id, userId), eq(users.enabled, true)))
        .returning()

      if (!row) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Account unavailable'
        })
      }

      this.capture(previous, row)

      return mapUser(row)
    })
  }
}
