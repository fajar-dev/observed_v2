# Application architecture

Observed provides the SHMS presentation and monitoring layer for sensor measurements already stored in InfluxDB. Acquisition and sensor calibration remain outside the application.

## Runtime components

```mermaid
flowchart LR
  Browser[Vue / Nuxt UI SPA] --> HTTP[Nitro HTTP API]
  HTTP --> Auth[Authentication and roles]
  Auth --> Services[Application services]
  Services --> PG[(PostgreSQL: configuration and accounts)]
  Services --> Influx[(InfluxDB: metrics)]
  Scheduler[Alert scheduler] --> Services
  Services --> SMTP[SMTP server]
  Services --> Telegram[Telegram Bot API]
  PG --> Stream[Notification SSE]
  Stream --> Browser
```

Nuxt uses `ssr: false`; the UI renders in the browser. Nitro's Bun preset runs the API, scheduler, and SSE in the application server process. Drizzle ORM maps typed PostgreSQL tables and builds persistence queries; PostgreSQL stores application state; InfluxDB is external. No message broker, Redis instance, or metric ingestion service is bundled.

## Source structure

| Location | Responsibility |
| --- | --- |
| `app/pages` | Thin route entries mounting feature views |
| `app/layouts`, `app/shared/components` | Layout composition, reusable Nuxt UI presentation, and navigation |
| `app/shared` | Reusable components, composables, HTTP/async adapters, pure presentation helpers |
| `app/features/<feature>` | Feature views, components, composables, utilities |
| `app/assets/styles` | Semantic tokens and shared styles |
| `shared/domain` | Zod schemas, types, catalogs, shared access rules |
| `shared/utils` | Pure layout, interpolation, variable, and import appearance functions |
| `shared/config` | Product identity |
| `server/api` | HTTP adapters, input validation, service calls |
| `server/http`, `server/middleware` | Principal context, request protection, error mapping |
| `server/domain` | Repository/gateway ports and application models |
| `server/features/<feature>` | Application services, feature-specific domain, infrastructure adapters |
| `server/platform` | Database connections, focused persistence adapters, credential vault, HTTP transport, clock |
| `server/bootstrap` | Configuration and dependency injection composition root |
| `server/plugins` | Scheduler and shutdown lifecycle |
| `tests`, `tooling` | Verification, architecture rules, build preparation |

Aliases: `~` refers to `app`, `~~` to the repository root, and `#shared` to shared code. Auto-imports are configured in [nuxt.config.ts](../../nuxt.config.ts). Do not assume `~` points to the repository root.

## Dependency injection

[createApplication](../../server/bootstrap/application.ts) composes the database, repositories, vault, InfluxClient, SMTP/Telegram gateways, clock, and services. `getApplication()` retains one container per process.

Application services use constructor-injected gateway ports from [ports.ts](../../server/domain/ports.ts) and focused persistence contracts from [resource-repository.ts](../../server/domain/resource-repository.ts). [Resource composition](../../server/bootstrap/resources.ts) assembles the generic record store, transactional resource-lifecycle adapter, dashboard snapshot repository, and alert evaluation repository; each service receives only the persistence capabilities it needs. AlertService, for example, receives repositories, source access, alert-hook delivery access, and a Clock, allowing unit tests to use fakes without external connections. Pure rules such as threshold evaluation remain functions. Classes handle service/adapter lifecycle rather than turning every value into an object hierarchy.

Visualization presentation uses a thin `QueryVisualization` dispatcher. `QueryResultTable` owns table columns, cell rendering and bounded virtual scroll windows; stored table panels fetch nearby original-row pages without showing pagination, while inspector paging remains explicit; `QueryStatistics` owns reductions and metric/gauge presentation. Chart geometry is constructed only for line, area and bar visualizations; streamed numeric metric preparation also uses the Worker pool, while raw inspector data bypasses panel transformations. Shared geometry functions preserve sensor time spacing and clamp gauge tracks without modifying original query samples.

## Password sign-in and optional MFA

