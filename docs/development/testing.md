# Testing and quality checks

For a disposable source copy, database and QA server, follow [isolated environments](isolated-environments.md). The [verification/debugging handbook](../ai/verification-and-debugging.md) maps change types to checks and separates passed, skipped, blocked and untested behavior.

Run from the repository root after installing dependencies and preparing Nuxt. Do not use an active application database. Report checks skipped for missing dependencies/environment as skipped, not passed.

## Core checks

```sh
bun run audit:dependencies
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run docs:check
bun run audit:architecture --inventory
bun run db:check
bun run build
```

Lint covers semantic UI and Tailwind rules. Typecheck verifies Nuxt/TypeScript contracts. Unit tests cover authentication/roles, layout/refresh/import, queries, services, transport, health, and notifications. Build verifies deployable output. The architecture audit checks static dependencies/reachability and prohibited inline notifications; it does not prove all runtime behavior correct.

The architecture audit enumerates source files through Node's filesystem API and does not require ripgrep or another system search utility on CI runners.

The architecture check also rejects direct framework, HTTP, database and provider-adapter package imports in shared contracts and domain/application modules. Metric geometry tests cover irregular sensor intervals, empty/flat readings, retained peaks in large sparklines and bounded gauge tracks. Browser visualization tests cover the composed table, metric and chart renderers, including original-row result paging and raw inspector precision.

The live notification regression deliberately delays the sign-out response after server-side revocation. Streams and history requests must stop before revocation without background 401 responses or session-refresh attempts; pop-ups remain absent after sign-out. Authentication fixtures also verify that a failed sign-out retains the account and permits retry.

`docs:check` validates local Markdown links, schema examples, environment templates, and endpoint coverage. Regenerate the inventory when runtime source changes. Historical test counts are not permanent requirements.

## PostgreSQL integration

Create an isolated database whose name ends in `_test` and point `TEST_DATABASE_URL` at it. Integration files DROP/recreate the `observe` schema. The suffix is a guard, not a substitute for selecting the correct database.

Run files sequentially when sharing a database to avoid schema-reset races:

```sh
export TEST_DATABASE_URL='postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/observed_test'
(
  set -e
  for spec in tests/integration/*.test.ts; do
    bun test --timeout 30000 --tsconfig-override .nuxt/tsconfig.server.json "$spec"
  done
)
```

The `set -e` subshell propagates failures. `test:integration` is also available, but do not run mutually destructive schema-reset files concurrently on one database. Coverage includes the clean schema baseline and idempotent restart, one-time setup, refresh/sessions, resource persistence/revisions, encryption, role-based access, atomic notifications, and per-user pop-up preferences. Migration coverage includes fresh initialization, restart, concurrent initialization, exact journal validation, retained monitoring/account records, and atomic rollback/retry after a failed DDL statement. Historical schema adoption is outside application startup.

## Fixture browser tests

Run the application server, for example on port 3000. Playwright-core uses installed Chrome: macOS Chrome detection, `BROWSER_EXECUTABLE` for an explicit executable, or the installed `chrome` channel. It does not download a browser automatically.

```sh
BROWSER_BASE_URL=http://localhost:3000 \
  node --test --test-concurrency=1 tests/browser/*.test.mjs
```

The request-policy test makes direct HTTP calls with foreign, null, and missing origins, checks CORS preflights, and confirms protected endpoints still require authentication. It uses invalid sign-in payloads and does not create accounts or send notifications.

Import regression coverage uses foreign source IDs on panels and query variables, multiple local sources, explicit variable bindings, named failures, stale diagnostic invalidation, and native JSON validation. Dense bar tests use large readings and explicit bounds to check plot clipping and readable time labels.

Email template browser coverage renders synthetic firing/recovery/example, minimal, and long-content messages offline at 320, 360, 640, 1024, and 1440 px. It checks the centered 640 px card, compact value/threshold grouping, shared geometry/typography, wrapping, optional sections, the logo URL and blocked-image fallback, and the placement of the personalized delivery footer outside the card. Only the logo request is permitted; tests intercept it locally. The SMTP unit capture server separately checks multipart HTML/text delivery without forwarding mail.

Image panel coverage checks URL/base64/signature/size validation, native JSON round trips, source-free diagnostics, URL preview, upload persistence, and desktop/mobile fit without metric queries.

Value mapping coverage checks exact/range/null precedence, field inheritance, raw-value calculations, native JSON round trips, Grafana conversion warnings, preview colors, validation, persistence, and mobile overflow.

