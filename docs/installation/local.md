# Local installation

## Prerequisites

Install Git, the Bun version declared by `packageManager` in [package.json](../../package.json) (currently 1.4.4), Node.js compatible with the Nuxt dependencies for tooling, and PostgreSQL. Use a PostgreSQL server installed locally and a dedicated application database.

Provide an InfluxDB instance containing metric data. The application does not create buckets or insert metric samples automatically.

## Start the application

From the repository root:

```sh
bun install --frozen-lockfile
cp .env.example .env
openssl rand -base64 32
```

Set `OBSERVE_SECRET_KEY` in `.env` to the generated value. Never commit secrets. Create a dedicated database role, for example through `psql` as a PostgreSQL administrator:

```sql
CREATE ROLE observed LOGIN;
\password observed
CREATE DATABASE observed OWNER observed;
```

Use the password you created. Percent-encode special characters in the password section of the database URL:

```dotenv
DATABASE_URL=postgresql://observed:YOUR_URL_ENCODED_PASSWORD@127.0.0.1:5432/observed
OBSERVE_SECRET_KEY=YOUR_32_BYTE_BASE64_KEY
```

```sh
bun run dev
```

Open `http://localhost:3000/sign-in` and enter the first administrator's name, email, and password (12–128 characters). Setup completion is persisted and does not reopen after a restart. There is no setup token or default account.

Set `PORT` in `.env` to choose a different HTTP port, for example `PORT=4000`, and restart the application. Use the same port in your browser and health-check URL.

The current schema initializes automatically when the database is first used, including through the health check. Typed Drizzle definitions and generated SQL migrations define the model. Startup applies pending migrations only after validating the existing ordered migration journal. Incompatible or unknown migration histories fail transactionally; startup does not adopt or rewrite historical schemas. The application role must be able to create and maintain `observe`, including its Drizzle migration journal. You can apply migrations explicitly with `bun run db:migrate` before starting the application. See [database migrations](../architecture/database.md) and continue with [Settings](../settings/data-sources.md).

## Check a compiled build locally

```sh
bun run build
bun --env-file=.env .output/server/index.mjs
```

Build output is written to `.output`. `bun run start` runs that output, but the calling process must load the production environment; do not assume Nuxt reads `.env` when running the built server. Set `HOST`/`PORT` or `NITRO_HOST`/`NITRO_PORT` for the listener. Authentication callbacks trust the forwarded public host and protocol, falling back to the incoming request URL, without an origin environment setting.

Run the server directly with Bun. Stop it with Ctrl+C and restart it after rebuilding or changing environment settings.

## Verify readiness

```sh
curl --fail http://localhost:3000/health
bun run lint
bun run typecheck
bun run test
```

A successful health check returns `{"success":true,"code":200,"message":"Request completed successfully","data":{"status":"ok"}}`. HTTP 503 means the application/database is not ready; see [troubleshooting](../operations/troubleshooting.md). Integration tests require a separate database, not this application database.
