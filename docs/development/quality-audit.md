# Architecture and quality audit

This review covers the runtime source inventory, dependency boundaries, shared contracts, database initialization, and desktop/mobile application flows. Automated checks inspect every indexed module; focused manual review covers composition, authentication, persistence, asynchronous requests, and shared UI. Neither static reachability nor test coverage proves every possible deployment correct.

## December 12, 2026 review

- Consolidated the unreleased schema into one generated and reviewed baseline. Startup validates exact migration history and never resets or adopts an unknown database. Retaining selected records during an authorized development reset is an operator procedure, separate from normal initialization.
- Separated the browser API request port, scope lifecycle and transport. Implicit component requests abort on disposal and reject late results; explicitly supplied Nuxt/query signals retain their own lifecycle owner. Provider-detail selection rejects superseded responses.
- Moved panel layout into semantic Nuxt UI slot classes. Long form explanations use shared keyboard-accessible help controls; global tooltip sizing wraps text and long identifiers within narrow viewports while keeping labels and validation visible.
- Fixed marker collection validation that incorrectly displayed an invalid index, and notification history loading when the sentinel remains visible after a page finishes.
- Split documentation metadata from article bodies to stay within the existing client bundle budget. Articles are cached individually; full-text search uses cancellable batches. Added illustrated guides for each fixed authentication provider using synthetic inputs.
- Added a declared Activity API group and a contract check for undeclared operation tags.

The review does not certify external identity-provider registrations, production-duration behavior or client-specific infrastructure. Provider screenshots show the application configuration forms, not fabricated third-party consoles.

## Structure and dependency ownership

The frontend now groups reusable presentation, composables, HTTP adapters, and pure request coordination under `app/shared`. Data sources and Alert Hooks own their components and collection access; Settings composes their tabs together with the Admin-only Activity log. Thin page entries mount feature views. No compatibility barrels remain for the moved modules.

Server composition lives in `server/bootstrap`. Feature-owned dashboard and alert repositories sit beside their application services, behind feature domain ports. Generic storage contracts restrict the allowed resource kinds. The authentication repository is composed from focused account, session, provider-identity, and attempt adapters, sharing user-row decoding. Services retain constructor injection, transactional locks, and testable ports.

OAuth orchestration lives in an application service rather than HTTP callbacks. It validates encrypted flow state, provider and expiry, rechecks linking sessions, and issues credentials only after a verified sign-in. HTTP adapters own cookies, redirects, request metadata, and response mapping.

The architecture inventory checks local imports, frontend/backend separation, domain and application boundaries, and reachable runtime modules. It is generated from source rather than maintained as a second manual file list.

## Database baseline

Typed Drizzle tables define identity, resources, and notifications. Repositories use ORM builders; a generated current-schema baseline and snapshot start the migration history, followed by reviewed incremental migrations. A locked transaction runner applies pending SQL and standard hash/timestamp journal entries, requiring an exact ordered history prefix. Startup contains no historical schema adoption, constraint renaming, retired-table cleanup, or SMTP conversion SQL. The current local installation was backed up and reconciled explicitly, with catalog comparison and transactional row fingerprints preserving every application record. Release output carries the same migration assets.

The baseline includes MFA, persistent sessions, per-user notification preferences, Alert Hooks, and dashboard revisions directly. Role capabilities, refresh replay protection, one-time setup, encrypted credentials, concurrent dashboard updates, notification history, and bigint string cursors remain enforced. Integration tests use disposable databases.

## Asynchronous behavior and visualization

`LatestRequest` centralizes cancellation and stale-success/error suppression. Query batches, alert previews, and data-source connection tests reuse it. Query results retain their original query indices after partial failure. Editing or deleting a source invalidates its connection test; changing or dismissing an alert preview cancels obsolete work.

Visualization domain modules separately own field appearance, metric formatting, and time-series construction/reduction. They remain independent of Vue, HTTP, and persistence. Pure calculations remain functions; lifecycle and orchestration remain injected services or controllers.

