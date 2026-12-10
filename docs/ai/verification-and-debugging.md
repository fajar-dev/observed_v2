# Verification and debugging for agents

Reliable evidence describes what ran, where it ran and what it proves. Use the [testing reference](../development/testing.md) for all current suites and [isolated environments](../development/isolated-environments.md) for safe setup. Historical test counts are not requirements.

## Establish a baseline

Before editing, inspect Git status/diffs, the package scripts and affected tests. Record whether a failure is already present. Keep a synthetic reproduction small enough to explain, but representative enough to contain the actual bug: for example, a waveform with several oscillations per disk block rather than a straight line when testing drawing fidelity.

Do not use an active database to discover whether a test drops/recreates tables. Read the file first. Integration files require isolated names ending in `_test` and can recreate the `observe` schema. Some browser tests are fully intercepted fixtures; others create accounts, sources and rules against a live test server.

## Select checks by responsibility

| Change | Minimum useful evidence |
| --- | --- |
| Copy/style only | Formatting/lint as applicable, locale alignment, targeted visual behavior at affected sizes |
| Shared schema or pure rule | Boundary/invalid/null tests and relevant consumers; contract generation when public |
| Application workflow | Fake-port tests for success, failure, cancellation/concurrency and invariants |
| Drizzle adapter/schema | Isolated PostgreSQL tests, migration checks and affected public projections |
| Auth/access | Direct request/repository regressions, revoked/expired/replayed credentials and affected UI paths |
| Query transport/cache | Original-value fidelity, completion validation, limits/queues, cancellation, expiry and malformed streams |
| Chart geometry | Coordinate/extrema checks plus composed browser rendering, tooltip, zoom, resize and export |
| Collection UI | Server-side search beyond page one, minimal options, paging/count behavior and mobile controls |
| Documentation | Local links/examples/OpenAPI, built article/search/assets/navigation and relevant screenshots |
| Release/build config | Clean isolated build, output verification, dependency/license/bundle-budget checks |

Do not add trivial tests that merely duplicate a reversible implementation detail. Prefer an existing meaningful regression over a new snapshot of internal names.

## Repository check commands

Run from the root after dependency installation and Nuxt preparation:

```sh
bun --no-env-file run format:check
bun --no-env-file run lint
bun --no-env-file run typecheck
bun --no-env-file run test
bun --no-env-file run docs:check
bun --no-env-file run audit:architecture --inventory
bun --no-env-file run db:check
bun --no-env-file run build
bun --no-env-file run verify:output
```

`format` writes formatting changes; `format:check` does not. `openapi:generate` and `localization:generate` write maintained generated artifacts. Review their diffs. `audit:dependencies` queries current advisory metadata; report registry/network failures as unavailable, not clean.

`--no-env-file` prevents Bun's automatic dotenv loading; individual frameworks/tools may still load configuration by their own rules. For strict isolation, use a checkout/copy that contains no local `.env` files and explicitly supply synthetic environment values. Do not print an operator's environment to prove isolation.

Avoid concurrent processes writing the same Nuxt output/cache. Independent pure tests can run concurrently; schema-reset integration suites sharing a database must run sequentially. Build and typecheck are safest sequentially when they share generated directories.

## Debug by stage, not by guess

### A slow or different chart

Follow this order:

1. **Request identity:** same source, query, variables, relative/absolute bounds and original query index?
2. **Source execution:** how long until InfluxDB produces the first byte? A Worker or smaller encoding cannot remove source scan time.
3. **Transport:** timeouts, disconnects, proxy buffering, gzip, parser errors and complete terminal records?
4. **Snapshot:** row count, exact original values, ownership, quota, TTL and whether the result is complete?
5. **Rolling plan:** overlap, partial first/last aggregate windows, unchanged macro interval and reconciliation state?
6. **Drawing:** correct first/min/max/last points for current buckets, consistent equal-extrema selection and matching viewport?
7. **Presentation:** units, decimals, null handling, field overrides, axes, stacking, tooltip mode and active zoom?

Compare manual/automatic output at identical UTC bounds. Two clicks at different times naturally select different moving windows. Check raw values and Worker coordinates separately from a screenshot; equal extrema alone do not prove identical geometry. Do not raise every budget or silently coarsen the query to hide a defect.

### A stale UI or wrong result

Check request cancellation, response versioning, query indices and scope disposal. A newer request may finish before an older one. An array can change position after partial failure/recovery. Ensure the old error cannot clear a new success and a failed refresh does not relabel old data as freshly loaded.

### An API error

Separate parsing, validation, session renewal, authorization, missing data, revision conflict and provider failure. Inspect the sanitized status/contract, not raw secrets or stack traces from an active installation. Once streaming headers have been sent, inspect the terminal frame; HTTP 200 is insufficient evidence.

### A database failure

Check the selected isolated database, server/client compatibility, schema-owner privileges and the migration journal. Do not delete journal rows or issue arbitrary repair DDL. Reproduce migrations transactionally on a disposable database and retain the original failure evidence.

### Browser warnings and rendering failures

Capture `pageerror`, console warnings/errors and unexpected HTTP requests. Test a cold navigation as well as a warm reload when changing dependencies. Verify actual container dimensions before chart initialization, fallback behavior if Workers are unavailable, keyboard access and mobile widths. Do not suppress warnings globally to make the suite green.

## Handling failing or obsolete tests

1. Reproduce the failure against the actual code/revision under test.
2. Decide whether the assertion describes the current intended behavior.
3. If behavior regressed, fix the owner rather than weakening the assertion.
4. If an intentionally removed feature is still asserted, replace it with a positive check for the new behavior. Example: a retired calendar-span restriction should become a test that a valid long absolute range is accepted, while reversed dates still fail.
5. Rerun the targeted case and any affected broader checks. Explain what was fixed; do not report the original failed run as a complete pass.

Do not repeatedly rerun a flaky test until it passes and omit the failure. Resolve the cause or report the unresolved variability.

## Evidence and completion report

Record the command, tested revision, environment type, exit status and relevant results. Distinguish:

- **Passed:** the command actually ran successfully.
- **Skipped:** a guarded suite did not execute, even if the overall command returned zero.
- **Blocked/unavailable:** a required prerequisite or service prevented execution.
- **Not performed:** outside the verification scope, such as a production throughput benchmark or 24/7 soak.

A browser fixture proves the composed UI with its modeled API. An isolated live test adds actual HTTP/database behavior. Neither proves all client hardware or a real delivery provider's availability. Static architecture reachability proves neither business correctness nor security by itself.

Before publishing, review the diff, generated artifacts, identity, branch and remote checks. Publishing still requires task authorization. When interrupted, leave the [handoff template](handoff.md) with reproducible next steps and safe resource ownership information.
