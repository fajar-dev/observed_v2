# Database and migrations

PostgreSQL stores application state in the `observe` schema. Time-series measurements remain in InfluxDB. The database combines relational metadata and foreign keys with JSONB for flexible panel/alert configuration.

## Active tables

| Table | Main contents |
| --- | --- |
| `schema_migrations` | Applied migration versions |
| `data_sources` | InfluxDB connections and encrypted credentials |
| `smtp_accounts` | SMTP connection, sender, and encrypted password settings |
| `dashboard_folders` | Unique folder names with normalized-name constraints |
| `dashboards` | Name, description, folder, JSONB definition, revision, `created_by` |
| `dashboard_versions` | Previous snapshots |
| `dashboard_data_sources` | Source references enforcing dashboard integrity |
| `alert_rules` | JSONB configuration/runtime, SMTP account reference, recipient list, enabled state, next evaluation, creator |
| `users` | Account identity, role, enabled state, optional password hash, MFA status, alert pop-up preference |
| `auth_setup` | Durable singleton setup-completion marker |
| `auth_identities` | Provider + subject bindings to users |
| `auth_sessions` | Sessions, expiration, revocation, user agent, cookie persistence |
| `auth_refresh_tokens` | Hashed refresh tokens and consumed state |
| `auth_mfa` | Encrypted active/pending authenticator secrets, MFA revision, replay counter, and hashed recovery codes |
| `auth_mfa_challenges` | Hashed short-lived password-login challenges bound to password and MFA revision |
| `auth_throttles` | Authentication attempt counters |
| `user_access` | Dashboard/alert scope and base access level per user |
| `user_dashboard_permissions` | Individual dashboard grants |
| `user_alert_permissions` | Individual alert grants |
| `alert_notifications` | Firing/recovery snapshots and bigint sequence |
| `notification_reads` | Per-user notification read timestamps |

DDL sources: [resource schema](../../server/platform/database/application-schema.ts), [authentication](../../server/platform/database/migrations/authentication.ts), [permissions](../../server/platform/database/migrations/permissions.ts), [notifications](../../server/platform/database/migrations/notifications.ts), [notification preferences](../../server/platform/database/migrations/notification-preferences.ts). The active model has no independent source or notification ACL.

## Relationships and deletion

Dashboards/alerts have nullable creator references. Deleting a user sets creator references to null rather than deleting monitoring configuration. Referenced sources/SMTP accounts cannot be deleted. Grants and dashboard versions cascade with their resources according to foreign keys.

`alert_notifications.alert_rule_id` deliberately has no rule foreign key so historical snapshots survive rule deletion. Read access remains permission-filtered. Read receipts reference users and events with cascading deletion.

## Persistence adapters

[ResourceStore](../../server/domain/resource-repository.ts) defines CRUD and reference checks. [PostgresResourceStore](../../server/platform/database/repositories/resource-store.ts) implements these operations and transactional creator grants. Separate [dashboard](../../server/platform/database/repositories/dashboard.repository.ts) and [alert](../../server/platform/database/repositories/alert.repository.ts) adapters own revisions and atomic evaluation/event persistence. The [composition root](../../server/bootstrap/resources.ts) assembles them without compatibility wrappers or a second storage path. Shared stored entity types live in [resources.ts](../../server/domain/resources.ts).

## Transactions and concurrency

- SQL uses parameters; resource table mappings are controlled by code, not user input.
- Resource creation and the creator's Edit grant share a transaction.
- Dashboard updates check revisions and atomically save previous-version snapshots.
- Per-rule advisory locks prevent concurrent evaluations. A separate lock pool retains the connection throughout each operation. Connections are destroyed when advisory unlock or rollback fails, so uncertain session locks and failed transactions are never returned to the pool. A rollback failure does not replace the original application error.
- Evaluation state and in-app events share a transaction. Event ordering prevents cursor replay from skipping late commits.

Each instance has a main pool of up to 12 connections and a lock pool of up to four, with a five-second connection timeout. Account for replica count when sizing PostgreSQL capacity.

## Migrations

[PostgresDatabase.ready](../../server/platform/database/database.ts) runs automatic migrations through one initialization promise per process. Migrations use a transaction and schema advisory lock so simultaneous instances do not change the schema concurrently. Failure rolls back and permits a later initialization retry.

The relational schema and numbered migrations run automatically; there is no document-table compatibility layer. Never delete setup or schema_migrations markers to repair sign-in. There is no automatic schema rollback CLI.

For a new migration, use a new version, appropriate idempotent SQL, guarded one-time backfills, and tests against fresh and previous-version databases. Do not reinterpret historical data by editing old migrations without a transition. Back up before upgrading; downgrading the application binary does not undo its schema changes.

Migration 10 adds `users.realtime_alert_toasts BOOLEAN NOT NULL DEFAULT true`. This is a per-user presentation preference, not notification authorization. Updating it does not revoke sessions or modify alert grants.

Migration 11 replaces the removed delivery channel with SMTP accounts. It clears the old channel configuration and delivery tracking, drops its retired tables, and preserves rules, users, permissions, dashboards, sources, and in-app events. Existing rules remain in-app-only until an SMTP account and recipients are selected. The migration is guarded and runs once. See [email-delivery.ts](../../server/platform/database/migrations/email-delivery.ts).

Migration 12 repairs the intermediate development `smtp_accounts` table that contained retired-channel columns. It adds the SMTP connection/sender columns and constraints, removes obsolete columns, discards unusable account records, and unlinks only their alert email settings. Working SMTP accounts, alert rules, and in-app state are preserved. See [smtp-account-schema.ts](../../server/platform/database/migrations/smtp-account-schema.ts).

## Retention and backup

Dashboard versions retain up to 100 snapshots; evaluation history retains 50 entries per rule. Notifications are not automatically capped at 50 database rows: 50 is the inbox display limit. No configurable notification-retention job is implemented. Plan database maintenance for event volume.

Back up the database and its matching encryption key, storing them securely and separately. [Backup and recovery](../operations/backup-and-recovery.md) covers ownership restoration and credential verification.


Migration 13 adds optional local MFA, defaulting every existing user to disabled. It adds `users.mfa_enabled`, encrypted authenticator state, and short-lived challenge tables with cascading user references. MFA state changes and proof consumption serialize on the user row. Password session issuance checks the current password/MFA revision under the same account lock discipline. See [mfa.ts](../../server/platform/database/migrations/mfa.ts).

Migration 14 stores Remember me on sessions and pending MFA challenges. Existing sessions retain persistent-cookie behavior; new local-password logins opt in explicitly. Session rotation preserves the stored preference and original absolute expiration. See [remember-me.ts](../../server/platform/database/migrations/remember-me.ts).

Migration 15 removes dashboard tags from the relational column, dashboard definitions, and saved revision snapshots. Existing names, descriptions, folders, queries, layouts, revisions, and permissions are preserved. New and imported dashboard payloads use the shared schema without a tags field; unknown legacy fields are discarded by validation. This change does not remove InfluxDB measurement tags used in queries. See [dashboard-metadata.ts](../../server/platform/database/migrations/dashboard-metadata.ts).