Form alignment coverage checks wrapped sensor-marker labels, equal-width/equal-height actions, mobile bounds at 320–1600 px and saved marker coordinates.

Panel editor coverage includes visualization-specific accordion groups, SHMS units, Influx sensor-field discovery, stable query batches across visualization changes, preserved drag-and-drop geometry, Pie import conversion, threshold boundaries, metric/table options, field overrides, validation, persistence, and half-width row placement with mobile stacking.

Most browser tests mock APIs and check auth layout, identity, sidebar activation, rows, kiosk, responsive drag/resize, refresh, dialogs, visualizations, and alert pop-up preferences. Overview coverage includes shared counts for every role, paused rules, no-source onboarding, load failures, long names at viewport widths from 320 to 1920 px, and opening both editors through Quick access on desktop and mobile. Source prerequisite coverage checks Admin/Editor notices, disabled creation without a configured source, direct dashboard editor controls, delayed import opening, and source fetch errors without misleading empty-source messages. Temporary screenshots go to `/tmp`, not committed artifacts.

## Live browser tests: roles and inbox

Opt-in role/form and notification tests use `ROLE_TEST_DATABASE_URL` and `NOTIFICATION_TEST_DATABASE_URL`. Their database must end in `_test` and match the application's DATABASE_URL at BROWSER_BASE_URL. Use a valid test key and simulated sources. Scheduling is also active in tests; keep rules paused outside controlled evaluation steps, or use a long interval after the initial manual evaluation.

```sh
BROWSER_BASE_URL=http://127.0.0.1:3001 \
ROLE_TEST_DATABASE_URL='postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/observed_browser_test' \
NOTIFICATION_TEST_DATABASE_URL='postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/observed_browser_test' \
node --test --test-concurrency=1 \
  tests/browser/roles.test.mjs tests/browser/production-forms.test.mjs \
  tests/browser/alert-notifications.test.mjs
```

The role-access test also verifies Overview counts for Admin, Editor, and Viewer against the real API/database, and opens both creation editors through Quick access.

These tests initialize/sign in the fixture account `notifications@example.test` using test credentials in source, create accounts/resources, insert events, and may TRUNCATE notifications. Start with a fresh QA database to avoid conflicting administrator credentials. Metric data comes from a simulated server, not production InfluxDB/email. Never target an active deployment merely to obtain a screenshot.

## Choosing checks

Simple copy/style changes need lint, documentation checks, and relevant visual inspection. Contract changes need typecheck/unit tests. Permissions/persistence need integration and direct requests. Stream/layout lifecycle changes need the relevant browser checks. External email tests require explicitly authorized test recipients. Avoid tests that merely mirror implementation without checking meaningful behavior.

Time zone regression coverage includes unset/blank UTC defaults, invalid IANA identifiers, date rollover, fractional offsets, daylight saving gaps and repeated times, frontend formatting, and firing/recovery email dates. A browser fixture runs with an America/Los_Angeles device zone and Asia/Jakarta application zone to verify absolute query boundaries and reopening the range picker against the built application. No real notifications are sent by these tests.

## Release output checks

`bun run build` minifies the application, prepares the output, and rejects source map artifacts or directives. `bun run verify:output` performs the verification again without changing files. Unit tests cover external/inline/compressed maps, dependency debug-comment cleanup, preserved executable code/license notices, and repeated preparation. After build changes, start the compiled Bun server with an isolated QA database and run the relevant browser tests through `BROWSER_BASE_URL`. Use simulated sources and local SMTP capture for live flows.


## Failure-path regressions

Unit tests simulate failed transaction rollback and advisory unlock without opening a real database connection, checking that broken connections are destroyed and original application errors survive. Query-runner tests cover partial failure, stable aliases, request cancellation, and stale result suppression. Upstream tests cover malformed responses and interrupted bodies; notification tests cover JSON fallback when a readable stream is unavailable. Browser coverage verifies that a surviving query keeps its own legend on desktop and mobile. Dashboard tests reject duplicate identities and verify restore behavior for panels sharing a title.

Formatting checks run the same Prettier/ESLint pipeline without modifying source files. The root LICENSE retains the standard MIT license with AMTI copyright. The image-export bundle retains its dependency license comment.

## Built-in documentation

Documentation tests check catalog paths, relative links and examples, URL safety, Markdown sanitization, public access without application API requests, search, code/tables/diagrams, separate documentation layout and unchanged application sidebar/bottom navigation, and desktop/mobile bounds. The build imports Markdown and JSON from `docs` into the documentation route; the compiled application includes these sources as bundled assets.

