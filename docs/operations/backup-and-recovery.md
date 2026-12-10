# Backup and recovery

## What to preserve

PostgreSQL backups include data sources, Email/Telegram Alert Hooks and their destinations, dashboards/revisions, rules/evaluations and delivery receipts, accounts/roles, MFA state, sessions, activity records and notifications. They do not contain InfluxDB measurements; InfluxDB needs a separate backup policy.

Keep the `OBSERVE_SECRET_KEY` matching each backup. Without it, saved source/hook credentials and authenticator secrets cannot be decrypted. A new random key is not a replacement for the matching recovery key. Protect dumps containing account hashes, sessions, and sensitive configuration even though source credentials are encrypted.

## Local PostgreSQL

Use `pg_dump --format=custom --no-owner --no-acl` with the application database and an appropriate role/PGPASSFILE. Avoid passwords on command lines or in logs. Use a new private output filename for each backup and check command success. Keep copies on separate storage.

Stop the Bun application before restoring. Restore into a separate database first, using the schema owner and PostgreSQL client tools compatible with the server version. A restore can replace target contents; verify the destination and matching encryption key before proceeding.

## Recovery verification

1. Restore into a separate database, not the active one.
2. Supply its matching key. Pause rules on the restored copy before starting the verification server to avoid unintended notifications.
3. Check health and sign-in.
4. Inspect dashboards, role access, hooks, notification cursor continuity, activity history and revisions.
5. Verify credential decryption with a known source query.
6. Test scheduling/delivery only with controlled test sources, local Email capture and simulated Telegram destinations.

Deleting users or the setup marker is not an administrator recovery procedure. If all administrator access is lost, use a known backup and the database operator's assistance; do not reopen public bootstrap over production configuration. Record recovery duration and acceptable data loss in the installation's operating procedure.

For an isolated recovery/QA database, run as schema owner through psql **before** starting the verification application:

```sql
UPDATE observe.alert_rules SET enabled = false;
```

Do not run this on an active database unless intentionally pausing every rule. After verification, enable only the rules you intend to test through the UI.

## Recovery boundaries

Temporary query snapshots and process-local caches are disposable and are not restored from PostgreSQL. A browser with a pre-restore snapshot ID must rerun its query. Sensor samples belong to the independently managed InfluxDB backup/retention policy. Uploaded or externally hosted images and linked resources require their own preservation plan.

Restored sessions and enabled alert rules are security-sensitive state. Keep an isolated restore inaccessible to ordinary users, restrict outbound connectivity, and disable rules before starting its application process. Review session revocation and which rules should be re-enabled before promoting a recovery copy. Do not test real delivery merely to prove that encrypted credentials survived.

Measure both recovery point (how much data may be lost) and recovery time (how long restoration and verification take) with an actual controlled restore. A successful dump is not proof of restorability. Retain the release identifier, PostgreSQL version, migration journal, corresponding key reference, backup timestamps and verification evidence together without embedding plaintext secrets. Follow [release/upgrade procedures](releases-and-upgrades.md) and [on-premises operations](on-premises.md) for schema compatibility and deployment checks.
