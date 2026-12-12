# Isolated development and test environments

Use disposable services for integration/live browser work. The application starts background alert evaluation, and database readiness can apply migrations. A localhost URL or a database name ending in `_test` alone does not prove the data is safe to change.

The commands below are POSIX-shell examples. On Windows, use an equivalent WSL/container workflow. They are instructions for an explicitly selected QA environment, not commands to run automatically on a client installation.

## Choose the verification level

| Level | Uses PostgreSQL? | Uses real resource API? | Intended use |
| --- | --- | --- | --- |
| Pure unit tests | Usually no; fake ports/local capture adapters | No | Rules, contracts, scheduling, codecs and services |
| Fixture browser tests | The server may run, but feature API calls are intercepted | Modeled fixtures | Layout, interaction, loading, errors, accessibility |
| Integration tests | Yes, disposable; may DROP/recreate `observe` | Direct service/repository calls | SQL, transactions, constraints, sessions and migration behavior |
| Opt-in live browser tests | Yes, dedicated test database | Yes, synthetic resources | Actual API/UI flow, streams, account setup, local source/capture servers |
| Production benchmark/soak | Operator-approved representative environment | Yes | Throughput, hardware budgets and sustained operation |

Do not substitute one level's result for another's evidence.

## Keep local secrets out of QA copies

A worktree from a known commit is appropriate for committed code. To test uncommitted changes, use a separate source copy excluding `.env` files, `.git`, `node_modules`, `.nuxt`, `.output`, logs and backups. Do not copy an operator's secret files and then attempt to sanitize them afterward.

Example from the repository root:

```sh
TASK_QA_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/observed-qa.XXXXXX")
tar --exclude='./.git' --exclude='./node_modules' --exclude='./.nuxt' \
  --exclude='./.output' --exclude='./.env' --exclude='./.env.*' \
  --exclude='./logs' --exclude='./backups' -cf - . | tar -xf - -C "$TASK_QA_ROOT"
cp .env.example "$TASK_QA_ROOT/.env.example"
```

The tracked `.env.example` is a public template; local `.env` variants are not. Review other operator-owned files before copying. A source copy does not replace Git review in the original checkout, and a detached worktree does not include uncommitted changes automatically.

Install/build in the copy with the pinned dependencies:

```sh
cd "$TASK_QA_ROOT"
bun install --frozen-lockfile
bun --no-env-file run build
```

Nuxt preparation is performed by the package's postinstall script. Run `bun run postinstall` if you deliberately skipped install scripts and need generated type/auto-import files. Do not share generated Nuxt directories between concurrent typecheck/build processes.

## Disposable PostgreSQL example

Use a dedicated container with synthetic credentials and a port that is not already assigned:

```sh
TASK_QA_CONTAINER="observed-qa-$(date +%s)-$$"
docker run --detach --name "$TASK_QA_CONTAINER" \
  -e POSTGRES_USER=observed_test \
  -e POSTGRES_PASSWORD=isolated-test-password \
  -e POSTGRES_DB=observed_qa_test \
  -p 127.0.0.1:15432:5432 postgres:18
```

Verify readiness using that exact container:

```sh
docker exec "$TASK_QA_CONTAINER" pg_isready -U observed_test -d observed_qa_test
```

Wait for readiness with bounded retries if needed. If the port is occupied or startup fails, choose another unused port and update every test URL. Never silently reuse the database already listening there. Do not mount a production PostgreSQL data directory or restore a live dump to make a disposable test start faster.

The repository CI uses PostgreSQL 18. Other supported deployment versions need their own compatibility evidence; this example is not a blanket compatibility claim.

## Start a built QA application

In the source copy, use a separate listener and only synthetic configuration:

```sh
DATABASE_URL=postgresql://observed_test:isolated-test-password@127.0.0.1:15432/observed_qa_test \
OBSERVE_SECRET_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
APP_COMPANY='Example Structural Monitoring' \
OBSERVE_TIMEZONE=UTC \
HOST=127.0.0.1 PORT=3222 \
bun --no-env-file .output/server/index.mjs
```

The all-zero fixture key is deliberately public and test-only. Never use it for an installed client system. Override inherited `NITRO_HOST/NITRO_PORT` if present; do not print the entire environment to diagnose a listener.

Use another terminal for tests. Keep the existing user development server running. Fresh test databases have no configured live recipients; do not add real SMTP, Telegram or InfluxDB credentials. The scheduler has no global disable switch, so test rules must use controlled sources/destinations.

