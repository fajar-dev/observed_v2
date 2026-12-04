# Architecture and quality audit

This review covers the runtime source inventory, dependency boundaries, shared contracts, database initialization, and desktop/mobile application flows. Automated checks inspect every indexed module; focused manual review covers composition, authentication, persistence, asynchronous requests, and shared UI. Neither static reachability nor test coverage proves every possible deployment correct.

## Structure and dependency ownership

The frontend now groups reusable presentation, composables, HTTP adapters, and pure request coordination under `app/shared`. Data sources and SMTP accounts own their components and collection access; Configuration composes navigation between them. Thin page entries mount feature views. No compatibility barrels remain for the moved modules.

Server composition lives in `server/bootstrap`. Feature-owned dashboard and alert repositories sit beside their application services, behind feature domain ports. Generic storage contracts restrict the allowed resource kinds. The authentication repository is composed from focused account, session, provider-identity, and attempt adapters, sharing user-row decoding. Services retain constructor injection, transactional locks, and testable ports.

OAuth orchestration lives in an application service rather than HTTP callbacks. It validates encrypted flow state, provider and expiry, rechecks linking sessions, and issues credentials only after a verified sign-in. HTTP adapters own cookies, redirects, request metadata, and response mapping.

The architecture inventory checks local imports, frontend/backend separation, domain and application boundaries, and reachable runtime modules. It is generated from source rather than maintained as a second manual file list.

## Database baseline

Typed Drizzle tables define identity, resources, and notifications. Repositories use ORM builders; generated Drizzle Kit SQL and snapshots define migrations. A locked transaction runner applies pending SQL and standard hash/timestamp journal entries. Compatible existing schemas are validated and adopted with key names aligned, while historical version rows and application records remain intact. Incompatible shapes fail without reset. Release output carries the migration assets.

The baseline includes MFA, persistent sessions, per-user notification preferences, SMTP accounts, and dashboard revisions directly. Role capabilities, refresh replay protection, one-time setup, encrypted credentials, concurrent dashboard updates, notification history, and bigint string cursors remain enforced. Integration tests use disposable databases.

## Asynchronous behavior and visualization

`LatestRequest` centralizes cancellation and stale-success/error suppression. Query batches, alert previews, and data-source connection tests reuse it. Query results retain their original query indices after partial failure. Editing or deleting a source invalidates its connection test; changing or dismissing an alert preview cancels obsolete work.

Visualization domain modules separately own field appearance, metric formatting, and time-series construction/reduction. They remain independent of Vue, HTTP, and persistence. Pure calculations remain functions; lifecycle and orchestration remain injected services or controllers.

## Shared presentation

Application layout, toolbars, controls, gutters, pagination, and navigation use Nuxt UI slots and semantic Tailwind utilities. Data sources, SMTP accounts, and sessions use Nuxt UI tables. Nuxt configuration derives class-merger scales from the same CSS tokens so semantic overrides replace component defaults predictably. Redundant table/layout wrappers and their custom CSS have been removed. Custom styles remain for dynamic GridStack geometry, visualization containers, documentation prose, semantic tokens, and the authentication illustration.

Desktop retains its inset content frame, collapsible sidebar, solid active navigation, search, and sidebar utilities. Mobile retains header Documentation/account controls, flat full-width content, and bottom navigation. A visual regression caught a Tailwind token collision that reduced container width to zero; full-width containers now use an explicit supported width constraint. Browser layout checks cover usable bounds and toolbar controls.

## Contracts and verification

Notification responses now expose event history and realtime updates without read-state fields or a mutation endpoint. Other `/api/observe` routes, documented configuration identifiers, native dashboard JSON, and shared monitoring visibility now follow role-based authorization. The generated OpenAPI specification covers 61 HTTP operations and 64 schemas. Documentation describes the rewritten structure and validated schema adoption; synthetic screenshots illustrate the shared UI.

Run the commands in [Testing and quality checks](testing.md). Checks include formatting, lint, TypeScript, unit tests, architecture inventory, documentation/OpenAPI validation, advisory audit, compiled output, PostgreSQL integration, browser fixtures, and isolated live flows. Report observed results for the current revision rather than reusing historical counts.

## Observed verification

The Drizzle persistence rewrite was verified locally on December 4, 2026:

| Check | Result |
| --- | --- |
| Architecture inventory | 334 reachable runtime modules, seven style sheets, no unresolved imports or boundary violations |
| Unit tests | 149 passed across 34 files |
| PostgreSQL integration | Nine passed across five files using an isolated fresh database |
| Browser coverage | Four isolated live checks passed against compiled production output: roles, MFA, notifications, and resource forms |
| Live browser flows | Shared content across all roles, cross-creator editing/deletion, session revocation after role changes, source/SMTP forms, JSON import, firing/recovery, and inbox history |
| Dependencies | Drizzle ORM and Drizzle Kit added; advisory audit found no vulnerabilities among 980 checked packages |
| Documentation and OpenAPI | Links/examples validated; 61 HTTP operations and 64 schemas checked |

Browser regressions exposed stale CSS selectors, an obsolete desktop account-location assertion, and a sidebar measurement that ran before its transition finished. Tests now use semantic roles/data hooks and wait for actual animations. A calculated-style assertion compares page-description typography across routes. Real form saves, encrypted credential retention, and local SMTP delivery were exercised rather than inferred from screenshots.

Formatting, lint, type checking, Drizzle journal validation, explicit migration execution, compiled build preparation, and release-output validation also completed. The compiled server initialized fresh isolated databases from a release directory without repository sources. Integration tests covered historical-schema adoption with account, connection, dashboard, alert, revision, notification, session, and MFA records preserved, as well as incompatible-schema rollback. Screenshot fixtures contain synthetic data. No active installation database was reset, and no external email was sent.

## Verification limits and retained decisions

- Real Google/Microsoft consent and callbacks require provider configuration; local service tests use fake provider/account/vault/clock ports.
- External customer InfluxDB and SMTP availability is outside isolated testing. Delivery tests use simulated metrics and local SMTP capture.
- The existing permissive Origin and forwarded-header policy remains documented in the [security review](security-review.md).
- Upstream Nuxt development warnings and large lazy vendor chunks are reported rather than hidden.
- Reachability checks do not prove every export is used or eliminate the need for runtime monitoring and future regression tests.
