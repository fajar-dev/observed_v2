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

Notification responses now expose event history and realtime updates without read-state fields or a mutation endpoint. Other `/api/observe` routes, documented configuration identifiers, native dashboard JSON, and shared monitoring visibility now follow role-based authorization. The generated OpenAPI specification covers 61 HTTP operations and 64 schemas. Documentation describes the rewritten structure and explicit baseline transition; synthetic screenshots illustrate the shared UI.

Run the commands in [Testing and quality checks](testing.md). Checks include formatting, lint, TypeScript, unit tests, architecture inventory, documentation/OpenAPI validation, advisory audit, compiled output, PostgreSQL integration, browser fixtures, and isolated live flows. Report observed results for the current revision rather than reusing historical counts.

## Current review

The December 7, 2026 review examines every runtime module through the architecture inventory, lint/type checks, and source scans, with focused behavioral tests for application services and user flows. New work includes visualization-aware panel forms, focused alert condition/settings components, FileUpload/CodeMirror import tabs, reusable JSON editing, dashboard variable accordions, and the clean Drizzle baseline. English and Indonesian catalogs remain aligned.

Database integration tests cover fresh initialization/restart, encrypted configuration, foreign keys, concurrent revisions, atomic migration rollback/retry, unknown-history rejection, authentication/refresh/MFA, role visibility, and notification persistence. CI now provisions an isolated PostgreSQL service and runs these files sequentially.

Browser verification uses synthetic API fixtures and disposable live databases. Real external provider consent, customer metric servers, Telegram delivery, and customer SMTP recipients are not exercised. Exact results are recorded in the pull request after all current checks complete; old test counts are not used as evidence for this checkout.

## Verified results — December 7, 2026

| Check | Observed result |
| --- | --- |
| Source inventory | 355 reachable runtime modules, seven style sheets, no unresolved imports or boundary violations |
| Unit tests | 164 passed across 37 files |
| PostgreSQL integration | Eight passed across five isolated-database files |
| Fixture browsers | 56 checks passed, including desktop/mobile, light/dark, public documentation, editor workflows, layouts, and HTTP/HTTPS origins |
| Live browsers | Six executions passed: roles, MFA, realtime inbox, local SMTP/resource forms, and file logging enabled/disabled |
| Dependencies | No advisories among 1,054 checked packages |
| Documentation/API | 41 Markdown guides, five examples, 61 HTTP operations, and 64 schemas validated |
| Database transition | Private backup, catalog comparison, and transactional application-row fingerprints; no application records deleted |

The broad browser run exposed outdated selectors for the new Add panel title, mobile editor tabs, documentation image descriptions, and the intentionally removed authentication Appearance control. Those tests were corrected and rerun successfully. File-upload inspection now excludes its hidden native input and distinguishes the upload description from modal subtitles.

## Verification limits and retained decisions

- Real Google/Microsoft consent and callbacks require provider configuration; local service tests use fake provider/account/vault/clock ports.
- External customer InfluxDB and SMTP availability is outside isolated testing. Delivery tests use simulated metrics and local SMTP capture.
- The existing permissive Origin and forwarded-header policy remains documented in the [security review](security-review.md).
- Upstream Nuxt development warnings and large lazy vendor chunks are reported rather than hidden.
- Reachability checks do not prove every export is used or eliminate the need for runtime monitoring and future regression tests.
