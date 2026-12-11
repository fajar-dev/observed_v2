import type { FederatedAccountInput } from '~~/server/features/auth/domain/federated-account'
import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import { randomUUID } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import {
  authIdentities,
  authProviders,
  authSessions,
  users
} from '~~/server/platform/database/schema'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser, conflict } from './user-mapping'
import type { UserRow } from './user-mapping'

export class PostgresIdentityRepository implements Pick<
  AuthenticationRepository,
  'federatedUser' | 'linkedProviders'
> {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  federatedUser(input: FederatedAccountInput) {
    const {
      provider, subject, email, name, allowSignup, identityScope, providerRevision
    } = input
    const linkUserId = input.link?.userId

    return this.database.transaction(async (db) => {
      await db.execute(sql`select pg_advisory_xact_lock(hashtextextended('observe:users',0))`)

      if (providerRevision) {
        const [configured] = await db
          .select()
          .from(authProviders)
          .where(eq(authProviders.id, provider))
          .for('update')

        if (
          !configured?.enabled
          || configured.revision !== providerRevision
          || configured.identity_scope !== identityScope
        ) {
          throw conflict('Sign-in provider settings changed. Start sign-in again.')
        }
      }

      if (input.link?.sessionId) {
        const [session] = await db
          .select({ id: authSessions.id })
          .from(authSessions)
          .where(
            and(
              eq(authSessions.id, input.link.sessionId),
              eq(authSessions.user_id, input.link.userId),
              isNull(authSessions.revoked_at)
            )
          )
          .for('share')

        if (!session) {
          throw conflict('The original linking session is no longer active')
        }
      }

      const [identity] = await db
        .select({ user: users })
        .from(users)
        .innerJoin(authIdentities, eq(authIdentities.user_id, users.id))
        .where(
          and(
            eq(authIdentities.provider, provider),
            eq(authIdentities.subject, subject),
            eq(authIdentities.provider_scope, identityScope ?? '')
          )
        )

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
        provider_scope: identityScope ?? '',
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
          .innerJoin(
            authProviders,
            and(
              eq(authProviders.id, authIdentities.provider),
              eq(authProviders.identity_scope, authIdentities.provider_scope)
            )
          )
          .where(eq(authIdentities.user_id, userId))
          .orderBy(authIdentities.provider)
      ).map(row => row.provider)
    )
  }
}