Documentation screenshot coverage checks bundled local assets on desktop/mobile; capture instructions and privacy rules are in [Maintaining documentation](documentation.md).

For development-mode coverage, point `BROWSER_BASE_URL` at an isolated Nuxt development server and run `node --test tests/browser/documentation.test.mjs`. Check a cold dependency cache and an architecture-page reload as well as production output. The ELK CommonJS dependency used by Mermaid must remain in Vite's explicit dependency optimization list; a successful production build does not prove development-module interop.


Security regressions cover reserved field names in imported/editor options, browser anti-framing and MIME headers, and HTTP 415 responses for non-JSON form bodies. `audit:dependencies` checks all locked dependencies against the current advisory database and runs in CI. See the [security review](security-review.md) for the retained origin/proxy policies and verification limits.


MFA regression coverage verifies standard TOTP vectors, pending enrollment, encrypted secrets, optional defaults, password-only challenges without sessions, expiry/rate limits, replay prevention, single-use and replaced recovery codes, concurrent completion, password-reset invalidation, other-session revocation, and provider-session behavior. Live browser coverage exercises Profile setup and code downloads, authenticator/recovery sign-in, the Users MFA column, regeneration/disable, and mobile bounds against an isolated database. Tests use synthetic secrets and never enroll a real account.

Mobile list regression coverage exercises all five paginated collections, empty search results, page resets, bottom navigation, appearance controls, desktop table restoration, and scroll-triggered notification history. PostgreSQL notification integration coverage checks complete descending history traversal without duplicates and shared history pages.

Authentication coverage verifies session-cookie versus persistent-cookie behavior, preference retention through refresh and MFA, and six-digit PinInput entry/paste in sign-in and Profile dialogs.

Sidebar coverage checks its fresh-browser expanded default, the header collapse button, both saved states after reload, and persistence independent of cookies, alongside desktop/mobile active navigation. Browser selectors use semantic roles and explicit data hooks rather than application-owned style classes. It also verifies the inset content frame, header utility actions, and sidebar Docs/account access in expanded and collapsed layouts, plus header utilities and the full-width content frame on mobile.

The MFA browser flow also verifies a reminder after each password sign-in when MFA is disabled, its persistence beyond the normal toast timeout, the absence of a close icon, both Remind me later and Activate MFA actions, and suppression on reload and token refresh.

Profile password checks cover independent visibility toggles, mismatch validation without an HTTP save, matching confirmation, session revocation and signing in with the new password.

Snapshot browser coverage downloads dashboard/panel PNG and SVG files with synthetic readings, verifies image signatures and SVG text/structure, opens downloaded images independently, checks reader access, confirms no new metric queries, and exercises mobile/dark appearance. Snapshot cloning freezes DOM text and computed appearance before asynchronous image/font embedding. Tests never capture real accounts or send external notifications.


File logging regressions use temporary directories and isolated databases: default-off behavior without filesystem writes, append/restart behavior, time-zone midnight rotation, severity filtering, retention boundaries, nested secret redaction, safe error diagnostics, symlink protection, bounded failure handling, ordered flushing, HTTP request IDs/statuses, and lifecycle records. Never point log tests at an installation's real log directory.

The file-logging browser test requires an isolated QA server, a temporary `LOGGING_TEST_DIRECTORY`, and `LOGGING_TEST_ENABLED` matching the server logging configuration. Run enabled and disabled checks separately. Never use an active application log directory.

Data-availability regressions cover zero/null readings, unsorted samples, missing/future timestamps, truncated results, moving no-data windows, preview validation without delivery, and deduplicated firing/recovery through the existing application service. Browser checks preserve the original panel headers and test the no-data alert editor on desktop/mobile. Live delivery uses synthetic sources and local SMTP capture only; do not test outages or email against an active source.


## OpenAPI and Swagger UI

`bun run openapi:generate` produces root `swagger.yml` from runtime input schemas and the maintained operation/response catalog. `bun run openapi:check` verifies handler coverage, public-route policy, local references, request examples and artifact drift, then runs Redocly OpenAPI validation. `docs:check` includes these checks. There are no remote specification refs or live API calls in validation.

The Swagger browser test opens public `/swagger` at desktop/mobile sizes, checks local spec/assets and the absence of session/data-source requests, counts the documented operations, exercises a read-only health request, and verifies that Bearer authorization is not persisted after reload. It also checks the downloadable YAML response and its declared security/SSE contracts. All interactions use an isolated server and synthetic responses; no real resource writes, user setup or email delivery occur.

