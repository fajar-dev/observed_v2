# Local runtime and health

Run Observed directly with Bun and a local PostgreSQL server. Follow [local installation](../installation/local.md) for dependencies, database setup, and `.env` configuration.

## Development server

```sh
bun run dev
```

Open `http://localhost:3000`, or the port configured through `PORT`. Stop the process with Ctrl+C. Restart after changing environment values.

## Compiled build

```sh
bun run build
bun --env-file=.env .output/server/index.mjs
```

Use a dedicated QA database for built-server verification. Keep the application key matching encrypted data. Current-schema initialization runs when the database is first used, including through a health probe. Rebuilding does not reset accounts or resources.

## Health and diagnostics

`GET /health` is public, uses `Cache-Control: no-store`, and returns `{"success":true,"code":200,"message":"Request completed successfully","data":{"status":"ok"}}` (200) or a failure envelope with `code: 503`, `message: "Service unavailable"` and `error.stack` (503). It checks PostgreSQL connectivity and migration readiness, not individual InfluxDB, SMTP, or OAuth services.

```sh
curl --fail http://localhost:3000/health
```

Inspect terminal output and test data-source/Alert Hook connections through Settings. Never include environment secrets, credentials, password hashes, tokens, or raw cookies in issue reports.

## Runtime behavior

The alert scheduler runs while the Bun process is alive, independently of open dashboards. Pause rules individually. Use controlled sources and local mail capture for testing notifications.

All origins and forwarded headers retain their existing trust policy. See [security](../security.md) before exposing a local server outside the development computer.

## Optional daily file logs

File logging defaults to off. Set `OBSERVE_LOG_ENABLED=true` to write daily JSON lines into `./logs`, or set `OBSERVE_LOG_DIR` to another private writable directory. Restart Bun after configuration changes. See [logging](logging.md).

## Database changes

Back up PostgreSQL and preserve the matching encryption key before schema changes. Automatic migration does not provide automatic rollback. Use [backup and recovery](backup-and-recovery.md) and test restoration into a separate database.

For container storage, proxy streaming, multi-replica caveats and operator acceptance, use [on-premises deployment](on-premises.md). See [release upgrades](releases-and-upgrades.md) and [capacity planning](performance-and-capacity.md) before operating a client installation.
