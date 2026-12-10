# Release, upgrade and rollback runbook

Use this procedure only when publication/deployment is authorized for the active task. A previous push does not grant standing permission for the next task. Keep development changes, repository publication and client deployment as separate operations.

## Define the release

Record the requested behavior, base/target branch, included changes, compatibility assumptions and intended deployment. Read the actual diff and current branch state. Existing uncommitted work may belong to another task; do not discard or sweep it into a release without understanding it.

A release should identify an immutable commit and artifact/image digest, required configuration, SQL changes, provider requirements, checks performed and operational verification limits. The changelog describes final behavior, not every abandoned implementation.

## Repository publication

When the user requests the issue/branch/commits/PR/merge workflow:

1. Update the changelog and relevant guides/contracts/examples.
2. Verify the intended repository, current remote base and authenticated account. Do not expose credentials while checking identity.
3. Create the issue and descriptive branch if part of the requested workflow.
4. Split logical commits, for example domain/API, UI, tests and docs. Use the user's/project's requested author identity and attribution policy.
5. Review the full staged diff for secrets, generated output, unrelated edits and accidental data exports.
6. Push the branch and open a PR describing the concrete behavior and validation.
7. Wait for required checks/review. Do not bypass a failed check or protection because local tests passed.
8. Merge using the authorized method and expected head. Preserve separate commits if requested.
9. Verify the remote merged state, issue closure where applicable, post-merge checks and the local branch/worktree state.

A connector connected to the wrong account must not silently publish under that account. Use the authorized account/tool path or report the concrete access limitation. Do not fabricate a PR URL, merge, test or deployment.

## Pre-upgrade inventory

| Item | Record without exposing secrets |
| --- | --- |
| Application | Running commit/artifact digest, Bun/runtime version, listener and replica topology |
| Database | Server version, selected database/schema owner, migration journal state and backup identifier |
| Encryption/signing | Secure reference to the matching key version, not the key value |
| Providers | InfluxDB language/bucket/database, OAuth callback registrations and enabled hook types |
| Infrastructure | Canonical URL, proxy/TLS policy, temporary/log mounts and available capacity |
| Operations | Maintenance window, rollback decision point, responsible operator and recovery objectives |

Back up PostgreSQL and preserve its matching key before schema changes. Sensor measurements need an independent InfluxDB backup policy. Protect dumps containing hashes, sessions, audit records and configuration even if connection secrets are encrypted.

## Migration review

Typed Drizzle definitions and generated SQL/journal files form the supported history. Startup verifies hashes/order and applies compatible pending migrations transactionally. Unknown/incompatible history fails closed. Readiness can apply migrations when it first touches the database.

Before upgrade:

1. Review generated SQL for constraints, locks, default/backfill cost, nullability, destructive operations and expected existing data.
2. Test fresh initialization and the actual supported prior-state upgrade on a disposable database, including failure rollback and restart.
3. Decide whether the old binary can read/write the new schema. Do not assume a migration is reversible because it is transactional.
4. Identify an application/database rollback or restore pair and test it outside the active installation.

Do not regenerate a clean baseline over deployed history, delete journal entries, reset users/dashboard data, or add automatic legacy repair as an incidental release step. If a conversion requires an operator-run procedure, describe it explicitly and obtain its authorization separately.

## Deploy the reviewed artifact

1. Confirm backups, key references and recovery destination.
2. Drain/stop the appropriate application instances so old/new writers do not race an incompatible schema change. Preserve a grace period for stream and log cleanup.
3. Supply the intended runtime environment and private writable temporary/log storage.
4. Apply supported migrations through the approved startup or explicit migration procedure; inspect failures instead of resetting state.
5. Start the new artifact and verify health. A 200 health check covers database readiness, not all external sources/providers.
6. Run the agreed smoke checks with controlled data/recipients, then monitor error rate, refresh latency, queue pressure, temporary storage and memory.

Use the [on-premises guide](on-premises.md) for container/proxy responsibilities. Do not bake a production `.env` or key into the artifact during a rebuild.

## Smoke-check matrix

- Existing accounts can sign in; setup remains closed; roles and session revocation work.
- Saved dashboards, row geometry, variables and revisions remain intact.
- Data sources still decrypt with the matching key; a safe read-only query works.
- Chart first display, rolling/manual refresh at comparable bounds, tooltip, zoom and inspector work through the deployed proxy.
- Settings, account administration and server-side collection search/paging remain available to the intended roles.
- Notification history/reconnect survives the restart; sound still follows user activation/preferences.
- Alert scheduling/delivery uses only approved test conditions/destinations during acceptance testing.
- Public documentation/Swagger and bundled screenshots load without leaking private API state.

Record observed results and scope. Do not send arbitrary live alert emails or disable real rules merely to make a smoke test convenient.

## Rollback or recovery

If the schema remains backward-compatible, reverting the artifact may be sufficient after validation. If not, restore the tested application/database/key combination into the approved destination. Automatic schema migration is not automatic downgrade support.

Keep the failed state/evidence privately where operationally necessary; do not overwrite the only usable backup. Follow [backup and recovery](backup-and-recovery.md). Restoring a database can restore old session/revocation state and enabled delivery rules, so coordinate account/security effects and pause unintended delivery on an isolated restored copy before verification.

A process restart invalidates process-local query snapshots/caches. A resulting 410 on old inspector IDs is expected; it does not require rolling back the database. Do not include temporary query files as a substitute for durable configuration or sensor backups.

## Release record

Keep the final commit/PR, artifact digest, migration/backup identifiers, time zone/public URL, checks, omissions and operator acceptance in the installation's release record. Exclude secrets and transient assistant tool handles. Update the [changelog](../CHANGELOG.md) and [handoff](../ai/handoff.md) so another developer can establish the resulting state.
