# Backup and recovery

## What to preserve

PostgreSQL backups include source/SMTP settings, dashboards/versions, rules/evaluations, accounts, permissions, sessions, and notifications. They do not contain InfluxDB measurements; InfluxDB needs a separate backup policy.

Keep the `OBSERVE_SECRET_KEY` matching each backup. Without it, saved credentials cannot be decrypted. Protect dumps containing account hashes, sessions, and sensitive configuration even though source credentials are encrypted.

## Local PostgreSQL

Use `pg_dump --format=custom --no-owner --no-acl` with the application database and an appropriate role/PGPASSFILE. Avoid passwords on command lines or in logs. Use a new private output filename for each backup and check command success. Keep copies on separate storage.

Stop the Bun application before restoring. Restore into a separate database first, using the schema owner and PostgreSQL client tools compatible with the server version. A restore can replace target contents; verify the destination and matching encryption key before proceeding.

## Recovery verification

1. Restore into a separate database, not the active one.
2. Supply its matching key. Pause rules on the restored copy before starting the verification server to avoid unintended notifications.
3. Check health and sign-in.
4. Inspect dashboards, permissions, notifications, and versions.
5. Verify credential decryption with a known source query.
6. Test scheduling/delivery only with controlled test sources and email recipients.

Deleting users or the setup marker is not an administrator recovery procedure. If all administrator access is lost, use a known backup and the database operator's assistance; do not reopen public bootstrap over production configuration. Record recovery duration and acceptable data loss in the installation's operating procedure.

For an isolated recovery/QA database, run as schema owner through psql **before** starting the verification application:

```sql
UPDATE observe.alert_rules SET enabled = false;
```

Do not run this on an active database unless intentionally pausing every rule. After verification, enable only the rules you intend to test through the UI.