## Large query regressions

Query capacity tests cover configurable row/byte/time budgets, complete results beyond 5,000 rows, exact-limit versus truncated results in Flux/InfluxQL, peak-preserving render sampling, and raw metric reducers at 250,000 samples. The browser suite renders 50,000 original rows on desktop/mobile, checks Canvas rendering, and pages through the original table to its final row.

## Shared request coordination

Unit coverage verifies superseded/cancelled request behavior, including stale errors, and OAuth orchestration with fake provider/account/vault/clock ports. Query batches retain their original query indices after partial failures. Alert previews and connection tests abort invalidated requests rather than applying stale results after an edit or dismissal.

Notification regressions verify direct event delivery without read-state fields or mutation controls, retained history after reopening/reload, shared access for all roles, deduplicated reconnects, and shared event history without per-user read state.


## Localization regressions

Catalog tests compare English/Indonesian message keys and interpolation parameters and verify that the generated application-message lookup matches the English source. Run `bun run localization:generate` after editing source copy. Browser coverage checks English defaults on an Indonesian device, explicit language changes, browser persistence, unchanged user content and routes, Indonesian form feedback, mobile header bounds, and shared Appearance controls. Nuxt UI locale selection follows the i18n module.

## Alert Hooks

Hook coverage validates Email/Telegram inputs, encrypted credentials and blank-edit preservation, administrator-only management, limited signed-in options, immutable hook types, and per-channel rule selection. Telegram transport tests use a fake fetch adapter to exercise `getMe`, `getChat`, `sendMessage`, bounded text, timeouts, and sanitized failures without contacting Telegram. Multi-destination tests cover partial failures, independent retries, recovery, and in-app-only delivery.

Isolated PostgreSQL tests exercise fresh baseline initialization, preserved ciphertext and delivery receipts, foreign-key restrictions for both hook types, and restart/rollback behavior. Fixture browser tests cover both hook forms and all four delivery choices on desktop/mobile. Live Email checks use a disposable database, simulated InfluxDB, and a local SMTP capture server; they never relay real email.

## Collection contracts

Unit tests reject malformed, repeated, unbounded and unsupported pagination inputs. Catalog integration tests use an isolated database to verify full-result counts, literal wildcard search, folder/state/role filters, deterministic page boundaries, scoped sessions and versions, aggregate Overview counts, lightweight projections, and secret exclusion. Browser fixtures model the page envelope and SQL-side search/pagination rather than returning legacy arrays to the application. Test delayed searches and complete source options beyond the table page limit when changing collection controls.

The pinned Nuxt Icon compatibility patch replaces its deprecated DevTools custom-tab registration with `onDevtoolsReady` and `docks.register`. It does not change icon rendering or suppress diagnostics. Keep the patch in `patches` and remove it when the upstream module adopts that API; verify fresh dependency installation and Nuxt preparation after upgrading.

Collection contract browser tests use `COLLECTION_TEST_DATABASE_URL` pointing to the isolated application database, with a name ending in `_test`. Run `tests/browser/server-collections.test.mjs` against that server to verify bounded summaries, strict query validation, complete minimal select options, and lazy dashboard details. The console audit visits desktop/light and mobile/dark application routes and fails on browser warnings, errors, or uncaught exceptions.

Session lifetime regressions cover authentication/rotation for sessions created over a year earlier, refreshed persistent-cookie expiry, replay/sign-out invalidation, and upgrading the prior schema while retaining session records, revoked state and token hashes.

Notification sound tests cover deferred user activation, silent unsupported/blocked audio, burst coalescing and disposal during pending playback. The browser preference regression instruments native Web Audio scheduling to verify new-event chimes, a shared pop-up/sound preference, muted announcements with live inbox updates, saved account preference, re-enabling without replay, and Test sound. Headless scheduling checks do not measure physical speaker output.


Dashboard design regressions validate every preset, preserve data/geometry settings, reject unsafe colors/images/coordinates and duplicate markers, and verify native import and optional schema compatibility. Isolated PostgreSQL restart/revision tests retain dashboard appearance and sensor-map panels. The fixture browser tests in `dashboard-design.test.mjs` exercise inline chart-specific presets without an extra modal/filter, palette/theme selection, save/reload, a transparent footer within the themed canvas in normal/kiosk modes, click-to-place coordinates, live marker readings and mobile bounds without external InfluxDB queries or notifications.