## Shared presentation

Application layout, toolbars, controls, gutters, pagination, and navigation use Nuxt UI slots and semantic Tailwind utilities. Data sources, Alert Hooks, and sessions use Nuxt UI tables. Nuxt configuration derives class-merger scales from the same CSS tokens so semantic overrides replace component defaults predictably. Redundant table/layout wrappers and their custom CSS have been removed. Custom styles remain for dynamic GridStack geometry, visualization containers, documentation prose, semantic tokens, the authentication illustration, and the CodeMirror adapter, whose theme uses existing semantic tokens.

Desktop retains its inset content frame, collapsible sidebar, solid active navigation, search, and sidebar utilities. Mobile retains header Documentation/account controls, flat full-width content, and bottom navigation. A visual regression caught a Tailwind token collision that reduced container width to zero; full-width containers now use an explicit supported width constraint. Browser layout checks cover usable bounds and toolbar controls.

## Contracts and verification

Notification responses now expose event history and realtime updates without read-state fields or a mutation endpoint. Other `/api` routes, documented configuration identifiers, native dashboard JSON, and shared monitoring visibility now follow role-based authorization. The generated OpenAPI specification covers 65 HTTP operations and 78 schemas. Documentation describes the rewritten structure and explicit baseline transition; synthetic screenshots illustrate the shared UI.

Run the commands in [Testing and quality checks](testing.md). Checks include formatting, lint, TypeScript, unit tests, architecture inventory, documentation/OpenAPI validation, advisory audit, compiled output, PostgreSQL integration, browser fixtures, and isolated live flows. Report observed results for the current revision rather than reusing historical counts.

## Current review

The December 7, 2026 review examines every runtime module through the architecture inventory, lint/type checks, and source scans, with focused behavioral tests for application services and user flows. New work includes visualization-aware panel forms, focused alert condition/settings components, FileUpload/CodeMirror import tabs, reusable JSON editing, dashboard variable accordions, and the clean Drizzle baseline. English and Indonesian catalogs remain aligned.

Database integration tests cover fresh initialization/restart, encrypted configuration, foreign keys, concurrent revisions, atomic migration rollback/retry, unknown-history rejection, authentication/refresh/MFA, role visibility, and notification persistence. CI now provisions an isolated PostgreSQL service and runs these files sequentially.

Browser verification uses synthetic API fixtures and disposable live databases. Real external provider consent, customer metric servers, Telegram delivery, and customer SMTP recipients are not exercised. Exact results are recorded in the pull request after all current checks complete; old test counts are not used as evidence for this checkout.

## Verified results — December 7, 2026

| Check | Observed result |
| --- | --- |
| Source inventory | 367 reachable runtime modules, seven style sheets, no unresolved imports or boundary violations |
| Unit tests | 173 passed across 41 files |
| PostgreSQL integration | Nine passed across six isolated-database files |
| Fixture browsers | 58 checks passed across the broad run and targeted reruns, including desktop/mobile, light/dark, public documentation, editor workflows, layouts, and HTTP/HTTPS origins |
| Live browsers | Eight executions passed: collection contracts, browser console audit, roles, MFA, realtime inbox, local SMTP/resource forms, and file logging enabled/disabled |
| Dependencies | No advisories among 1,055 checked packages |
| Documentation/API | 41 Markdown guides, five examples, 65 HTTP operations, and 78 schemas validated |
| Current database changes | No schema migration or active database changes; all persistence verification used disposable test databases |

The broad browser run exposed four outdated fixture expectations for overlay subtitles, Overview aggregates, and public icon requests on HTTP/HTTPS origins. All four were corrected and passed targeted reruns. Live tests were updated to fetch rule details before write commands, because collection summaries intentionally omit queries and source IDs. The console audit recorded no warnings, errors, or uncaught exceptions on the exercised desktop/light and mobile/dark routes.

