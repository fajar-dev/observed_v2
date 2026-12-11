import {
  boolean, check, index, text, timestamp, uuid
} from 'drizzle-orm/pg-core'
import type { AuthProviderInput } from '#shared/domain/auth-provider'
import { sql } from 'drizzle-orm'
import { observe } from './namespace'

export const authProviders = observe.table(
  'auth_providers',
  {
    id: text().primaryKey(),
    audit_id: uuid().notNull(),
    name: text().notNull(),
    kind: text().$type<AuthProviderInput['kind']>().notNull(),
    enabled: boolean().notNull().default(false),
    allow_signup: boolean().notNull().default(false),
    revision: uuid().notNull(),
    identity_scope: text().notNull(),
    settings_ciphertext: text(),
    updated_at: timestamp({
      withTimezone: true,
      mode: 'date'
    })
      .notNull()
      .defaultNow()
  },
  table => [
    check(
      'auth_providers_fixed_kind',
      sql`${table.id} in ('google','microsoft','oidc','saml') and ${table.kind} = ${table.id}`
    )
  ]
)
export const authTransient = observe.table(
  'auth_transient',
  {
    key: text().primaryKey(),
    value: text().notNull(),
    expires_at: timestamp({
      withTimezone: true,
      mode: 'date'
    }).notNull()
  },
  table => [index('auth_transient_expiry').on(table.expires_at)]
)