Repository-audit regressions cover targeted realtime collection refreshes, MFA session-list invalidation, sensor selection beyond the first 50 returned series, synchronized background-image resets, explicit pill radii, Flux package/aliased/commented imports, spreadsheet-safe CSV headers/text, and lightweight summaries without unused panel counts. Synthetic-origin browser tests serve both application assets and API fixtures through the proxy harness, including HTTP marker creation with the shared UUID generator.

Overview visit-history regressions exercise account-scoped browser persistence, repeated visits without duplicate entries, reload and account switching. Schema tests reject malformed/repeated/oversized visit-order parameters; isolated catalog integration verifies SQL ordering, missing-dashboard fallback, and creation-time ordering independent of the last edit. Only successfully loaded saved dashboards enter browser history.

The illustrated-manual browser regression opens all three full user-guide routes on desktop and mobile, decodes every referenced screenshot from bundled local assets, checks image/page bounds, and rejects private application API requests and uncaught browser exceptions. Screenshot capture uses synthetic accounts, queries and notification responses; no MFA enrollment material or live delivery is included.

Activity-history regressions verify allowlisted metadata and credential exclusion, anonymous failures, local/MFA/provider outcome handling, retained identity snapshots, database restart, literal search, actor/area/result/date filtering, complete page boundaries, read-only Admin access and the removal of client export reporting. Mutation regressions verify exact before/after fields, credential/query redaction, nested panel changes, no-op saves, concurrent request isolation and the exclusion of reads/previews/tests/evaluation/background traffic. The live activity test requires `ACTIVITY_TEST_DATABASE_URL` naming a fresh isolated database ending in `_test`, never an active installation. It creates synthetic Admin/Viewer accounts and exercises successful and denied API actions without real external delivery. Fixture browser checks cover searches beyond the first server page, filters, event details and 320-pixel bounds.


Geographic map regressions use mocked tiles rather than requesting public OSM infrastructure. They verify default/legacy modes, coordinate and tile URL validation, safe attribution, click/drag placement, incomplete-marker feedback, saved viewport, reload, live reading updates, view-mode immutability and 320-pixel bounds. PostgreSQL restart/revision tests retain both image and geographic configurations. Leaflet and Vue Leaflet license notices remain in their generated browser chunks.


Sensor-performance coverage verifies transferable numeric buffers, retained peaks and original-sample reductions, bounded/coalesced Worker scheduling, disposal, request cancellation, cache expiry/invalidation/size limits/overload, dual-axis signed stacks and gzip negotiation with decoded JSON equality. Browser checks use synthetic results and native Canvas instrumentation for clipping, small-value labels and crowded stroke width; snapshot checks verify Canvas survives PNG/SVG exports. These are functional regressions, not a 24/7 soak test or a production InfluxDB throughput benchmark.


Chart interaction regressions move the pointer away from thin strokes to verify plot-wide tooltips for line/area/bar in both modes. Lifecycle tests cover initially hidden containers, Worker message deserialization failures, and a visible recoverable error for malformed chart results followed by a successful reload. Tooltip unit coverage retains small readings, zero, item timestamps, absent readings and independent signed-stack axes.


Cold development navigation must include the chart/editor/Leaflet dependencies in Vite prebundling. The explicit dependency list prevents late optimizer discoveries from invalidating dynamic dashboard imports with HTTP 504 Outdated Optimize Dep. Verify the tooltip regression on both a built server and a freshly started development server, without suppressing console failures.



Streaming query regressions cover protobuf fidelity (double, null, absent, unsafe-integer strings and nanosecond timestamps), every-byte frame boundaries, malformed/truncated/late-error streams, original 500 ms Flux execution beyond 32 MiB, chunked InfluxQL, binary row storage, complete-only RAM caching, cancellation, bounded queues, Worker decoding and peak-preserving full-result statistics. The JSON compatibility path and internal alert guards retain separate tests. Browser coverage uses simulated InfluxDB and synthetic protobuf responses; it is not a production throughput or 24/7 soak benchmark.


Progressive display regressions cover bounded overview rows with exact extrema/reductions, private disk snapshots, complete-only ownership, paging across block boundaries, TTL/quota eviction, cancellation cleanup and CSV fidelity. Run the live browser flow only against a disposable server/database: set `PROGRESSIVE_TEST_DATABASE_URL` to its `_test` database URL and `BROWSER_BASE_URL` to its application URL, then run `node --test tests/browser/progressive-query.test.mjs`. The test creates synthetic accounts, dashboards and a local delayed InfluxDB server, verifies a chart before completion, skips busy five-second refresh ticks and checks lazy inspector/viewport reads without another source query. It must not run against an active installation. Dashboard refresh tests now verify that toolbar selection is view-only and Default refresh persists through Settings.