## Verification limits and retained decisions

- Real Google/Microsoft consent and callbacks require provider configuration; local service tests use fake provider/account/vault/clock ports.
- External customer InfluxDB and SMTP availability is outside isolated testing. Delivery tests use simulated metrics and local SMTP capture.
- The existing permissive Origin and forwarded-header policy remains documented in the [security review](security-review.md).
- Nuxt Icon DevTools registration is patched to the current dock API. Application chunks have an enforced 500,000-byte limit; isolated lazy ELK and Swagger distributions have a 2,000,000-byte limit. The verified build emitted no warnings.
- Reachability checks do not prove every export is used or eliminate the need for runtime monitoring and future regression tests.


## Session and sidebar follow-up — December 7, 2026

The continuous-session and support-banner changes passed 174 unit tests, ten isolated PostgreSQL integration tests, lint, TypeScript, formatting, documentation/OpenAPI, architecture and Drizzle checks. The inventory contains 368 runtime modules. The compiled build emitted no warnings and the dependency audit found no advisories among 1,055 packages.

Three existing browser regressions passed for authentication/MFA forms, localization, and sidebar navigation. A focused visual check covered the support banner, collapsed action, light/dark themes, external-link target and mobile visibility. An isolated live-browser flow verified non-persistent cookies, remembered browser restoration, automatic renewal without an access cookie, refresh-token rotation, the session response without an expiry field, and sign-out invalidation. Those exercised browser flows reported no warnings, errors or uncaught exceptions. This follow-up did not rerun the entire fixture suite or test real external provider consent/delivery.

The incremental migration retains session records, refresh hashes and revoked state while removing the age deadline. Existing non-revoked sessions follow the new policy regardless of their previous expiration timestamp. The local database journal and removed column were verified; normalized fingerprints on all 16 application tables remained unchanged during verification, and a private backup was retained. The session fingerprint excludes the obsolete expiry field and revocation timestamps; retained revoked state was checked separately. Migration regressions also exercise the preceding schema in a disposable database.


## Alert sound and Profile presentation — December 7, 2026

The notification chime, Profile card refinements and panel-count label removal passed 178 unit tests, lint, TypeScript, formatting, documentation/OpenAPI and architecture checks. The inventory contains 372 runtime modules. Drizzle history remains consistent, the compiled build emitted no warnings, and dependency audit found no advisories among 1,055 packages. This change adds no database migration or HTTP payload shape.

Four focused browser regressions passed for authentication viewports, row collapse/reorder/layout persistence, localization and notification preferences. Native Web Audio scheduling verifies new-event chimes, the shared pop-up/sound preference, mute with continued inbox updates, re-enabling without replay and Test sound. The preference test deliberately returns one 503 to check failed saves; no unexpected browser warnings/errors were accepted. Headless checks verify scheduled audio, not physical speaker output.

Synthetic visual checks verified linked/unlinked providers, compact English/Indonesian link labels, danger actions, and mobile bounds at 320 and 390 pixels. Dashboard lists were checked for absent panel-count suffixes. Profile, Overview and dashboard-library screenshots were refreshed. The complete browser suite and external provider consent/delivery were not rerun for this presentation-focused change; PostgreSQL integration remains part of CI.


## December 8, 2026 audit follow-up

The [per-file runtime inventory](../reference/source-inventory.json) records reachability and dependency checks for every indexed module. The audit covers the complete runtime inventory and repository checks, with feature-by-feature review of transport/authorization, injected services, typed persistence, authentication/MFA, queries, dashboards/layout/import/design, alerts/hooks, notifications, documentation and shared UI. Existing monitoring records and applied migrations are retained. Verification uses disposable PostgreSQL databases, synthetic browser fixtures, simulated InfluxDB and a local SMTP capture server. No active installation data or real delivery destinations are used.

Resolved findings:

| Area | Correction | Regression evidence |
| --- | --- | --- |
| Collection lifecycle | Realtime alerts and MFA changes refresh mounted paginated collections using stable resource refresh keys. | Realtime collection browser regression; live MFA sessions regression |
| Sensor maps | All returned sensors are available to bind; only selected-marker samples are collected. UUIDs work without a secure browser context. | Sensor catalog/reducer unit tests; synthetic HTTP/HTTPS editing |
| Appearance | Background source inputs follow external reset, and pill corners use an explicit semantic token. | Dashboard design browser tests |
| Contracts | Session-revocation/import-repair schemas are shared with OpenAPI; unused summary panel counts are removed. | Catalog integration, OpenAPI checks |
| Query transport | Runtime options follow valid Flux package/import declarations. | Upstream request-body regressions |
| Export | Formula-like column names and whitespace-prefixed text are neutralized in CSV; numeric values remain unchanged. | Raw query/CSV tests |
| Localization/documentation | Variable and threshold prompts use complete localized messages; source links use the current repository. | Catalog parity, documentation tests/checks |
| Test harness | Public-origin tests serve compiled assets through the fixture proxy. | HTTP/HTTPS production-runtime browser tests |

The intentionally retained credentialed-origin and forwarded-header policies in the [security review](security-review.md) are unchanged. External provider tenants, real Telegram/SMTP delivery, customer InfluxDB compatibility, production proxy behavior and sustained 24/7 load are not reproduced by local tests. Passing checks establish the exercised behavior, not a guarantee against every possible defect.


### Verification recorded before the Activity log changes

| Check | Result |
| --- | --- |
| Formatting / lint / Nuxt TypeScript | Passed; 522 source files checked for formatting |
| Architecture inventory | 391 runtime modules and 7 style sheets; no unresolved/invalid findings |
| Unit tests | 186 passed, 0 failed |
| PostgreSQL integration | 10 passed across 6 files, 0 failed; disposable databases |
| Built-application fixture browsers | 64 passed, including the separately run reserved-folder regression |
| Live API/browser checks | 7 passed: roles, production forms/local SMTP, notifications, MFA, collections, console audit and file logging |
| Logging configurations | Enabled and disabled modes both passed |
| Dependency advisory audit | No reported advisories among 1,055 packages |
| Drizzle migration metadata | Passed without generating or applying a new migration |
| Documentation / OpenAPI | Passed; 65 HTTP operations and 78 schemas |
| Production build / output verification | Passed; 773 JavaScript files, no source-map artifacts/directives |

The general browser run intentionally skips seven opt-in live scenarios when their database/logging variables are absent. Each of those scenarios was then executed explicitly against isolated QA servers; none remains untested solely because of that skip. The console fixture can initialize its own disposable catalog account and no longer depends on test filename order. MFA assertions wait until the recovery dialog closes before inspecting the session table.

