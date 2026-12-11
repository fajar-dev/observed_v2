import {
  and, asc, desc, eq, ilike, or, sql, count
} from 'drizzle-orm'
import type { CollectionQuery } from '#shared/domain/collection'
import { authProviderIdSchema } from '#shared/domain/auth-provider'
import { collectionPage } from '#shared/domain/collection'
import type { ProviderRecord, AuthProviderRepository } from '../domain/auth-provider.ports'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { authProviders, authIdentities } from '~~/server/platform/database/schema'
import { ApplicationError } from '~~/server/domain/application-error'
import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'

const map = (row: typeof authProviders.$inferSelect): ProviderRecord => ({
  id: authProviderIdSchema.parse(row.id),
  name: row.name,
  kind: row.kind,
  enabled: row.enabled,
  allowSignup: row.allow_signup,
  revision: row.revision,
  identityScope: row.identity_scope,
  auditId: row.audit_id,
  settingsCiphertext: row.settings_ciphertext ?? '',
  updatedAt: row.updated_at.toISOString()
})
export class PostgresAuthProviderRepository implements AuthProviderRepository {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  list(query: CollectionQuery) {
    return this.database.transaction(async (db) => {
      await db.execute(sql`set transaction isolation level repeatable read`)
      const pattern = '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%'
      const where = query.q
        ? or(ilike(authProviders.name, pattern), ilike(authProviders.kind, pattern))
        : undefined
      const [total] = await db.select({ count: count() }).from(authProviders).where(where)
      const order = query.order === 'asc' ? asc : desc
      const rows = await db
        .select({
          id: authProviders.id,
          name: authProviders.name,
          kind: authProviders.kind,
          enabled: authProviders.enabled,
          allowSignup: authProviders.allow_signup,
          updatedAt: authProviders.updated_at
        })
        .from(authProviders)
        .where(where)
        .orderBy(
          order(query.sort === 'name' ? authProviders.name : authProviders.updated_at),
          asc(authProviders.id)
        )
        .limit(query.limit)
        .offset((query.page - 1) * query.limit)

      return collectionPage(
        rows.map(row => ({
          ...row,
          id: authProviderIdSchema.parse(row.id),
          updatedAt: row.updatedAt.toISOString()
        })),
        total!.count,
        query
      )
    })
  }

  enabled() {
    return this.database.read(async db =>
      (
        await db
          .select()
          .from(authProviders)
          .where(eq(authProviders.enabled, true))
          .orderBy(asc(authProviders.name), asc(authProviders.id))
      ).map(map)
    )
  }

  get(id: string) {
    return this.database.read(async (db) => {
      const [row] = await db.select().from(authProviders).where(eq(authProviders.id, id))

      return row ? map(row) : undefined
    })
  }

  save(record: ProviderRecord, identityScope: string, expectedRevision?: string) {
    return this.database.transaction(async (db) => {
      const [previous] = await db
        .select()
        .from(authProviders)
        .where(eq(authProviders.id, record.id))
        .for('update')

      if (!previous) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'Sign-in provider not found'
        })
      }

      if (previous.revision !== expectedRevision) {
        throw new ApplicationError({
          statusCode: 409,
          statusMessage: 'Provider settings changed. Reload before saving.'
        })
      }

      if (
        previous
        && !previous.settings_ciphertext
        && ['google', 'microsoft'].includes(record.id)
      ) {
        await db
          .update(authIdentities)
          .set({ provider_scope: identityScope })
          .where(eq(authIdentities.provider, record.id))
      }

      const values = {
        audit_id: record.auditId,
        name: record.name,
        kind: record.kind,
        enabled: record.enabled,
        allow_signup: record.allowSignup,
        revision: record.revision,
        settings_ciphertext: record.settingsCiphertext,
        identity_scope: identityScope,
        updated_at: new Date(record.updatedAt)
      }
      const [saved] = await db
        .update(authProviders)
        .set(values)
        .where(and(eq(authProviders.id, record.id), eq(authProviders.revision, expectedRevision!)))
        .returning()

      this.activity?.record('authProvider', record.auditId, previous, saved)

      return map(saved!)
    })
  }
}