`rolling-query.test.ts` compares rolling exact rows and reductions with a fresh full-window result for every relative range, checks both Flux and InfluxQL boundary timestamps, shared-block lifetime, cache isolation/invalidation, fixed ranges and periodic reconciliation. Live rolling browser coverage uses an isolated `_test` database and a synthetic local Influx endpoint; it verifies incremental request bounds and retained chart state without touching active monitoring data.

Rolling waveform regressions compare selected timestamp/value rows and packed chart Worker coordinates with manual refresh at exactly the same window for 5m, 6h and 30d. Fixtures include several oscillations per disk block, equal-valued extrema and irregular peaks, exercising both summary reuse and original-row decoding. The live rolling browser test compares decoded terminal drawing rows against an explicit full refresh at the same bounds and checks that zoom persists.

Architecture checks include dynamic and type-only imports, reject Node file/network adapters and direct HTTP calls in protected business layers, and keep pure crypto helpers allowed. Query audit regressions verify queue limits for cache-bypassing reads, provider-conflict propagation without hidden retries, paired/ordered time input validation, and stable stored-table/inspector query selection after an earlier query recovers.


## Database-managed authentication providers

Federation unit tests cover fixed provider identities, encrypted and redacted credentials, optimistic edits, canonical APP_URL validation, browser binding, expiry, replay rejection, explicit linking and revoked sessions. OIDC fixtures verify PKCE, nonce, signed ID tokens, tenant and custom claims, verified email and both client authentication methods. SAML fixtures generate ephemeral signing certificates and exercise signed responses/assertions, recipient, audience, expiry, issuer and concurrent replay rejection. They do not contact external identity providers.

`tests/integration/auth-providers.test.ts` verifies the fresh baseline, configured identities and namespace replacement, namespace replacement, concurrency and expiring PostgreSQL state against an isolated database. UI fixtures cover four provider choices, settings permissions, credential-free editing, server-side search and desktop/mobile bounds.

For the live protocol regression, start a compiled application against a disposable database ending in `_test`, with `APP_URL=https://observed.example.test`. Set `AUTH_TEST_DATABASE_URL` to that same isolated database and `BROWSER_BASE_URL` to its local HTTP listener, then run `node --test tests/browser/federated-auth-live.test.mjs`. The test runs its own local OIDC server and submits synthetic signed SAML messages directly to the callback. It creates synthetic accounts and provider settings; use a dedicated fixture database, never an active installation. This verifies application protocol behavior, not a customer's Google, Microsoft or enterprise IdP registration.

## Shared ownership and help controls

Request-scope unit regressions verify caller isolation, disposal and rejection of late results from transports that ignore abort. Browser help coverage checks focus access, long unbroken text, tooltip bounds at 320/390/1440 pixels and visible trigger sizing. The full fixture suite exercises collections, charts, maps, import, panels, authentication, layout, documentation and exports without live external services. Live suites remain opt-in with dedicated isolated databases. Authentication guide screenshots are verified through the public documentation renderer without account API access.


Soft-delete regressions use `tests/integration/resource-lifecycle.test.ts` against an isolated `_test` database. They upgrade the previous baseline without dropping retained users/sources, verify active/deleted collection and Overview boundaries, stale dashboard revision rejection, versions/source-reference retention, concurrent transitions, paused alert restoration, skipped deleted evaluations and preserved notification/activity history. The synthetic browser lifecycle suite verifies both collections, restore/permanent confirmation, list/grid presentation and mobile bounds without a live InfluxDB or notification destination.


External API-key regressions cover optional/invalid configuration, exact credential comparison, setup protection, invalid-key precedence over valid cookies, administrative resource access without a user/session, personal-auth rejection, last-administrator protection, external query-snapshot ownership, SSE and persisted External System actors. The live HTTP test requires a fresh isolated `EXTERNAL_API_TEST_DATABASE_URL`, `EXTERNAL_API_TEST_KEY` beginning with `isolated-`, and a QA server configured with that same synthetic `APP_API_KEY`. It starts its own local synthetic InfluxQL endpoint and never sends real notifications. Activity UI fixtures verify mixed external/user actors without fabricated IDs or blank email rows.
