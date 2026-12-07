# Architecture and quality audit

This review covers the runtime source inventory, dependency boundaries, shared contracts, database initialization, and desktop/mobile application flows. Automated checks inspect every indexed module; focused manual review covers composition, authentication, persistence, asynchronous requests, and shared UI. Neither static reachability nor test coverage proves every possible deployment correct.

## Structure and dependency ownership

The frontend now groups reusable presentation, composables, HTTP adapters, and pure request coordination under `app/shared`. Data sources and Alert Hooks own their components and collection access; Configuration composes navigation between them. Thin page entries mount feature views. No compatibility barrels remain for the moved modules.

Server composition lives in `server/bootstrap`. Feature-owned dashboard and alert repositories sit beside their application services, behind feature domain ports. Generic storage contracts restrict the allowed resource kinds. The authentication repository is composed from focused account, session, provider-identity, and attempt adapters, sharing user-row decoding. Services retain constructor injection, transactional locks, and testable ports.

OAuth orchestration lives in an application service rather than HTTP callbacks. It validates encrypted flow state, provider and expiry, rechecks linking sessions, and issues credentials only after a verified sign-in. HTTP adapters own cookies, redirects, request metadata, and response mapping.

The architecture inventory checks local imports, frontend/backend separation, domain and application boundaries, and reachable runtime modules. It is generated from source rather than maintained as a second manual file list.

## Database baseline

Typed Drizzle tables define identity, resources, and notifications. Repositories use ORM builders; one generated current-schema baseline and snapshot start the migration history. A locked transaction runner applies pending SQL and standard hash/timestamp journal entries, requiring an exact ordered history prefix. Startup contains no historical schema adoption, constraint renaming, retired-table cleanup, or SMTP conversion SQL. The current local installation was backed up and reconciled explicitly, with catalog comparison and transactional row fingerprints preserving every application record. Release output carries the same migration assets.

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
