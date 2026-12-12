# Changelog

This log records notable application changes. Dates use the project maintainer's local calendar. Unreleased entries describe development work and do not imply a tagged release.

## Unreleased — 2026-12-12 (Standard JSON responses)

Tracking: [#54](https://github.com/fajar-dev/observed_v2/issues/54).

- Moved public display timezone configuration to `GET /api/config`, alongside company; removed the old authentication-specific timezone route.

- Standardized all application JSON responses, including authentication, health and API-key access, through one success/error formatter.
- Kept payloads under `data`, moved validation details and sanitized stack frames under `error`, and updated empty commands to HTTP 200 with `data: null`.
- Updated browser transport, session renewal, API contracts, examples and fixtures; binary streams, SSE, file exports and redirects retain their native formats.


## Unreleased — 2026-12-12 (External-system API access)

- Add optional server-only `APP_API_KEY` authentication through `x-api-key` on existing administrative resource APIs, with setup protection and no fallback for invalid key headers.
- Record saved changes as External System without a fabricated user or session. Keep personal authentication endpoints session-only and preserve last-administrator protection.
- Support external notification streams and private query snapshots, redact key diagnostics, and document setup, scope, rotation and Swagger authorization.

## Unreleased — 2026-12-12 (Dashboard and alert soft deletion)

Tracking issue: [#52 — Add recoverable dashboard and alert deletion](https://github.com/fajar-dev/observed_v2/issues/52).

- Move dashboard and alert removal to a Deleted collection with server-side lifecycle filtering, restoration and separately confirmed permanent deletion.
- Preserve deleted dashboard versions and dependencies, reject normal reads/edits/evaluations, exclude deleted content from Overview and scheduling, and invalidate stale dashboard revisions.
- Restore alerts paused with cleared evaluation runtime; retain notification and activity history after permanent deletion.
- Add an incremental migration preserving existing records, lifecycle API contracts, localized actions, guides and isolated database/browser coverage.

## Unreleased — 2026-12-12 (Monitoring overview and mobile consistency)

Tracking issue: [#50 — Improve monitoring overview and mobile UI consistency](https://github.com/fajar-dev/observed_v2/issues/50).

- Add a compact illustrated welcome banner with a blue gradient and a raised illustrative sensor-network image, matching subtle gradients for monitoring summaries and plain dashboard cards consistent with the dashboard library.
- Prioritize dashboard cards and a role-aware first-dashboard setup flow, with compact monitoring counts. Remove the configuration-count strip from Overview.
- Count enabled firing rules from their stored evaluations and open the Firing filter directly, without triggering evaluations or sensor queries.
- Hide the Recent dashboards heading when empty and use compact, consistent empty states across dashboard, panel, session and activity views.
- Group mobile Documentation, Appearance and Language controls in a grip dropdown with shared preference choices; close it after selection and use soft search, utility and notification buttons.

## Unreleased — 2026-12-12 (Collection views and Alert Hook filters)

Tracking issue: [#48 — Complete application audit, illustrated authentication guides and collection views](https://github.com/fajar-dev/observed_v2/issues/48).

- Add consistent list/grid presentation to Alerts, Users and every Settings collection while retaining server-side search, pagination and actions.
- Filter Alert Hooks by All Hooks, Email or Telegram on the server and reset paging when the filter changes.

## Unreleased — 2026-12-12 (Application audit and illustrated authentication guides)

- Consolidate the unreleased migration history into one generated baseline containing the current schema and fixed provider seeds. Keep automatic startup strict; development resets and retained-data transitions remain explicitly authorized operator actions.
- Separate the browser API port, scope-owned request lifecycle, HTTP/session adapter and shared authentication configuration. Cancel orphaned work and ignore late results; retain explicit Nuxt/query cancellation ownership.
- Use Nuxt UI/Tailwind slot classes for panel structure, consolidate help controls, wrap tooltips within viewport bounds and move long field explanations into accessible hints.
- Fix collection-level marker validation and notification-history loading when scroll visibility remains unchanged across a request.
- Add separate, detailed Google, Microsoft, SAML and OIDC guides with synthetic screenshots, field references, testing, rotation and troubleshooting instructions.
- Load documentation articles separately, cache selected pages and search full text in cancellable batches instead of eagerly bundling every article.
- Declare the Activity API group and verify that every operation uses a documented tag.

## Unreleased — 2026-12-11 (Consistent forms and fixed authentication names)

Tracking issue: [#46 — Unify forms and searches with fixed authentication provider names](https://github.com/fajar-dev/observed_v2/issues/46).

- Use one shared compact search field across dashboard, alert, user and Settings collections, including Authentication.
- Align form sizing, query-builder utilities, required provider fields and shared password visibility controls. Add localized, contextual placeholders and safe authentication examples while keeping labels visible.
- Rename the Settings tab to Authentication and fix provider names to Google, Microsoft, SAML and OIDC. Remove the name input and reject name changes in the API; an incremental migration removes the editable name column while preserving credentials and account bindings.

## Unreleased — 2026-12-11 (Database-managed authentication providers)

Tracking issue: [#44 — Manage authentication providers in Settings with custom OIDC and SAML](https://github.com/fajar-dev/observed_v2/issues/44).

- Manage Google, Microsoft, one custom OIDC provider and one custom SAML provider in the Admin-only Settings → Authentication tab. Keep local password sign-in available.
- Encrypt saved provider credentials, retain blank secrets on edit and exclude secrets from responses and activity history. Preserve explicit account linking, Viewer-only self-registration and existing sessions.
- Derive callback and metadata URLs from APP_URL; show callback addresses beneath provider names. Remove provider environment settings and use concise, protocol-specific forms with help tooltips.
- Add browser-bound, expiring, one-time federation state shared through PostgreSQL, PKCE and signed OIDC token validation, and signed SAML response/assertion validation with request correlation and replay protection.
- Preserve existing account identities through an incremental migration and separate identities when issuer/client configuration changes. Document operator-managed credential transfer and new callback registration requirements.
- Expand isolated migration, protocol, credential-redaction and responsive UI coverage, including four-provider sign-in on compact screens.

## Unreleased — 2026-12-11 (Scoped thresholds and illustrated panel guides)

Tracking issue: [#42 — Add scoped panel thresholds and organize illustrated panel guides](https://github.com/fajar-dev/observed_v2/issues/42).

- Add independent query, field/column and sensor-marker thresholds with explicit inheritance: marker, field, query, then panel defaults. Scoped unit, precision, calculation and range settings remain independent of image/geographic coordinates.
- Separate series identity palettes and query colors from threshold presentation. Time-series and area charts support reference lines, numeric color segments, both or neither; bar charts color individual readings and optionally show limits. Reference limits support line styles and label visibility.
- Apply numeric threshold colors to metric values, gauge tracks, table cells and sensor-map markers. Adapt forms to each visualization, retain visible labels and avoid duplicate formatting or irrelevant table calculations.
- Preserve query labels, colors and independent threshold settings through duplication, removal, blank-query normalization and partial results. Keep original inspector values and authored Influx queries unchanged; existing dashboard JSON and revisions retain settings without an SQL migration.
- Add separate English guides for eleven panel types/modes with twenty-two synthetic result/editor screenshots, expand shared customization guidance and update API contracts and English/Indonesian application copy.
- Order the documentation index, desktop/mobile navigation and previous/next article links by reading workflow, with a dedicated panel-guide group and a shared navigation manifest.

## Unreleased — 2026-12-11 (Contextual panel customization and color rules)

Tracking issue: [#40 — Simplify SHMS panel customization and unify color rules](https://github.com/fajar-dev/observed_v2/issues/40).

- Adapt panel controls to visualization capabilities, returned series, available history, axes, numeric color display and table cell modes. Keep visible labels and provide focused help tooltips.
- Add per-query series labels and Palette-mode colors, preserving their identity through duplication, removal, blank-query normalization and Worker transport. Keep table column labels separate.
- Make dashboard palettes inherited defaults and move panel palette selection into Colors and thresholds. Preserve dormant chart overrides outside Palette mode without recoloring threshold rules.
- Add explicit greater-than, greater-or-equal, less-than and less-or-equal threshold operators, editable priority and a resulting-range preview. The last matching rule wins; existing starting bounds retain inclusive behavior.
- Color chart segments with the shared operator rules; handle single-boundary and constant-color charts without empty-gradient errors. Keep metric, gauge, table and sensor-map comparisons aligned and incomplete drafts stable.
- Add sample-point sizing, area fill style, maximum bar width and bar value labels, retaining only visualization-supported options on Apply.
- Expand English user guides and API contracts, add a detailed panel walkthrough with synthetic screenshots, and update English/Indonesian application copy. These changes require no SQL migration or sensor-query rewriting.

## Unreleased — 2026-12-11 (Scrolling dashboard tables)

Tracking issue: [#38 — Replace dashboard table pagination with bounded continuous scrolling](https://github.com/fajar-dev/observed_v2/issues/38).

- Replaced dashboard table-panel pagination with continuous virtual scrolling. Local/binary results render bounded row windows; stored results load only nearby original-row pages and cancel superseded reads.
- Kept query selection, table formatting and explicit inspector pagination. Scrolling does not rerun or rewrite the source query.

## Unreleased — 2026-12-10 (Focused activity history)

Tracking issue: [#36 — Focus activity history and expand the development handbook](https://github.com/fajar-dev/observed_v2/issues/36).

- Restricted Activity log to login outcomes and successful create/update/delete changes. Reads, queries, previews, connection tests, evaluations, exports, sign-out and no-op saves no longer produce records.
- Added before/after field details collected from actual persistence mutations with request isolation. Credentials, queries and private payloads expose only redacted change markers.
- Removed the browser export-report API and its client callers; narrowed filters and aligned English/Indonesian labels.
- Added an additive Drizzle migration for typed change arrays. Existing history is preserved; older out-of-scope entries are filtered without deletion and unavailable historical differences are not invented.

## Unreleased — 2026-12-10 (Development and operations handbook)

- Expanded the tool-neutral AI development handbook with source ownership, architecture/DI rules, feature implementation recipes, verification/debugging and cross-tool handoff templates.
- Documented runtime flows, API conventions, exact query transport/storage, rolling refresh, isolated QA environments, performance capacity, on-premises deployment and release/recovery procedures.
- Added a detailed realtime monitoring user guide with existing synthetic screenshots and linked the new material from repository and documentation entry points.
- Corrected older query/security/backup descriptions to distinguish overview snapshots, raw compatibility and bounded internal queries. These handbook additions do not themselves change runtime behavior.

## Unreleased — 2026-12-10 (Exact sensor queries and rolling dashboards)

- Preserve authored Flux/InfluxQL text, aggregation functions, explicit intervals, filters and limits; remove automatic resolution rewriting and coarser retries.
- Stream upstream CSV/chunked JSON into versioned Protobuf batches with gzip, backpressure, cancellation, record/deadline guards and validated completion/error frames.
- Prepare sensor charts in bounded Workers and draw with Canvas while preserving original-value reductions, peaks, tooltips, dual axes, legends and snapshot exports.
- Display progressive overview snapshots before query completion and retain exact rows in private, bounded temporary storage. Load inspector/table pages, viewport detail and CSV only when requested, without rerunning InfluxDB.
- Advance all relative ranges with rolling snapshots, overlapping tail reads and repaired aggregate boundaries. Reuse immutable interior blocks and reconcile older corrections periodically.
- Select the same waveform samples for rolling and manual refresh at identical time bounds; preserve zoom and load detail from the newest completed snapshot.
- Skip busy automatic refresh ticks, preserve complete results on refresh failure, and add Default refresh in dashboard Settings with Off for new dashboards. Toolbar selection remains view-only.
- Keep cache-bypassing streams inside the shared server admission queue; retain only complete small results in the independent short-lived RAM cache. No Redis or SQL migration is required.
- Separate pure rolling-window planning, validated source execution and stored-result HTTP handling; centralize retention limits and restrict fallback to cache-specific failures.
- Share lazy paging and original Query A/B/C selection across table and inspector views, including partial failure and recovery; validate paired/ordered time bounds before execution.
- Strengthen architecture checks for type-only imports, Node I/O dependencies and direct HTTP access in business layers. Update query contracts, English/Indonesian messages, guides, troubleshooting and regression coverage.

Tracked in [issue #34](https://github.com/fajar-dev/observed_v2/issues/34). Target-hardware throughput and a 24/7 soak remain separate operational validation.

## Unreleased — 2026-12-08 (OpenStreetMap sensor maps)

- Integrated `@nuxtjs/leaflet` with a dedicated geographic renderer and shared sensor-reading bindings.
- Added map/image background selection, coordinate entry, click/drag marker placement, saved viewport, fit-to-markers and custom OSM tile configuration for on-prem installations.
- Preserved existing image-plan coordinates, formatting, thresholds, imports and revisions; validated geographic coordinates/tile URLs and escaped additional provider attribution.
- Updated English/Indonesian forms, OpenAPI contracts, examples, guides and regression coverage. No SQL migration is needed.

## Unreleased — 2026-12-08 (Runtime audit and visualization rewrite)

- Rewrote the visualization dispatcher with focused table and metric renderers. Tables no longer build unused chart series; raw inspector precision, field formatting, virtual scrolling, metric layouts and gauge styles remain supported.
- Corrected metric sparklines to preserve irregular sensor time intervals and bounded, peak-preserving geometry. Gauge geometry handles missing and non-finite readings without invalid dimensions.
- Propagated cancellation signals through resource-option requests and strengthened architecture checks against direct framework/persistence dependencies in domain/application code.
- Stop notification streams/history and panel/variable queries before sign-out revokes the session, preventing background 401/refresh races. Failed sign-out retains the current account and allows retry.
- Removed decorative identity icons from resource tables, Overview records and dashboard cards; retained concise title/metadata hierarchy and functional action buttons.
- Aligned remaining credential/delivery messages and maintenance documentation with Settings and the validated migration journal. Documentation remains in English.

## Unreleased — 2026-12-08 (Default table pagination)

- Set all collection tables and API collection defaults to 10 rows through a shared constant, retaining 25/50/100 choices and the existing upper bound. Updated contracts, examples, fixtures and guides together.

## Unreleased — 2026-12-08 (Activity table consistency)

- Removed the Activity log refresh control and aligned its action menu, badge variants, metadata spacing, empty state and external pagination with other administration tables.
- Extended the shared identity styling to recent dashboard links on Overview while retaining folder labels and dates.
- Standardized dashboard, alert, source, hook, user, activity and session identity cells with one shared title/metadata component; dashboard icons now match navigation, and record identity leads the alert/activity tables.

## Unreleased — 2026-12-08 (Unified Settings)

- Replaced Configuration with a unified Admin Settings page at `/settings`, with independent Data sources, Alert Hooks and Activity log tabs.
- Removed standalone Activity navigation/page and the old Configuration route; aligned labels, navigation, deep links, feature folders, guides, screenshots and regressions.
- Only the selected settings section loads its data; activity history and existing monitoring data remain unchanged.

## Unreleased — 2026-12-08 (User activity log)

- Added an Admin-only Activity log page/menu with server-side search, pagination, area/result filters and event details.
- Recorded authenticated API access/queries, monitoring/configuration/account changes, sign-in/MFA/provider/sign-out outcomes and browser exports using credential-free metadata and retained actor snapshots.
- Added a reviewed, additive Drizzle activity-history migration, typed read/report contracts, localized UI, regression coverage and user documentation. Existing monitoring records remain unchanged.

## Unreleased — 2026-12-08 (Illustrated user documentation)

- Added a complete illustrated user manual covering sign-in, monitoring, dashboard authoring, queries, design, variables, imports, alerts, delivery, administration, security, mobile, kiosk and troubleshooting.
- Added detailed dashboard-design/sensor-map and daily-monitoring/handover guides, refreshed synthetic screenshots, and corrected outdated recipient, notification and settings instructions.

## Unreleased — 2026-12-08 (Recently opened dashboards)

- Overview prioritizes successfully opened dashboards using per-account browser history, then fills remaining slots with newest-created unvisited dashboards, without duplicates. The section is labeled Recent dashboards.
- Resolves at most four lightweight dashboard summaries on the server from a bounded visit-order parameter, without fetching full dashboard definitions or loading the entire library.

## Unreleased — 2026-12-08 (Repository audit)

Tracking issue: [#28 — Expand SHMS dashboard design and resolve repository audit findings](https://github.com/fajar-dev/observed_v2/issues/28).

- Kept dashboard folder filters stable with folder identities, including user-authored folder names matching internal filter choices.
- Coordinated targeted refreshes for paginated alert/session/user collections, including realtime notification updates and MFA changes.
- Allowed sensor-map markers to bind any returned series while collecting reading samples only for selected markers; retained the 50-marker configuration limit and ordinary chart-series bounds. Marker creation now uses the shared UUID helper on HTTP installations.
- Kept image-source controls synchronized with external resets, supplied a semantic pill-radius token, and localized coordinate/threshold and dashboard-variable prompts consistently.
- Removed unused panel counts from dashboard summaries and reused shared request schemas for session revocation and dashboard import repair in both handlers and OpenAPI.
- Preserved Flux package/import declarations, including aliased imports and trailing comments, before injecting runtime time-window options.
- Neutralized spreadsheet formulas in CSV headers and whitespace-prefixed text cells without changing numeric readings or exact integer strings.
- Corrected documentation source links to the configured repository and repaired the synthetic-origin browser harness so it serves application assets instead of falling through to DNS.

## Unreleased — 2026-12-08 (Form alignment)

- Aligned paired field labels and controls with a shared subgrid layout across panel options, dashboard appearance, alert conditions, Alert Hook connection fields, data sources and profile forms. Long labels no longer stagger neighboring inputs.
- Grouped sensor-marker actions with equal widths, consistent spacing and wrapping labels; retained complete labels in narrow sidebars.

## Unreleased — 2026-12-08 (Dashboard collections)

- Used the standard select for dashboard folder filtering, with stable folder options and explicit All folders and General choices, to avoid recursive menu updates.
- Added a fictional bridge illustration and a concept sensor-plan asset for locally configured monitoring dashboards. These images do not represent surveyed installations.

## Unreleased — 2026-12-08 (Panel style sidebar)

- Moved Browse styles into the Add/Edit panel sidebar with an inline, scrollable preset grid that follows the visualization selected in the header, without a filter dropdown. Selecting a style keeps the gallery and preview open; mobile uses the existing Appearance tab.
- Kept content footers transparent and placed the dashboard footer inside its themed canvas, including kiosk, so no separate footer background interrupts the page.

## Unreleased — 2026-12-07 (Dashboard design)

- Added a visual gallery with 38 panel presets, 12 dashboard themes and 12 color palettes, preserving sensor queries, units, threshold values and layout.
- Added configurable card backgrounds, gradients, glass, borders, corners, spacing and titles; expanded graph, metric, gauge, bar gauge, table and text styling.
- Added image-based sensor maps with live readings, field formatting and click-to-place markers. Background images support upload or URLs.
- Kept appearance optional in the existing dashboard JSON configuration, including native import/export, revisions and kiosk, without a database migration.

## Unreleased — 2026-12-07 (Dashboard labels)

Tracking issue: [#26 — Add realtime alert sounds and refine monitoring views](https://github.com/fajar-dev/observed_v2/issues/26).

- Removed panel-count labels from dashboard row headers, dashboard library cards, recent dashboard links on Overview, and the dashboard diagnostic header. Folder labels and row controls remain available.

## Unreleased — 2026-12-07 (Profile sign-in methods)

- Refined provider linking with reusable Google/Microsoft brand marks, compact soft rows, explicit connection status and compact primary linking buttons. Notification settings use a matching soft row, right-aligned switch and responsive sound-preview footer.
- Session Revoke and Turn off MFA actions now use the danger color with the shared soft button variant.

## Unreleased — 2026-12-07 (Realtime notification sound)

- Added a short chime for new firing/recovery events, with no history replay and grouped playback for notification bursts.
- Included sound in the existing account Alert pop-ups preference and added Test sound in Profile. Audio unlocks through user interaction, stops when pop-ups are disabled or on sign-out, and fails silently when browser playback is unavailable.

## Unreleased — 2026-12-07 (Sidebar support)

Tracking issue: [#24 — Remove absolute session expiry and add sidebar support](https://github.com/fajar-dev/observed_v2/issues/24).

- Added a localized sidebar help banner linking to AMTI, with a compact help button when the sidebar is collapsed.

## Unreleased — 2026-12-07 (Continuous authenticated sessions)

- Removed the absolute 30-day session deadline. Access tokens retain their 10-minute lifetime, and refresh-token rotation, replay detection, sign-out and account/session revocation remain enforced.
- Remembered browser cookie persistence is renewed at each successful refresh. Browser-session cookies remain the default when Remember me is unchecked.
- Added a reviewed Drizzle migration that preserves session records, token hashes and revocations, and removes the obsolete session-expiry column. Session API contracts no longer advertise an expiry date.

## Unreleased — 2026-12-07 (Server-side collection contracts)

Tracking issue: [#22 — Standardize API contracts and SHMS editing workflows](https://github.com/fajar-dev/observed_v2/issues/22).

- Standardized application routes under `/api` and moved the public health check to `/health`; updated clients, middleware, OAuth callbacks, cookie paths, documentation and tests together.
- Moved resource search, filters, sorting, counts, and pagination to validated PostgreSQL queries with a consistent items/pagination envelope.
- Replaced full dashboard lists with summaries; definitions and version snapshots now load only for the selected action. Overview uses server aggregates and header search requests bounded summaries.
- Added dedicated unpaged source, hook, and folder option endpoints that return every choice with only the metadata needed by selects. Removed duplicate expanded relation IDs from alert summaries and redundant parent IDs from version responses.
- Updated Nuxt Icon DevTools registration through a pinned compatibility patch to remove the deprecated-API warning without suppressing diagnostics.
- Standardized settings and inspector overlay headers and inspector action labels. Inspector Data now preserves raw small decimals and integer strings rather than applying panel rounding.
- Updated frontend consumers, OpenAPI, fixtures, and user/developer contracts together. Existing application data and database tables are retained.

## Unreleased — 2026-12-07 (Static authentication charts)

- Authentication banners now show five static sensor visualizations in a two-card upper row and three-card lower row, including tilt and laser distance, without moving charts or changing readings.

## Unreleased — 2026-12-07 (Shared query code editor)

- Reused the JSON import code editor for Flux and InfluxQL queries through a language-aware shared CodeEditor component. Preserved the query builder, reactive preview, and Ctrl/Cmd+Enter run shortcut.
- Added Flux lexical highlighting and an InfluxQL SQL dialect with appropriate keywords, quoted identifiers, functions, and macros. Language changes preserve the query text and editor state; semantic colors support light/dark themes.

## Unreleased — 2026-12-07 (SHMS workflow and database refactor)

Tracking issue: [#20 — Refactor SHMS editors and consolidate database baseline](https://github.com/fajar-dev/observed_v2/issues/20).

- Rebuilt panel forms with visualization-specific Nuxt UI accordion groups, curated SHMS units, one sensor/column label, centralized colors, and mobile Data/Appearance tabs. Removed manual geometry inputs and Pie rendering; dashboard drag/resize preserves layout. Pie JSON imports convert to Bar with a warning.
- Split alert editing into focused condition/settings components with accordion groups that reopen on validation errors.
- Added Upload/Paste import tabs with Nuxt UI FileUpload and a reusable CodeMirror JSON editor. Preserved the file-size limit, source mapping, validation, and diagnostic invalidation.
- Simplified dashboard settings around General, accordion variables, saved Versions, and Advanced JSON/export/delete actions. Removed unused settings state and duplicate range actions.
- Replaced historical upgrade/placeholder migrations and runtime adoption/repair code with one generated current-schema Drizzle baseline and an ordered, immutable migration runner that rejects unfinished templates before recording them. The local database was backed up and deliberately reconciled; transactional fingerprints verified every application record was retained.
- Added PostgreSQL integration coverage to CI and verified 164 unit tests, eight isolated database tests, 56 fixture browser checks, and six isolated live-browser executions. Local SMTP capture and simulated upstreams were used; no customer notifications were sent.
- Retained company and AMTI footer branding in kiosk mode. Updated English/Indonesian catalogs, user/developer guides, API contracts, editor screenshots, and source inventory.

## Unreleased — 2026-12-07 (Authentication banner and company footer)

Tracking issue: [#18 — Refresh SHMS authentication banner and add company content footer](https://github.com/fajar-dev/observed_v2/issues/18).

- Rebuilt the SHMS authentication banner around a locally bundled architectural background and three compact animated sensor charts. Accelerometer demonstration readings use g; all values are illustrative and do not represent a monitored site or a safety assessment.
- Replaced the previous sensor illustration with focused preview/chart components and a scoped animation composable. Reduced-motion preferences stop movement and simulated-value updates; hidden mobile banners and inactive browser tabs do not update readings.
- Refined English/Indonesian banner text, provider-button contrast, and the authentication background while preserving sign-in, setup, remembered sessions, MFA, and AMTI branding.
- Added a content footer with the public `APP_COMPANY` value on the left and semibold “Powered By AMTI” on the right. The primary-blue AMTI link opens `https://amti.co.id` in a new tab. The footer follows scrolling content and is omitted in kiosk mode.
- Unified mobile Appearance and Language controls with the header's neutral ghost buttons. Desktop sidebar preferences retain their existing presentation.
- Updated the minimatch override and lockfile to 11.0.10 to address GHSA-3924-r96c-gp9w reported by the dependency audit.
- Verified 156 unit tests, six fixture browser checks for authentication, responsive layout, identity, footer branding, sidebar navigation, and kiosk, plus reduced-motion checks and 15 regenerated documentation screenshots. All application API responses used synthetic fixtures.

## Unreleased — 2026-12-04 (Alert Hooks)

Tracking issue: [#16 — Replace SMTP accounts with Email and Telegram Alert Hooks](https://github.com/fajar-dev/observed_v2/issues/16).

- Replaced SMTP accounts with reusable Email and Telegram Alert Hooks. Each hook owns its encrypted credentials and up to 50 destinations; alert rules select In-app only, Email, Telegram, or both.
- Added isolated per-destination delivery tracking, partial-failure retries, and recovery delivery only to destinations that received firing. In-app transitions remain independent of external delivery.
- Migrated SMTP connections and rule recipient lists into Email hooks without merging different audiences, losing encrypted credentials, or replaying successful firing deliveries. Historical schema adoption now validates the immutable baseline snapshot before later migrations.
- Updated administration, rule editors, overview counts, English/Indonesian copy, API contracts, examples, documentation, and fixture tests around Alert Hooks. Connection tests do not send notifications.
- Applied the reviewed migration to the local application database after creating a private PostgreSQL backup and verifying retained records and encrypted credentials. No database reset was performed.
- Verified 156 unit tests, 10 isolated PostgreSQL migration/authentication/role/notification/MFA tests, desktop/mobile hook editing, four-method rule selection, and live Email delivery through a local SMTP capture server. Telegram uses simulated HTTP responses in tests; no real notifications were sent.

## Unreleased — 2026-12-04 (SHMS interface and authentication)

Tracking issue: [#14 — Refresh SHMS identity and authentication experience](https://github.com/fajar-dev/observed_v2/issues/14).

- Positioned Observed as a Structural Health Monitoring System (SHMS) for visualizing sensor readings, reviewing structural response trends, and receiving configured alerts. Updated English/Indonesian copy, metadata, alert emails, guides, OpenAPI examples, and demonstration screenshots while preserving AMTI branding.
- Rewrote authentication into focused credential, verification, layout, and banner components. The full-viewport layout places the form on the left and an inset SHMS banner on the right, with a continuous gradient/dot background and subtle decorative rings.
- Added glass sensor cards combining Strain Gauge and Accelerometer charts with Temperature, Tilt Meter, and Laser Distance Meter metrics. Readings are illustrative and do not represent a live installation or a safety assessment.
- Added the runtime `APP_COMPANY` banner label without an icon. Enlarged the authentication logo to 52 px and retained its full light/dark version on mobile. Removed the adjacent wordmark, footer list/divider, and authentication Appearance/Language controls while retaining saved browser preferences.
- Balanced responsive typography, shared input styling without leading icons, loading/retry states, provider sign-in, first-administrator setup, remembered sessions, and authenticator/recovery verification. Standalone preference buttons use the shared soft style; sidebar menus retain their ghost style.
- Kept monitoring data, identifiers, queries, role permissions, session protection, and sensor acquisition boundaries unchanged.
- Verified 153 unit tests, five fixture browser checks for authentication/layout/localization/identity, and full mobile-logo selection in light/dark modes. Formatting, lint, type checking, dependency audit, documentation/OpenAPI validation, architecture inventory, and production build/release-output preparation passed.

## Localization — 2026-12-04

Tracking issue: [#12 — Add English and Indonesian localization and appearance preferences](https://github.com/fajar-dev/observed_v2/issues/12).

- Added English and Indonesian application localization with `@nuxtjs/i18n` and Nuxt UI's built-in locale integration, backed by matching feature-organized JSON catalogs.
- Added a shared Language dropdown beside Appearance on desktop/mobile, authentication, and documentation headers. English is the default, and browser storage remembers the selected language.
- Localized application controls, navigation, static options, validation, and notifications while preserving user-authored content, identifiers, routes, and application time-zone settings.
- Verified 152 unit tests and 19 browser checks, including language persistence, Indonesian validation, mobile bounds, editor options, and date pickers. Production build/release checks and the dependency audit passed.

## Appearance preferences — 2026-12-04

- Replaced theme toggles with a shared Appearance dropdown offering Light, Dark, and System across desktop/mobile, authentication, documentation, and Swagger.
- Defaulted new browser preferences to System, following operating-system changes while retaining saved explicit preferences. The trigger uses a sun/moon icon without a trailing arrow.

## Drizzle persistence — 2026-12-04

Tracking issue: [#10 — Adopt Drizzle persistence and refine dashboard controls](https://github.com/fajar-dev/observed_v2/issues/10).

- Rewrote PostgreSQL repositories with typed Drizzle schemas, query builders, joins, upserts, and row locks while retaining application ports and constructor injection.
- Replaced hand-maintained schema DDL/version modules with generated Drizzle Kit SQL, snapshots, and a standard hash/timestamp journal. Compatible schemas are validated and adopted without resetting records or archived migration history; historical constraint names are aligned for future migrations.
- Preserved setup, refresh replay protection, MFA, encryption, revisions, atomic alert events, and string bigint cursors. Migration assets are bundled with release output; added generation, consistency-check, and explicit migration commands.
- Verified 149 unit tests, nine PostgreSQL integration tests, and four isolated live browser flows. Type checking, lint, documentation/OpenAPI, architecture inventory, migration consistency, dependency audit, production build, and release packaging checks passed. Test databases and local SMTP capture were used.

## Header blur — 2026-12-04

- Strengthened the application header backdrop blur and increased its transparency while preserving spacing and controls.

## Dashboard controls — 2026-12-03

- Replaced native browser date/time controls in absolute ranges with Nuxt UI segmented inputs, calendars, and hour/minute/second selectors, preserving second precision, application-zone conversion, and range validation.
- Reduced dashboard variable dropdowns, multiple-selection fields, and text inputs to the shared `sm` control size while retaining their existing width.

## Header and shortcuts — 2026-12-03

Tracking issue: [#8 — Polish header glass, dashboard icons, and alert settings](https://github.com/fajar-dev/observed_v2/issues/8).

- Matched Dashboard icons in Quick access, summary cards, resource links, and search results to the sidebar and page headings.
- Removed the Manage SMTP accounts shortcut from alert-rule settings. SMTP configuration remains available through Configuration.
- Increased application-header translucency and backdrop blur for a stronger frosted-glass appearance in light/dark desktop/mobile views. Header geometry, controls, and kiosk spacing remain unchanged.
- Verified the updated appearance in four desktop/mobile color-mode combinations. Nine Overview, Quick access, and dialog browser checks passed, alongside lint, documentation/OpenAPI, architecture inventory, production build, and release-output verification.

## Database migrations and header — 2026-12-03

Tracking issue: [#6 — Clean up migrations and align dashboard header styling](https://github.com/fajar-dev/observed_v2/issues/6).

- Matched dashboard page-heading icons to the sidebar and added a subtle glass blur to the pinned desktop/mobile application header. Header spacing remains correct in normal and kiosk layouts.
- Separated baseline DDL, ordered versioned migrations, and the PostgreSQL migration runner. Baseline `2026120301` avoids collisions with earlier versions 1–15 and runs once under an advisory lock.
- Preserved historical migration rows and all main application records while retiring only resource-grant/read-state tables and creator metadata. No database or application-data reset is required.
- Verified fresh initialization, restart, concurrent adoption, record preservation, and failed-migration rollback/retry. Eight isolated PostgreSQL integration checks and 149 unit tests passed. Five browser regressions covered sidebar navigation, desktop/mobile layouts, scrolling lists, and kiosk mode; visual checks verified matching dashboard icons and the pinned glass header in light/dark desktop/mobile views. Formatting, lint, type checking, documentation checks, architecture inventory, build, and release-output verification also passed.

## Monitoring access and notifications — 2026-12-03

Tracking issue: [#4 — Simplify roles, notifications, and Overview](https://github.com/fajar-dev/observed_v2/issues/4).

### Changed

- Shared all dashboards, alert rules, and notification history across signed-in accounts. Admins have full access; Editors create, edit, evaluate, and delete all dashboards and alerts; Viewers remain read-only. User and connection administration remain Admin-only.
- Replaced persisted notification read state with a temporary red bell indicator. Clicking the bell dismisses it until a newer event arrives. Reloading or signing out and back in restores it when notifications exist. Empty inboxes never show the dot; notification history stays newest first, including realtime updates while the inbox is open.
- Slightly lightened dark-mode form fills through shared semantic tokens.
- Updated role guidance, notification documentation, API contracts, schema examples, source inventory, and synthetic screenshots.

### Removed

- Removed per-dashboard and per-alert permission assignments, permission editors and endpoints, resource-grant persistence, and creator-based restrictions.
- Removed notification read/unread fields, counters, acknowledgement actions, the read-state endpoint, and read-state persistence.
- Removed the Overview Needs attention and Recent activity panels, their presentation state, and their status polling. Summary cards and recently updated dashboards remain.

### Database

Schema version 3 upgrades versions 1 and 2 of the rewrite baseline by retiring resource grants, notification read tracking, and creator metadata. Accounts, roles, authentication records, dashboards, alerts, revisions, and notification events are retained. Older development schemas are outside this upgrade contract.

### Verification

149 unit tests and seven PostgreSQL integration tests passed. Isolated live browser checks covered shared role access, cross-creator editing/deletion, session revocation, configuration forms, JSON import, notification history, and local SMTP firing/recovery capture. Desktop/mobile fixtures also passed; the final eight-test Overview/inbox run checked the temporary dot lifecycle, new-event ordering, removed panels, summaries, responsive layouts, and Quick access.

Formatting, lint, type checking, documentation/OpenAPI validation, architecture inventory, production build, and release-output verification passed. Real OAuth providers and customer InfluxDB/SMTP services were not exercised. No active installation database was reset and no external email was sent.

## Architecture and UI rewrite — 2026-12-03

Tracking issue: [#1 — Application architecture and UI rewrite](https://github.com/fajar-dev/observed_v2/issues/1).

### Changed

- Reorganized reusable frontend components, composables, HTTP adapters, and helpers under `app/shared`. Data sources and SMTP accounts now own their feature modules, while Configuration composes their navigation.
- Split authentication persistence into account, session, identity, and attempt adapters. Moved OAuth orchestration into an injected application service and kept HTTP callbacks focused on cookies, sessions, and redirects.
- Moved dashboard and alert persistence ports and adapters into their feature folders, narrowed resource-store capabilities, and retained dependency composition in `server/bootstrap`.
- Separated query formatting, field appearance, and time-series transformations. Reused cancellation-aware request coordination for query batches, alert previews, and source connection tests.
- Replaced the historical development migration chain with a complete schema baseline organized by identity, resources, access, and notifications.
- Standardized application layout, tables, toolbars, forms, pagination, and navigation around Nuxt UI and semantic Tailwind utilities. Removed redundant layout wrappers and custom styling.
- Refined the desktop sidebar, compact rail, account menu, search, appearance controls, and Documentation link. Mobile retains header utilities, full-width content, and bottom navigation.
- Unified page-description typography, reduced corner radii and shadows, improved form-field contrast, added primary-blue gradients to Overview summary cards, and darkened dark-mode content surfaces.
- Updated architecture, installation, UI, testing, and troubleshooting guides, regenerated the source inventory, and refreshed synthetic documentation screenshots.

### Fixed

- Prevented superseded query responses, alert previews, and connection tests from replacing newer results or errors. Editing or deleting a source invalidates its connection test.
- Validated OAuth flow state, provider, expiry, and the original linking session before issuing credentials or binding an identity.
- Corrected a Tailwind token collision that could collapse full-width containers, and registered semantic scales with Nuxt UI's class merger so component overrides replace defaults consistently.
- Corrected mobile toolbar wrapping for long dashboard titles and kiosk controls, and preserved full-width Overview list rows.
- Replaced obsolete browser style selectors with semantic roles/data hooks and waited for sidebar transitions before measuring the collapsed rail.

### Installation requirement

Use a fresh application database for the new schema baseline. Historical development schemas are not an upgrade contract. Schema initialization does not erase existing data, and the rewrite did not reset an active installation. See [local installation](installation/local.md) and [database schema](architecture/database.md).

### Verification

The rewrite passed 150 unit tests and six PostgreSQL integration tests. Browser coverage includes desktop/mobile fixtures, targeted regression reruns, and isolated live permissions, MFA, source/SMTP forms, JSON import, firing/recovery, inbox receipts, and logging checks. Formatting, lint, type checking, documentation/OpenAPI validation, architecture checks, production build, and release-output verification completed successfully.

The dependency advisory audit reported no vulnerabilities among 974 checked packages. Integration and live-flow tests used disposable databases, simulated metrics, and local SMTP capture. Real OAuth providers and customer InfluxDB/SMTP services were not exercised. See the [quality audit](development/quality-audit.md) for details and limits.