## Run integration files sequentially

These files can recreate the schema. Use only the disposable database and stop any QA application using that same schema during reset tests:

```sh
export TEST_DATABASE_URL='postgresql://observed_test:isolated-test-password@127.0.0.1:15432/observed_qa_test'
(
  set -e
  for spec in tests/integration/*.test.ts; do
    bun --no-env-file test --timeout 30000 \
      --tsconfig-override .nuxt/tsconfig.server.json "$spec"
  done
)
```

Run from the appropriate checkout with prepared Nuxt types. The `set -e` block preserves failure status. Do not run mutually destructive files concurrently against one database.

Use a different database for a live browser server while integration files reset their own schema. Different database names on the same disposable PostgreSQL container are sufficient isolation for schema resets; different names on an unknown production host are not.

## Run fixture browsers

With the QA server reachable:

```sh
BROWSER_BASE_URL=http://127.0.0.1:3222 \
node --test --test-concurrency=1 tests/browser/*.test.mjs
```

Playwright-core uses a local installed Chrome or `BROWSER_EXECUTABLE`. It does not download a browser automatically. Resource-heavy parallel browser processes can cause timeouts unrelated to the behavior under test; start serially unless you have measured reliable parallel capacity.

A successful command can contain skipped opt-in suites. Read the summary rather than reporting every discovered test as executed.

## Opt-in live suites

Inspect each file's guard, expected account and cleanup before enabling it:

| Variable | Representative suite | Additional concern |
| --- | --- | --- |
| `PROGRESSIVE_TEST_DATABASE_URL` | Progressive/rolling query browser tests | Local synthetic Influx server; actual snapshot storage |
| `COLLECTION_TEST_DATABASE_URL` | Server collections and console audit | Synthetic account/records; whole-result search and projections |
| `EXTERNAL_API_TEST_DATABASE_URL`, `EXTERNAL_API_TEST_KEY` | External-system API/header, activity, query and streaming regression | Fresh setup database and matching synthetic `APP_API_KEY` on the QA server |
| `LIFECYCLE_TEST_DATABASE_URL` | Dashboard/alert lifecycle HTTP regression | Fresh setup database; paused synthetic alert with no delivery |
| `ACTIVITY_TEST_DATABASE_URL` | Live activity capture | Requires a fresh setup database |
| `MFA_TEST_DATABASE_URL` | Profile/password MFA flow | Fresh setup, transient provisioning/recovery material |
| `NOTIFICATION_TEST_DATABASE_URL` | Live inbox firing/recovery | Synthetic rules, source server and shared events |
| `ROLE_TEST_DATABASE_URL` | Roles and production-form flows | Inspect credentials/setup compatibility; local mail capture only |
| `LOGGING_TEST_DIRECTORY`, `LOGGING_TEST_ENABLED` | Optional logging | Matching server logging configuration and private harness directory |

A guard URL must describe the same disposable database as the server's `DATABASE_URL`; setting a `_test` variable does not redirect a server already connected elsewhere. Give suites separate fresh databases if their setup/account assumptions differ. Do not make a failed setup test pass by deleting users/setup markers in a shared database.

For a live progressive test:

```sh
PROGRESSIVE_TEST_DATABASE_URL=postgresql://observed_test:isolated-test-password@127.0.0.1:15432/observed_qa_test \
BROWSER_BASE_URL=http://127.0.0.1:3222 \
node --test tests/browser/progressive-query.test.mjs
```

The test creates synthetic resources through the API and owns their cleanup. It is not permission to point its locally created rule at a real recipient.

## Cleanup and evidence

1. Close test browsers and stop the QA application you started. Use its recorded process/session, not a broad kill matching every Bun/Node process.
2. Stop/remove only the disposable container whose identifier you recorded:

   ```sh
   docker stop "$TASK_QA_CONTAINER"
   docker rm "$TASK_QA_CONTAINER"
   ```

3. Remove only a verified task-owned temporary source directory when no longer needed. Do not run a generic recursive clean against the repository or operator data.
4. Leave existing user services, databases and uncommitted work intact.
5. Report pass/fail/skip counts, the tested revision and environment type. Do not include secret-bearing URLs, cookies, MFA material or client data in a handoff.

For recovery verification from a real backup, follow the stricter [backup procedure](../operations/backup-and-recovery.md), including pausing restored rules before starting an isolated copy.
