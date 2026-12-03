# Database schema

PostgreSQL stores application state in the `observe` schema. Time-series measurements remain in InfluxDB. The database combines relational metadata and foreign keys with JSONB for flexible panel/alert configuration.

## Active tables

| Table | Main contents |
| --- | --- |
| `schema_migrations` | Applied schema versions |
| `data_sources` | InfluxDB connections and encrypted credentials |
| `smtp_accounts` | SMTP connection, sender, and encrypted password settings |
| `dashboard_folders` | Unique folder names with normalized-name constraints |
| `dashboards` | Name, description, folder, JSONB definition, revision |
| `dashboard_versions` | Previous snapshots |
| `dashboard_data_sources` | Source references enforcing dashboard integrity |
| `alert_rules` | JSONB configuration/runtime, SMTP account reference, recipient list, enabled state, next evaluation |
| `users` | Account identity, role, enabled state, optional password hash, MFA status, alert pop-up preference |
| `auth_setup` | Durable singleton setup-completion marker |
| `auth_identities` | Provider + subject bindings to users |
| `auth_sessions` | Sessions, expiration, revocation, user agent, cookie persistence |
| `auth_refresh_tokens` | Hashed refresh tokens and consumed state |
| `auth_mfa` | Encrypted active/pending authenticator secrets, MFA revision, replay counter, and hashed recovery codes |
| `auth_mfa_challenges` | Hashed short-lived password-login challenges bound to password and MFA revision |
| `auth_throttles` | Authentication attempt counters |
| `alert_notifications` | Firing/recovery snapshots and bigint sequence |

The immutable baseline DDL lives in [schema.ts](../../server/platform/database/schema.ts), composed from [identity](../../server/platform/database/schema/identity.ts), [resources](../../server/platform/database/schema/resources.ts), and [notifications](../../server/platform/database/schema/notifications.ts). Each file defines one cohesive part of the baseline. The ordered [migration catalog](../../server/platform/database/migrations.ts) references versioned SQL modules; [PostgresSchemaMigrator](../../server/platform/database/schema-migrator.ts) applies pending entries. There is no independent source or notification ACL.

## Relationships and deletion

Monitoring resources are shared across accounts. There are no creator columns or per-resource grants. Deleting a user does not remove dashboards, alerts, versions, or notification history. Referenced sources and SMTP accounts cannot be deleted while in use.

`alert_notifications.alert_rule_id` deliberately has no rule foreign key so historical snapshots survive rule deletion. Every signed-in user can view historical events. Notification history has no per-user read-state records.

## Persistence adapters

[ResourceStore](../../server/domain/resource-repository.ts) defines CRUD and reference checks. [PostgresResourceStore](../../server/platform/database/repositories/resource-store.ts) implements these operations and resource reference maintenance. Separate [dashboard](../../server/features/dashboards/infrastructure/dashboard.repository.ts) and [alert](../../server/features/alerts/infrastructure/alert.repository.ts) adapters own revisions and atomic evaluation/event persistence. The [composition root](../../server/bootstrap/resources.ts) assembles them without compatibility wrappers or a second storage path. Shared stored entity types live in [resources.ts](../../server/domain/resources.ts).

## Transactions and concurrency

- SQL uses parameters; resource table mappings are controlled by code, not user input.
- Resource creation and source-reference updates share a transaction.
- Dashboard updates check revisions and atomically save previous-version snapshots.
- Per-rule advisory locks prevent concurrent evaluations. A separate lock pool retains the connection throughout each operation. Connections are destroyed when advisory unlock or rollback fails, so uncertain session locks and failed transactions are never returned to the pool. A rollback failure does not replace the original application error.
- Evaluation state and in-app events share a transaction. Event ordering prevents cursor replay from skipping late commits.

Each instance has a main pool of up to 12 connections and a lock pool of up to four, with a five-second connection timeout. Account for replica count when sizing PostgreSQL capacity.

## Schema initialization

[PostgresDatabase.ready](../../server/platform/database/database.ts) initializes the complete current schema through one promise per process. A transaction and advisory lock serialize concurrent initializers. Failure rolls back and allows a later retry.

The baseline migration uses version `2026120301`. Fresh installations record that version once. Existing migration rows are retained: the new identifier avoids collisions with earlier rewrite versions 1–3 and historical local versions 1–15. The baseline creates missing current tables/indexes and retires only resource-grant tables, notification read tracking, creator columns, and creator JSON metadata. It preserves accounts, MFA, sessions, setup completion, connections, dashboards, alerts, revisions, and notification history.

An initializer obtains the schema advisory lock, reads the applied-version ledger, and executes only pending catalog entries. SQL and its ledger insert commit together. Failure rolls back DDL and the marker; a later call can retry. Applied baseline modules are immutable; future changes append a versioned migration in increasing order. Do not reuse a version number, delete historical migration rows, or remove setup markers to repair sign-in.

Historical schemas must already contain the supported identity and monitoring structures. Incompatible layouts fail transactionally rather than silently resetting data. Local maintenance must target only this project's `observe` schema; databases and schemas belonging to other projects are outside its scope.


## Retention and backup

Dashboard versions retain up to 100 snapshots; evaluation history retains 50 entries per rule. Notifications are not automatically capped at 50 database rows: 50 is the inbox display limit. No configurable notification-retention job is implemented. Plan database maintenance for event volume.

Back up the database and its matching encryption key, storing them securely and separately. [Backup and recovery](../operations/backup-and-recovery.md) covers ownership restoration and credential verification.
