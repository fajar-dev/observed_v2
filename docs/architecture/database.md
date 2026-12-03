# Database schema

PostgreSQL stores application state in the `observe` schema. Time-series measurements remain in InfluxDB. The database combines relational metadata and foreign keys with JSONB for flexible panel/alert configuration.

## Active tables

| Table | Main contents |
| --- | --- |
| `schema_migrations` | Applied schema versions |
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

DDL lives in [schema.ts](../../server/platform/database/schema.ts), composed from [identity](../../server/platform/database/schema/identity.ts), [resources](../../server/platform/database/schema/resources.ts), [access](../../server/platform/database/schema/access.ts), and [notifications](../../server/platform/database/schema/notifications.ts). Each file defines one cohesive part of the current model. There is no independent source or notification ACL.

## Relationships and deletion

Dashboards/alerts have nullable creator references. Deleting a user sets creator references to null rather than deleting monitoring configuration. Referenced sources/SMTP accounts cannot be deleted. Grants and dashboard versions cascade with their resources according to foreign keys.

`alert_notifications.alert_rule_id` deliberately has no rule foreign key so historical snapshots survive rule deletion. Read access remains permission-filtered. Read receipts reference users and events with cascading deletion.

## Persistence adapters

[ResourceStore](../../server/domain/resource-repository.ts) defines CRUD and reference checks. [PostgresResourceStore](../../server/platform/database/repositories/resource-store.ts) implements these operations and transactional creator grants. Separate [dashboard](../../server/features/dashboards/infrastructure/dashboard.repository.ts) and [alert](../../server/features/alerts/infrastructure/alert.repository.ts) adapters own revisions and atomic evaluation/event persistence. The [composition root](../../server/bootstrap/resources.ts) assembles them without compatibility wrappers or a second storage path. Shared stored entity types live in [resources.ts](../../server/domain/resources.ts).

## Transactions and concurrency

- SQL uses parameters; resource table mappings are controlled by code, not user input.
- Resource creation and the creator's Edit grant share a transaction.
- Dashboard updates check revisions and atomically save previous-version snapshots.
- Per-rule advisory locks prevent concurrent evaluations. A separate lock pool retains the connection throughout each operation. Connections are destroyed when advisory unlock or rollback fails, so uncertain session locks and failed transactions are never returned to the pool. A rollback failure does not replace the original application error.
- Evaluation state and in-app events share a transaction. Event ordering prevents cursor replay from skipping late commits.

Each instance has a main pool of up to 12 connections and a lock pool of up to four, with a five-second connection timeout. Account for replica count when sizing PostgreSQL capacity.

## Schema initialization

[PostgresDatabase.ready](../../server/platform/database/database.ts) initializes the complete current schema through one promise per process. A transaction and advisory lock serialize concurrent initializers. Failure rolls back and allows a later retry.

This rewrite starts from one current baseline (`schema_migrations.version = 1`). The numbered development migrations, retired-channel repairs, permission backfills, and dashboard-tag cleanup paths have been removed. Use a new, empty application database for the rewritten code; historical development schemas are not an upgrade contract. Initialization is idempotent for the current schema and never resets application data.

Identity definitions include MFA, notification preferences, and Remember me directly. Resource definitions include creator references, SMTP accounts, and dashboard revisions directly. New accounts start without resource grants; Admin access and transactional creator grants remain application rules.

Future schema changes must introduce an explicit reviewed transition from this baseline, with fresh-schema and restart/concurrency coverage. Do not delete setup or schema markers to repair authentication.

## Retention and backup

Dashboard versions retain up to 100 snapshots; evaluation history retains 50 entries per rule. Notifications are not automatically capped at 50 database rows: 50 is the inbox display limit. No configurable notification-retention job is implemented. Plan database maintenance for event volume.

Back up the database and its matching encryption key, storing them securely and separately. [Backup and recovery](../operations/backup-and-recovery.md) covers ownership restoration and credential verification.
