import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import { randomUUID } from 'node:crypto'
import { and, eq, sql } from 'drizzle-orm'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { authIdentities, users } from '~~/server/platform/database/schema'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import type { AuthProvider } from '#shared/domain/auth'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser, conflict } from './user-mapping'
import type { UserRow } from './user-mapping'

export class PostgresIdentityRepository implements Pick<
  AuthenticationRepository,
  'oauthUser' | 'linkedProviders'
> {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  oauthUser(
    provider: AuthProvider,
    subject: string,
    email: string,
    name: string,
    allowSignup: boolean,
    linkUserId?: string
  ) {
    return this.database.transaction(async (db) => {
      await db.execute(sql`select pg_advisory_xact_lock(hashtextextended('observe:users',0))`)
      const [identity] = await db
        .select({ user: users })
        .from(users)
        .innerJoin(authIdentities, eq(authIdentities.user_id, users.id))
        .where(and(eq(authIdentities.provider, provider), eq(authIdentities.subject, subject)))

      if (identity) {
        if (!identity.user.enabled || (linkUserId && identity.user.id !== linkUserId)) {
          throw conflict('Identity is unavailable')
        }

        return mapUser(identity.user)
      }

      let user: UserRow | undefined

      if (linkUserId) {
        ;[user] = await db
          .select()
          .from(users)
          .where(and(eq(users.id, linkUserId), eq(users.enabled, true)))
      } else if (allowSignup) {
        if (
          (await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1))
            .length
        ) {
          throw conflict(
            'Sign in to your existing account and link this provider from your profile'
          )
        }

        if (!(await db.select({ id: users.id }).from(users).limit(1)).length) {
          throw conflict('An administrator must complete initial setup first')
        }

        ;[user] = await db
          .insert(users)
          .values({
            id: randomUUID(),
            email,
            name,
            role: 'viewer'
          })
          .returning()
      }

      if (!user) {
        throw new ApplicationError({
          statusCode: 403,
          statusMessage:
            'Ask an administrator for an account, then link your provider from your profile'
        })
      }

      if (!linkUserId) {
        this.activity?.record('user', user.id, undefined, mapUser(user))
      }

      await db.insert(authIdentities).values({
        provider,
        subject,
        user_id: user.id
      })

      this.activity?.record('account', user.id, { provider: null }, { provider })

      return mapUser(user)
    })
  }

  linkedProviders(userId: string) {
    return this.database.read(async db =>
      (
        await db
          .select({ provider: authIdentities.provider })
          .from(authIdentities)
          .where(eq(authIdentities.user_id, userId))
          .orderBy(authIdentities.provider)
      ).map(row => row.provider)
    )
  }
}