The audit itself did not commit, push, deploy or reset the active database. Publication is tracked separately in [issue #28](https://github.com/fajar-dev/observed_v2/issues/28), together with the previously uncommitted dashboard-design work.


## Activity log follow-up — December 8, 2026

Added read-only Admin activity history, bounded download reports, a typed Drizzle persistence adapter, additive migration, and a metadata-only Nitro capture adapter. Local verification passed 192 unit tests and 11 PostgreSQL integration tests in isolated databases. Ten related fixture browser scenarios passed across Activity, authentication layouts, snapshots, documentation, public-origin editing, sidebar navigation and Swagger; the opt-in live Activity API scenario passed separately against a fresh isolated database. The broad fixture suite was not completed for this feature; verification focused on affected paths.

Lint, Nuxt TypeScript, formatting, architecture boundaries, Drizzle metadata, documentation/OpenAPI, production build and release-output checks passed. The API has 67 operations and 81 schemas; the runtime inventory contains 405 modules and 7 stylesheets. Two new synthetic screenshots document the Activity page and details. No real provider consent or external message delivery was tested.

Activity persistence is separate from resource mutations and reports failures through operational logging. Browser export events are client reports rather than proof of a file's final destination. History begins on installation, remains outside resource/user deletion cascades, and has no automatic retention or application edit/delete control. Credential/body/query-string exclusion and actor identity boundaries are covered by regressions. No commit or push was performed.

## Runtime rewrite and verification — December 8, 2026

The current review indexes all 409 runtime modules and seven stylesheets, applies repository-wide formatting/lint/type/dependency checks, and reviews composition, persistence, session lifecycle, asynchronous requests, shared collections, visualizations and documentation. Automated module checks cover the complete inventory; manual inspection focuses on these feature boundaries and the findings below. This is not a claim that every execution path or deployment has been exhaustively proven correct.

| Finding | Rewrite or correction |
| --- | --- |
| A renderer combined table cells/scrolling, metric reductions and chart dispatch | Focused `QueryResultTable` and `QueryStatistics` components; a thin dispatcher only constructs line/area/bar series when needed |
| Metric sparkline positions assumed equally spaced samples | Shared bounded geometry retains actual sensor timestamps and sampled extrema; missing/non-finite gauge samples produce a valid track |
| Sign-out could revoke a session before a notification reconnect stopped | A synchronous sign-out lifecycle cancels streams, history and panel/variable queries before revocation; failed sign-out retains the account and permits retry |
| Option requests did not receive the async-data cancellation signal | Propagated cancellation to the HTTP adapter |
| Settings rename missed backend delivery/credential messages and maintenance text | Consistent Settings terminology, explicit InfluxDB copy and current migration-journal documentation |
| Repeated table identity icons added visual noise | Text-only shared identity cells and dashboard cards; functional action buttons remain |
| Dependency checks could miss direct framework/database package imports | Added package-boundary checks for shared contracts and domain/application modules |

The notification regression first reproduced HTTP 401 responses from `/api/notifications` and `/api/auth/refresh` by delaying the sign-out response after server-side revocation. The same delayed-response check passes after the rewrite. An initial broad browser run also caught generic Settings metadata that omitted the product domain; the copy now names InfluxDB explicitly. Screenshots use synthetic records and have been refreshed for the simplified tables. Documentation remains in English.

No active installation database was reset or used for destructive testing. PostgreSQL integration and live flows use disposable databases. InfluxDB and SMTP behavior use local simulations/capture; real provider consent, customer InfluxDB installations, external Telegram/SMTP delivery and sustained 24/7 load remain outside local verification.

### Final verification for this rewrite

| Check | Observed result |
| --- | --- |
| Formatting / lint / Nuxt TypeScript | Passed; 545 source files require no formatting changes |
| Architecture inventory | 409 runtime modules, seven stylesheets; no unresolved imports, unreachable runtime modules or checked dependency-boundary violations |
| Unit tests | 195 passed across 46 files, zero failed |
| PostgreSQL integration | 11 passed across seven files, zero failed; sequential disposable-database execution |
| Complete fixture browser run | 67 passed, zero failed; eight opt-in live tests skipped in this run |
| Explicit isolated live flows | Nine passed: roles, production forms/local SMTP, notifications/delayed sign-out, MFA, collections, console audit, Activity log, logging enabled and logging disabled |
| Dependency advisory audit | No reported vulnerabilities among 1,055 locked packages |
| Drizzle metadata | Passed; this runtime rewrite requires no additional migration |
| Documentation / OpenAPI | Passed; 45 Markdown files, five examples, 67 operations and 81 schemas |
| Production build / release preparation | Passed; 786 JavaScript files; source maps and debug directives excluded |

The Activity live test also repeats its fixture case. The eight live opt-ins skipped by the general browser command were all executed separately, with logging tested in both configurations. Console auditing accepts no unexpected warnings/errors on the exercised pages. Headless audio checks establish browser scheduling rather than physical speaker output. These are local verification results, not a production-duration or external-provider guarantee.