`AuthService` validates local passwords and delegates enrolled accounts to the injected `PasswordSecondFactor` port. `MfaService` owns enrollment, proof verification, recovery codes, and challenge lifecycle; `PostgresMfaRepository` serializes changes on the account row. `TotpAuthenticator` implements standard TOTP and renders setup QR codes locally, while the credential vault encrypts active/pending secrets. Password sessions use a current password/MFA-revision guard before issuance. OAuth callbacks issue provider-verified sessions without entering the local MFA challenge. The Profile feature owns only presentation and API calls; Users shows the read-only enabled flag.

## Panel query flow

1. A panel composable builds QueryRequest from source, variables, and time state.
2. The shared API client handles sessions/refresh; QueryRunner cancels superseded requests.
3. Middleware permits every request origin, handles CORS preflights, and checks the session and role capabilities for actual API requests.
4. The controller validates the body with Zod and selects the negotiated response contract. The normal chart path delegates to QueryPresentationService; JSON/internal execution uses DataSourceService.
5. Source access loads configuration and decrypts credentials through the vault. Every overview source read enters the shared admission queue, including rolling boundary reads that bypass the small-result cache.
6. InfluxClient resolves authored variables/time macros without rewriting fixed windows, filters, functions or limits. It incrementally parses Flux CSV or chunked InfluxQL JSON with backpressure and disconnect cancellation.
7. The presentation service stores exact original protobuf blocks in private temporary files and publishes bounded replacement overviews with original-value statistics. Completed snapshots belong to the authenticated account and have explicit expiry/storage quotas. Eligible rolling refresh reuses exact interior blocks and fetches boundary intervals; unsupported queries use full evaluation.
8. The browser validates versioned length-delimited frames and completion, then prepares sampled Canvas geometry through a bounded Worker pool. Progressive results remain incomplete until the terminal frame. Partial query failures retain original Query A/B/C identities, and cancellation cannot replace newer results.
9. Inspector Data/JSON, table pages, zoom detail and CSV export read the completed snapshot only when needed; they do not rerun InfluxDB. The raw protobuf compatibility contract separately retains exact encoded blocks in the browser. See [query behavior](../reference/query-behavior.md#exact-streaming-execution), [wire protocol and storage](../reference/query-protocol.md), and [runtime flows](runtime-flows.md). Role mapping remains in `server/http/access-policy.ts`.

All authenticated users can query every source. There are no per-resource access assignments.

## Alerts and notifications

The scheduler always runs while the server process is alive. Every 10 seconds it obtains due rules, attempts per-rule PostgreSQL locks, queries/reduces values, computes pending/state, and sends required Email/Telegram messages. Evaluation state and in-app notification events are committed atomically through the repository. External delivery state is tracked per hook and destination; external delivery is not part of the SQL transaction.

Persistent notification events use a global sequence. The server stream checks database changes, sends the shared history through SSE. The HTTP event-stream adapter owns timers, backpressure, and disconnect cleanup; the thin controller rechecks authentication and role capabilities before each read. The client resumes with a cursor and falls back to polling, including when streaming is unsupported or malformed. There is no process-local-only pub/sub source of truth.

Notifications enter the inbox directly and have no read/unread status, count, or acknowledgement endpoint. The bell uses an in-memory dismissed cursor to hide its red dot after a click until a newer event arrives. Reloading or changing the signed-in account resets this cursor; it is not stored in browser storage or sent to the API. The current schema contains no notification read-state table. The per-user alert pop-up preference controls client pop-ups and their notification sound. It does not stop streaming, inbox updates, server evaluation, or external delivery.

## Dependency boundaries

Domain/shared code must not depend on Vue, HTTP controllers, or database drivers. Components do not execute SQL or decrypt secrets. Controllers do not duplicate business rules. Feature-owned dashboard and alert persistence ports live beside their application services, and their PostgreSQL adapters live in the same feature infrastructure folders. Generic persistence is restricted to the resource kinds each service needs. The PostgreSQL adapters use Drizzle builders over a shared connection/transaction wrapper; application ports and services remain ORM-independent. The architecture audit rejects domain imports of framework/adapters and application imports of transport, bootstrap, and persistence layers. Follow the [extension guide](../development/extension-guide.md) and update the [inventory](../reference/source-inventory.json) when adding code.

## Application time zone

`server/bootstrap/time-zone.ts` validates `OBSERVE_TIMEZONE` at runtime, defaulting to UTC. The public, credential-free `GET /api/config` endpoint supplies company and the same zone through awaited application-route middleware before application views mount. Standalone documentation routes skip this request and do not initialize application sessions or notification streams. Frontend formatting uses `app/shared/utils/date-time.ts`; absolute range conversion uses shared pure functions in `shared/utils/time-zone.ts`. The composition root injects the zone into AlertService for firing and recovery email formatting. Database timestamps and query boundaries remain absolute UTC instants.

## Production build pipeline

Nuxt/Vite minifies the frontend and Nitro minifies server application bundles with client/server source maps disabled. The build script then prepares and verifies `.output` through `tooling/release`. Preparation removes map artifacts and trailing dependency debug directives; verification is read-only and fails closed. The Vite build retains html-to-image and Swagger UI dependency licenses as comments in their generated chunks; license content contributes to the chunk hash. The root LICENSE remains the standard MIT license for Observed. These release operations do not change source files, domain behavior, credentials, or database contents. Client chunks have an enforced 500,000-byte application budget. The route-lazy, prebundled Swagger UI and ELK distributions have a separate 2,000,000-byte budget only when their chunks contain no application source. Mixing application code into a large vendor chunk still fails the stricter check; this replaces the generic Vite size advisory with enforceable project-specific limits.


## Visual dashboard snapshots

The dashboard snapshot composable presents PNG/SVG actions to every signed-in user. Its browser adapter synchronously clones rendered DOM text, values, computed appearance, and scroll offsets before asynchronous asset embedding. It neither requests new readings nor saves a dashboard revision. Captures exclude the application shell and editing controls; collapsed rows and the current responsive layout are preserved. PNG uses a bounded-resolution canvas; SVG contains a self-contained HTML foreignObject, so PNG is preferable for editors without foreignObject support. Linked images require browser CORS access and are read with a size/timeout limit; no server image proxy is added. Temporary capture DOM is removed on success or failure.


## Optional daily file logging

`server/bootstrap/logging` composes the process logger from runtime environment values, independently of database readiness. `DailyFileLogger` is a filesystem adapter for the domain `ApplicationLogger` port. Nitro hooks record requests and runtime errors; application services receive the logger through the existing composition root for source-query and alert events. No request bodies, query text, headers, SQL parameters, or raw Error messages are serialized. The writer appends JSON lines, rotates by application calendar date, applies owned-file retention, bounds its queue, and contains filesystem failures. The scheduler's shutdown lifecycle drains logging after service shutdown. Logging is off by default; see [operations logging](../operations/logging.md).

## Data availability

AlertService delegates query-window selection and condition evaluation to the availability evaluator. No-data checks query a moving timeout window, reuse the existing scheduler, pending/mute rules, atomic in-app transitions, recipient delivery tracking, and role capabilities. Query errors remain errors and cannot clear an active episode. No-data values are ages in seconds; condition-aware presentation is shared by inbox and realtime toasts, and email templates preserve the established layout with duration labels.


## OpenAPI documentation

`tooling/openapi` generates the committed root `swagger.yml` from shared HTTP input schemas and an explicit operation/response catalog. The public YAML route imports that file as a Nitro raw asset, so it works in the compiled Bun application without the source tree or a runtime filesystem lookup. `/swagger` mounts locally bundled Swagger UI in a dedicated public page, outside the authenticated application shell. It skips session/time-zone initialization and notification streams, uses the current origin, disables online validation and persistent authorization, and sends API requests only after the reader executes an operation. No application API policy or permission boundary is changed by exposing the reference.

## Application shell

The application layout composes the Nuxt UI dashboard group, desktop sidebar, rounded content frame, header, scrollable main region, and mobile bottom navigation. The content footer reuses the public `auth/config` company value and displays the AMTI credit; it follows the page in the main scroll region and remains visible in kiosk mode. Dashboard routes declare `contentFooter: page` and render that transparent footer through the ApplicationPage footer slot, keeping it within the themed canvas; other routes use the layout footer. The pinned header overlays scrolling content with a translucent background and frosted backdrop blur; the main region reserves its height and scroll padding outside kiosk mode. Sidebar state is owned by the existing Nuxt UI dashboard context and local-storage persistence; the header collapse button uses that same context. Navigation continues to derive from shared role access helpers. Kiosk removes the shell navigation and inset decoration while retaining the dashboard's own toolbar and controls. Public documentation and authentication keep their independent layouts.

## Rewrite boundaries

Frontend Data sources and Alert Hooks own their components, controllers, and collection access. Settings composes their tabs and the Admin-only Activity log. Shared components use Nuxt UI slots and Tailwind utilities; custom CSS is reserved for GridStack geometry, chart/container behavior, documentation prose, and the authentication illustration.

The query application layer owns cancellation-aware query batches. Shared `LatestRequest` coordination aborts superseded requests and suppresses stale successes and failures; query batches, alert previews, and data-source connection tests reuse it. Visualization domain modules separate time-series construction/reduction, metric formatting, and field appearance.

Federated authentication is rewritten around `FederationService` and `AuthProviderService`, with OAuth/OIDC and SAML gateways, encrypted fixed-provider configuration and a shared expiring PostgreSQL store. Bootstrap supplies the canonical `APP_URL`. HTTP routes only validate transport/cookies, invoke services, write normal sessions and redirect. Browser-bound flows, provider revisions and original linking sessions are checked; request/assertion consumption prevents replay across instances. Provider-scoped identity namespaces retain historical bindings without confusing a replacement issuer/client with the old identity source. [Authentication settings](../settings/authentication.md) describes the four supported entries and operational setup.

Authentication persistence is composed in [authentication.ts](../../server/bootstrap/authentication.ts) from focused account, session, provider-identity, and attempt repositories. Row decoding is shared inside that feature infrastructure. Account protection, refresh rotation, session guards, and identity binding retain their transactional locks.


## Authentication presentation

`SignInView` coordinates the existing `useSignIn` flow. `AuthCredentialsForm` handles sign-in/setup fields and validation; `AuthVerificationForm` handles authenticator and recovery-code entry. `AuthLayout` owns the full-viewport form/banner split, and `AuthBanner` composes the architectural introduction and `AuthSignalPreview` composes five compact sensor cards with fixed illustrative readings, and `AuthSignalChart` renders static decorative chart shapes without timers or animation. Form state types live in the feature domain. Authentication services, HTTP contracts, session rotation, and MFA proof validation remain in their existing layers.

## Shared code editing

`CodeEditor` owns the CodeMirror lifecycle, reactive document binding, accessible textbox semantics, keyboard-run action, and semantic-token theme. A language compartment switches between JSON, the Flux stream highlighter, and the InfluxQL SQL dialect without recreating the editor. `QueryEditor` composes this shared adapter with its existing Influx query builder; execution remains in the existing query runner.

## Server-side resource catalogs

`CatalogService` depends on a typed read-model repository port. The PostgreSQL adapter keeps SQL projections separate from query execution, applies validated search/filter/order/page predicates, and reads counts and items in one repeatable-read snapshot. It selects dashboard metadata and panel counts without retrieving full definitions, excludes credential columns, and expands alert source metadata without duplicating the source ID. Overview performs aggregate queries rather than counting downloaded entities.

Frontend `useServerCollection` binds list controls directly to bounded API pages and cancels superseded requests. Resource selectors use dedicated, complete option endpoints with minimal metadata. Their arrays have no pagination or table limit, and Nuxt UI handles option-label lookup locally. Dashboard definitions, version snapshots, and editable alert rules are fetched only for their corresponding action. Notifications retain ordered server cursor history and a client merge for incoming realtime events, rather than offset pagination or read tracking.

Authentication sessions have no absolute lifetime or inactivity timeout. Ten-minute access JWTs remain bound to current account/session state. Refresh consumes the old token and creates a new token; remembered browser cookies receive a renewed persistence deadline independently of the server session. Sign-out, revocation, replay detection, and account security changes continue to invalidate sessions.

Notification audio is a browser adapter using a short Web Audio chime without remote assets. Trusted pointer/keyboard interaction unlocks the audio context. The notification plugin uses the same deduplicated event updates as pop-ups, coalesces bursts, and disposes audio with the authenticated stream lifecycle. The account pop-up preference also gates sound; audio errors never stop pop-ups or inbox updates. The existing preference contract is reused without a schema migration.

## User activity

Activity log is an Admin-only Settings tab for login outcomes and successful create/update/delete changes. The HTTP wrapper opens a request-local scope only for allowlisted login/mutation routes. Injected persistence adapters report exact before/after values under their mutation locks; a pure projector removes runtime/revision noise and redacts credentials, queries and private payloads. An AsyncLocalStorage adapter isolates concurrent collectors. The response hook persists changes with the verified historical actor; failed mutations and no-op writes do not create events. The scheduler has no user capture scope.

The PostgreSQL adapter stores typed change arrays and performs filtered, server-paged reads. Previously stored noisy categories remain in storage but are excluded from this read model. Audit insertion is independent of business commits, so a process/storage failure can leave a missing activity record without undoing the change. There is no browser event-report endpoint. Read [the activity guide](../guides/activity-log.md) for the precise scope and privacy rules.

## Geographic sensor maps

`@nuxtjs/leaflet` provides a lazily loaded geographic renderer with browser-side OpenStreetMap tile requests. Shared sensor-map schemas validate coordinates, viewport and optional tile URLs. `useSensorMapReadings` owns common binding/reduction/formatting for geographic and image renderers; editor placement owns draft mutations. Map navigation remains transient until the editor saves the current view. Tile requests are not proxied through the application API; offline installations need a browser-accessible tile server and map data. Dashboard JSON and revision snapshots persist map options without an SQL schema change.


## Progressive query presentation

`QueryPresentationService` composes the unchanged data-source stream with the pure shared `QueryOverviewBuilder` and the injected `QueryResultStore` port. `DiskQueryResultStore` owns private expiring files, exact protobuf blocks, bounded indexes/quotas and cleanup. Bootstrap owns composition and shutdown. The HTTP adapter negotiates progressive replacement frames or raw streaming; authenticated snapshot routes provide lazy data pages, CSV and zoom. Browser Workers decode bounded overview updates while the query runs, and original-value statistics travel separately from sampled drawing rows. Temporary snapshot ownership applies only to cached execution artifacts, not dashboard/source grants. See [query behavior](../reference/query-behavior.md#progressive-display-and-lazy-inspection).

`QueryPresentationService` coordinates owner-scoped rolling snapshots for relative windows. Conservative pure query eligibility lives in the query domain, and `QueryResultStore.retain` shares immutable interior blocks through the private disk adapter. Boundary reads receive a full-range interval context through the query gateway; the authored Flux/InfluxQL is preserved. The client retains complete results during refresh and requests incremental updates only for timer ticks. See [rolling query behavior](../reference/query-behavior.md#rolling-relative-windows).

Rolling window compatibility and boundary planning live in the pure `rolling-window` domain module. The presentation service coordinates validated source batches and exact snapshot storage; the stored-result HTTP adapter owns download headers, response streams and disconnect handlers. Table panels and inspector views share cancellable lazy paging and retain original query identities when results fail, recover or reorder. Every display stream uses the shared admission queue, including executions that bypass result retention.

## Browser request ownership

The shared API port is defined in `app/shared/application/api-request.ts`. `ApplicationApi` implements session renewal and HTTP adaptation; `RequestScope` owns requests without an explicit caller signal, aborts them on Vue scope disposal and rejects late results even if the transport ignores cancellation. Requests that already supply a signal retain their explicit owner, including Nuxt AsyncData caches and query runners. Shared authentication configuration has one composable for sign-in and Profile. LatestRequest separately handles superseded editor/preview work; it does not replace component ownership or global session renewal.

`ApiKeyService` validates external credentials through an injected digest verifier and setup repository. Bootstrap supplies the server-only environment key; authorization keeps external and session principals separate. Resource APIs retain their existing services and administrative policies. Personal auth routes remain unavailable to external principals; activity stores an external actor snapshot and query snapshots use a private key-derived namespace.

Application JSON output is formatted once by the Nitro response hook and error handler in `server/http`; the browser fetch adapter unwraps `data` before feature/application code sees it. Streaming and file transports remain native. HTTP codes are preserved, while formerly empty resource commands use HTTP 200 and `data: null`.
