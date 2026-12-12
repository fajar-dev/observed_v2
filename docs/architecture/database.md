# Database schema

PostgreSQL stores application state in the `observe` schema. Time-series measurements remain in InfluxDB. Drizzle ORM defines typed tables and builds application queries over the node-postgres driver. Relational metadata and foreign keys enforce integrity; JSONB stores flexible panel/alert configuration.

## Active tables

| Table | Main contents |
| --- | --- |
| `drizzle_migrations` | Applied Drizzle migration hashes and timestamps |
| `data_sources` | InfluxDB connections and encrypted credentials |
| `alert_hooks` | Email/Telegram type, recipient/settings JSONB, and encrypted SMTP password or bot token |
| `dashboard_folders` | Unique folder names with normalized-name constraints |
| `dashboards` | Name, description, folder, JSONB definition, revision |
| `dashboard_versions` | Previous snapshots |
| `dashboard_data_sources` | Source references enforcing dashboard integrity |
| `alert_rules` | JSONB configuration/runtime, Email and Telegram hook references, enabled state, next evaluation |
| `users` | Account identity, role, enabled state, optional password hash, MFA status, alert pop-up preference |
| `auth_setup` | Durable singleton setup-completion marker |
| `auth_identities` | Provider + identity namespace + subject bindings to users |
| `auth_providers` | Four fixed provider entries, revisions, identity namespace and encrypted configuration |
| `auth_transient` | Expiring encrypted login flows and atomic SAML request/assertion replay state |
| `auth_sessions` | Sessions, revocation, user agent, cookie persistence |
| `auth_refresh_tokens` | Hashed refresh tokens and consumed state |
| `auth_mfa` | Encrypted active/pending authenticator secrets, MFA revision, replay counter, and hashed recovery codes |
| `auth_mfa_challenges` | Hashed short-lived password-login challenges bound to password and MFA revision |
| `auth_throttles` | Authentication attempt counters |
| `activity_logs` | Login/change history with actor snapshots, area/action, resource UUID, typed JSONB before/after changes, status, outcome and timestamp |
| `alert_notifications` | Firing/recovery snapshots and bigint sequence |

[schema.ts](../../server/platform/database/schema.ts) exports the typed Drizzle model, composed from [identity](../../server/platform/database/schema/identity.ts), [resources](../../server/platform/database/schema/resources.ts), and [notifications](../../server/platform/database/schema/notifications.ts). Edit these definitions for a new schema change and generate its SQL with Drizzle Kit. [drizzle.config.ts](../../drizzle.config.ts) scopes generation to `observe`; [migrations](../../server/platform/database/migrations) contain generated SQL, snapshots, and the Drizzle journal. There is no independent source or notification ACL.

Fresh installations use the generated `0000_shms_baseline.sql` and `observe.drizzle_migrations`. This unreleased baseline contains the current nineteen application tables, constraints, indexes, session/MFA capabilities, activity changes, and four disabled fixed authentication providers. There are no historical ALTER migrations in the active migration folder. Future schema changes must be generated and reviewed as new migrations after this baseline.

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

Initialization does not adopt, rename, repair, or delete historical tables. An existing journal must be an exact ordered prefix of this release's migration history. Unknown, modified, duplicate, or out-of-order entries fail before any pending statement is applied. Empty/comment-only generated migrations are rejected before they can be recorded, including during development reloads. An unjournaled populated schema also fails rather than being silently reinterpreted.

This unreleased baseline replaces the earlier development journal. Startup never resets data or guesses that an incompatible journal is equivalent. Adopting it on an existing development database requires an explicitly authorized operator procedure: make a private backup, compare the existing schema with a fresh baseline, deliberately reset the agreed content, verify protected rows, and adopt the new journal transactionally. Do not use that procedure as a routine production upgrade.

## Migration workflow

```sh
bun run db:generate --name describe_the_change
bun run db:check
bun run db:migrate
```

Generate after editing the typed schema, inspect the SQL and snapshot, then test it against an isolated PostgreSQL database before applying it. `db:check` checks migration-history consistency, not the contents of a live installation. `db:migrate` uses the same locked runner as startup. Never edit an applied migration or use a schema-push operation to bypass reviewed migrations. Maintain the matching encryption key and a tested backup before operational changes.

The build packages migration assets beside the server entry point. Runtime initialization works without the repository source tree. Application services receive repository ports and retain no dependency on Drizzle; dependency composition remains in `server/bootstrap`.

See the [Drizzle PostgreSQL guide](https://orm.drizzle.team/docs/get-started/postgresql-existing) and [migration concepts](https://orm.drizzle.team/docs/migrations) for the underlying adapter and generated-file format.


## Retention and backup

Dashboard versions retain up to 100 snapshots; evaluation history retains 50 entries per rule. Notifications are not automatically capped at 50 database rows: 50 is the inbox display limit. No configurable notification-retention job is implemented. Plan database maintenance for event volume.

Back up the database and its matching encryption key, storing them securely and separately. [Backup and recovery](../operations/backup-and-recovery.md) covers ownership restoration and credential verification.

The baseline has no absolute session-expiry column. Session validity is based on revocation and current account state rather than session age; refresh rotation and replay detection remain enforced.

## User activity history

The baseline includes `observe.activity_logs` and event-time, actor/time, and area/time indexes. Actor IDs are indexed but deliberately have no user foreign key: historical name/email/role snapshots survive account deletion. The response embeds the actor once. The application exposes no history edit/delete operation. Activity retention is not automatically capped; include this table in capacity planning and database backups. This is operational history, not cryptographically tamper-evident storage against a database owner.

## Database-managed SSO

The baseline seeds four disabled fixed providers and creates the provider/namespace identity constraints, encrypted configuration storage and expiring authentication state. Provider display names come from the shared catalog and have no editable database column. Saving issuer/client identity settings selects a deterministic namespace; there is no legacy binding-adoption path. Secrets/private keys and pending flows stay encrypted; transient keys expire and are pruned on insertion. See [Authentication settings](../settings/authentication.md).

## Dashboard and alert lifecycle

Migration `0001_resource_soft_delete` adds nullable `deleted_at` columns without resetting existing data. Null means Active; a timestamp means Deleted. Metadata collections support `lifecycle=active|deleted` (default Active), and deleted rows are excluded from normal resource reads, updates, dashboard revisions, Overview and scheduled alert candidates.

The injected `ResourceLifecycle` port is implemented by a transaction-based adapter. Row locks serialize transitions; permanent deletion requires a deleted row and returns 409 for active rows. Dashboard deletion/restoration advances revision to invalidate stale editors. Alert lifecycle commands additionally share the alert evaluation advisory lock, and restoration pauses the rule and clears evaluation runtime. Schema foreign keys retain dependencies while soft deleted; dashboard versions and source joins cascade only at permanent deletion. Notification payloads and Activity Log rows have independent historical lifetimes.
