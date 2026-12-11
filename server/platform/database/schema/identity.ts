import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid
} from 'drizzle-orm/pg-core'
import type { AuthProvider, Role } from '#shared/domain/auth'
import { observe } from './namespace'
import { authProviders } from './auth-providers'

const instant = (name: string) =>
  timestamp(name, {
    withTimezone: true,
    mode: 'date'
  })
export const users = observe.table(
  'users',
  {
    id: uuid().primaryKey(),
    email: text().notNull().unique(),
    name: text().notNull(),
    role: text().$type<Role>().notNull(),
    enabled: boolean().notNull().default(true),
    password_hash: text(),
    realtime_alert_toasts: boolean().notNull().default(true),
    mfa_enabled: boolean().notNull().default(false),
    created_at: instant('created_at').notNull().defaultNow(),
    last_sign_in_at: instant('last_sign_in_at')
  },
  table => [
    check('users_email_check', sql`${table.email} = lower(${table.email})`),
    check('users_role_check', sql`${table.role} in ('admin','editor','viewer')`)
  ]
)
export const authSetup = observe.table(
  'auth_setup',
  {
    singleton: boolean().primaryKey().default(true),
    completed_at: instant('completed_at').notNull().defaultNow()
  },
  table => [check('auth_setup_singleton_check', sql`${table.singleton}`)]
)
export const authIdentities = observe.table(
  'auth_identities',
  {
    provider: text()
      .$type<AuthProvider>()
      .notNull()
      .references(() => authProviders.id),
    subject: text().notNull(),
    provider_scope: text().notNull().default(''),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' })
  },
  table => [
    primaryKey({ columns: [table.provider, table.provider_scope, table.subject] }),
    unique().on(table.provider, table.provider_scope, table.user_id)
  ]
)
export const authSessions = observe.table(
  'auth_sessions',
  {
    id: uuid().primaryKey(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    created_at: instant('created_at').notNull().defaultNow(),
    revoked_at: instant('revoked_at'),
    user_agent: text().notNull(),
    remember_me: boolean().notNull().default(true)
  },
  table => [index('auth_sessions_user').on(table.user_id)]
)
export const authRefreshTokens = observe.table(
  'auth_refresh_tokens',
  {
    token_hash: text().primaryKey(),
    session_id: uuid()
      .notNull()
      .references(() => authSessions.id, { onDelete: 'cascade' }),
    consumed_at: instant('consumed_at')
  },
  table => [index('auth_refresh_session').on(table.session_id)]
)
export const authThrottles = observe.table('auth_throttles', {
  key: text().primaryKey(),
  attempts: integer().notNull(),
  resets_at: instant('resets_at').notNull()
})
export const authMfa = observe.table('auth_mfa', {
  user_id: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  version: uuid().notNull(),
  secret_ciphertext: text(),
  pending_ciphertext: text(),
  pending_expires_at: instant('pending_expires_at'),
  pending_password_hash: text(),
  last_totp_step: bigint({ mode: 'bigint' }),
  recovery_hashes: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`)
})
export const authMfaChallenges = observe.table(
  'auth_mfa_challenges',
  {
    token_hash: text().primaryKey(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    password_hash: text().notNull(),
    mfa_version: uuid().notNull(),
    expires_at: instant('expires_at').notNull(),
    remember_me: boolean().notNull().default(false)
  },
  table => [
    index('auth_mfa_challenges_expiry').on(table.expires_at),
    index('auth_mfa_challenges_user').on(table.user_id)
  ]
)
