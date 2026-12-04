# Database schema

PostgreSQL stores application state in the `observe` schema. Time-series measurements remain in InfluxDB. Drizzle ORM defines typed tables and builds application queries over the node-postgres driver. Relational metadata and foreign keys enforce integrity; JSONB stores flexible panel/alert configuration.

## Active tables

| Table | Main contents |
| --- | --- |
| `drizzle_migrations` | Applied Drizzle migration hashes and timestamps |
| `data_sources` | InfluxDB connections and encrypted credentials |
| `alert_hooks` | Email/Telegram type, recipient/configuration JSONB, and encrypted SMTP password or bot token |
| `dashboard_folders` | Unique folder names with normalized-name constraints |
| `dashboards` | Name, description, folder, JSONB definition, revision |
| `dashboard_versions` | Previous snapshots |
| `dashboard_data_sources` | Source references enforcing dashboard integrity |
| `alert_rules` | JSONB configuration/runtime, Alert Hook reference, recipient list, enabled state, next evaluation |
| `users` | Account identity, role, enabled state, optional password hash, MFA status, alert pop-up preference |
| `auth_setup` | Durable singleton setup-completion marker |
| `auth_identities` | Provider + subject bindings to users |
| `auth_sessions` | Sessions, expiration, revocation, user agent, cookie persistence |
| `auth_refresh_tokens` | Hashed refresh tokens and consumed state |
| `auth_mfa` | Encrypted active/pending authenticator secrets, MFA revision, replay counter, and hashed recovery codes |
| `auth_mfa_challenges` | Hashed short-lived password-login challenges bound to password and MFA revision |
| `auth_throttles` | Authentication attempt counters |
| `alert_notifications` | Firing/recovery snapshots and bigint sequence |

[schema.ts](../../server/platform/database/schema.ts) exports the typed Drizzle model, composed from [identity](../../server/platform/database/schema/identity.ts), [resources](../../server/platform/database/schema/resources.ts), and [notifications](../../server/platform/database/schema/notifications.ts). Edit these definitions for a new schema change and generate its SQL with Drizzle Kit. [drizzle.config.ts](../../drizzle.config.ts) scopes generation to `observe`; [migrations](../../server/platform/database/migrations) contain generated SQL, snapshots, and the Drizzle journal. There is no independent source or notification ACL.

Existing `schema_migrations` tables remain as archived history after adoption. Fresh installations use only `observe.drizzle_migrations`; the old numeric ledger is never reset or reused.

## Relationships and deletion

Monitoring resources are shared across accounts. There are no creator columns or per-resource grants. Deleting a user does not remove dashboards, alerts, versions, or notification history. Referenced sources and Alert Hooks cannot be deleted while in use.

`alert_notifications.alert_rule_id` deliberately has no rule foreign key so historical snapshots survive rule deletion. Every signed-in user can view historical events. Notification history has no per-user read-state records.

## Persistence adapters

[ResourceStore](../../server/domain/resource-repository.ts) defines CRUD and reference checks. [PostgresResourceStore](../../server/platform/database/repositories/resource-store.ts) implements these operations and resource reference maintenance. Separate [dashboard](../../server/features/dashboards/infrastructure/dashboard.repository.ts) and [alert](../../server/features/alerts/infrastructure/alert.repository.ts) adapters own revisions and atomic evaluation/event persistence. The [composition root](../../server/bootstrap/resources.ts) assembles them without compatibility wrappers or a second storage path. Shared stored entity types live in [resources.ts](../../server/domain/resources.ts).

## Transactions and concurrency

- Repositories use Drizzle select/insert/update/delete builders, typed columns, joins, and upserts. Values remain parameterized. PostgreSQL advisory locks, window expressions, and migration/catalog operations use Drizzle SQL expressions.
- Resource creation and source-reference updates share a transaction.
- Dashboard updates check revisions and atomically save previous-version snapshots.
- Per-rule advisory locks prevent concurrent evaluations. A separate lock pool retains the connection throughout each operation. Connections are destroyed when advisory unlock or rollback fails, so uncertain session locks and failed transactions are never returned to the pool. A rollback failure does not replace the original application error.
- Evaluation state and in-app events share a transaction. Event ordering prevents cursor replay from skipping late commits.

The database wrapper binds Drizzle to the same connection for the complete transaction, preserving rollback and connection-discard behavior. Driver-level BEGIN/COMMIT/ROLLBACK remain inside that wrapper; repositories do not access pool clients directly.

Each instance has a main pool of up to 12 connections and a lock pool of up to four, with a five-second connection timeout. Account for replica count when sizing PostgreSQL capacity.

## Schema initialization

[PostgresDatabase.ready](../../server/platform/database/database.ts) initializes the complete current schema through one promise per process. A transaction and advisory lock serialize concurrent initializers. Failure rolls back and allows a later retry.

The runner reads generated migrations through Drizzle's migration reader, obtains a schema advisory lock, and applies pending statements and their standard hash/timestamp journal entries in one transaction. Failures roll back DDL and the marker; a later call can retry. Applied SQL is immutable: modified hashes and unknown journal entries fail rather than silently changing history.

A supported existing schema is adopted without recreating tables. The runner checks column types/nullability, primary/unique/foreign keys, expected checks and indexes, and foreign-key actions. Equivalent historical key/constraint names are aligned to the Drizzle model so future generated migrations can address them reliably. The initial SQL migration is then recorded as applied. Adoption validates the immutable first migration snapshot before applying later migrations. The Alert Hooks migration moves SMTP senders and rule recipients into typed hooks, preserves separate audiences and delivery receipts, and retires the old SMTP table/column. Retired grant/read-state tables and creator metadata are removed. Accounts, MFA, setup completion, identities, sessions, encrypted connections, dashboards, alerts, revisions, notification events, and archived migration rows remain intact. Incompatible schemas fail transactionally without recording a baseline or resetting data.

## Migration workflow

```sh
bun run db:generate --name describe_the_change
bun run db:check
bun run db:migrate
```

Generate after editing the typed schema, inspect the SQL and snapshot, then test it against an isolated PostgreSQL database before applying it. `db:check` checks migration-history consistency, not the contents of a live installation. `db:migrate` uses the same adoption-aware locked runner as startup. Never edit an applied migration or use a schema-push operation to bypass reviewed migrations. Maintain the matching encryption key and a tested backup before operational changes.

The build packages migration assets beside the server entry point. Runtime initialization works without the repository source tree. Application services receive repository ports and retain no dependency on Drizzle; dependency composition remains in `server/bootstrap`.

See the [Drizzle PostgreSQL guide](https://orm.drizzle.team/docs/get-started/postgresql-existing) and [migration concepts](https://orm.drizzle.team/docs/migrations) for the underlying adapter and generated-file format.


## Retention and backup

Dashboard versions retain up to 100 snapshots; evaluation history retains 50 entries per rule. Notifications are not automatically capped at 50 database rows: 50 is the inbox display limit. No configurable notification-retention job is implemented. Plan database maintenance for event volume.

Back up the database and its matching encryption key, storing them securely and separately. [Backup and recovery](../operations/backup-and-recovery.md) covers ownership restoration and credential verification.
