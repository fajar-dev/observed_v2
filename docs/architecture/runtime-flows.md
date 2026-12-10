# Runtime flows and lifecycle ownership

This article connects the repository's components into observable workflows. Read it with the [architecture overview](overview.md), [API conventions](../reference/api-conventions.md) and [query protocol](../reference/query-protocol.md). Function/file names are search anchors; inspect the current source before changing a workflow.

## Process startup and shutdown

Nitro plugins install request/activity/logging hooks and start the alert scheduler. `getApplication()` lazily composes configuration, repositories, gateways and services through `server/bootstrap/application.ts`. Configuration validates the PostgreSQL URL, the 32-byte base64 application key, time zone and bounded JSON/internal-query settings.

The PostgreSQL adapter initializes readiness when first used. Schema initialization holds an advisory transaction lock, verifies the ordered Drizzle migration journal, and applies supported pending SQL transactionally. Unknown history is a readiness failure, not an invitation to delete the journal. A health request can trigger this initialization; it is not a read-only schema inspection command.

The scheduler owns one timer per process and coalesces its own active run. It checks due alerts every ten seconds; database rule locks coordinate evaluation. It runs without an open browser. On graceful shutdown the plugin stops scheduling, waits for active scheduler work, closes query-result storage and the database, then drains the logger. An abrupt kill cannot guarantee cleanup of private temporary snapshot directories.

## HTTP request boundaries

```mermaid
flowchart LR
  Client[Browser or API client] --> Middleware[Headers and authorization]
  Middleware --> Validation[Controller validation]
  Validation --> Service[Application service]
  Service --> Port[Domain port]
  Port --> Adapter[Database or remote adapter]
  Adapter --> Service
  Service --> Response[HTTP response adapter]
  Response --> Client
```

Request middleware handles the established origin/forwarded-header policy, preflights and principal/role checks. Controllers use shared JSON, UUID and query validation. The application service enforces business behavior; a repository/gateway implements IO. `ApplicationError` carries transport-neutral failure metadata; the HTTP wrapper provides sanitized API errors.

Do not treat public documentation, icon assets or `/health` as an anonymous monitoring API. Protected resources still require a valid account/session. Hiding a UI action does not enforce the server access matrix.

## Browser bootstrap, sign-in and renewal

1. Application route initialization obtains the configured time zone and browser session state. Public docs/Swagger use their own layout and avoid private session/data initialization.
2. Initial setup creates the first administrator atomically and persists completion. Ordinary sign-in verifies the password and account status with throttling.
3. If local MFA is enabled, a password proof begins a bounded challenge rather than issuing a password session immediately. MFA verification consumes the required proof and checks the current account/security revision before session issuance.
4. Session creation returns an access token and sets HttpOnly cookies through the HTTP authentication adapter. Access tokens expire after ten minutes and reference the server session/account.
5. The shared browser client coordinates renewal. Refresh rotation replaces the stored token hash; a reused old token follows replay handling. Account disablement, password/role changes and explicit revocation remain effective.
6. Remember me affects cookie persistence across browser restarts. Passwords are not saved in browser storage by the application. Persistent refresh-cookie expiry is renewed on rotation; this is separate from server validity, which has no absolute session-age deadline.
7. Google/Microsoft callbacks verify provider identity and explicit linking/signup intent. Provider sign-in follows provider security instead of entering the local password-MFA flow.

The client recognizes which authentication failures require renewal. An invalid MFA proof is not a signal to renew an unrelated session. There must be one coordinated renewal mechanism, not one retry loop per panel.

## Sign-out and account changes

The UI signals sign-out before awaiting server revocation. Notification history/streams, pending panel queries, variable reads and queued work stop so they do not race the revoked session with avoidable 401/refresh requests. Successful sign-out clears the browser session state. A failed sign-out retains the account and allows retry rather than pretending it succeeded.

A long-lived monitor uses the same account/session model as an interactive user. It does not bypass account revocation, provider policy, browser storage policy, network failures or server availability. There is no dedicated permanent display credential.

## Dashboard library and detail

The library requests a server-paged summary projection. Search, folder filtering, sorting and counts apply to the complete allowed collection in PostgreSQL. Source/folder selector options use separate minimal complete endpoints.

Opening a dashboard loads detail once and hydrates its definition, saved default range/refresh, variables, revision and layouts. URL/view state can override the current range/variable selection without changing the saved definition. Overview blends account-scoped recent browser visits with latest dashboard summaries; it does not need every dashboard's panel definition.

The editor owns a draft and dirty state. Apply/Save validates shared definitions and submits the expected revision. The repository persists the new definition and revision snapshot under its concurrency rules. A conflicting revision is shown to the user; the client must not automatically overwrite another editor. Discard restores the saved state. Layout adaptations for a narrow screen remain presentation changes unless the user explicitly edits the persisted layout.

## Panel query lifecycle

```mermaid
flowchart TD
  Inputs[Source query range and resolved variables] --> Runner[Latest request coordinator]
  Runner --> Queue[Bounded browser scheduler]
  Queue --> API[Authenticated query API]
  API --> Presentation[Presentation service]
  Presentation --> SourceQueue[Shared server admission queue]
  SourceQueue --> Influx[Incremental upstream parsing]
  Influx --> Exact[Private exact-result blocks]
  Influx --> Overview[Progressive overview and original reductions]
  Overview --> Decode[Bounded decoding Worker]
  Decode --> Geometry[Chart preparation Worker pool]
  Geometry --> Canvas[Canvas renderer]
  Exact --> Detail[Lazy inspector viewport and CSV]
```

Each panel builds one request per active query, retaining its original query index. Input changes cancel superseded work; stale successes/errors cannot replace newer state. The global browser scheduler limits active/queued requests. Server admission remains active even if result retention is bypassed.

The overview HTTP path streams replacement drawings while original rows are parsed and spooled. It does not retain the full raw dataset as browser objects. The terminal frame confirms completion/count and provides an owner-scoped snapshot ID. A failed/interrupted stream is not accepted as a complete prefix.

The chart pool prepares bounded geometry and original-value statistics; Canvas retains formatting, legends, axes and tooltips. Opening inspector Stats does not fetch all rows. Data/JSON, table panels, zoom and CSV read the completed server snapshot through dedicated requests.

## Automatic and manual refresh

A busy automatic tick is skipped. A relative-range refresh may link its previous completed snapshot for rolling reuse. Pure query eligibility and window planning choose safe cache/source portions, repair partial aggregate edges and preserve the selected range's interval macro context. Source text is not rewritten. Absolute ranges remain fixed; unsupported/stateful queries evaluate fully.

The completed chart remains visible during refresh. New success replaces it atomically; failure retains the previous result with a visible warning. An active zoom is refreshed from the newest completed snapshot and persists for both manual and automatic refresh. Reset zoom restores the full selected range.

Manual Refresh requests a full source evaluation. Periodic reconciliation also finds older corrections outside the rolling overlap. Comparing drawings requires identical bounds and unchanged source data. Rolling snapshots and raw inspector pages are execution artifacts, not saved dashboard revisions or notification read state.

## Alert evaluation and delivery

1. The scheduler asks for due enabled rules and attempts repository locks.
2. AlertService queries the source through the bounded, uncached internal query path. Truncation is rejected for evaluation.
3. A pure threshold or data-availability evaluator determines the reading/state. Pending and mute rules are applied without converting missing/error data to recovery.
4. Firing/recovery transition state and the corresponding shared in-app event are saved atomically with evaluation metadata.
5. Selected Alert Hooks provide Email receivers and Telegram chat IDs. External delivery happens outside the SQL transaction, with per-target receipt/retry state.
6. Repeated evaluations must not create duplicate firing events for the same episode. A retry of one destination must not resend to every successful recipient unnecessarily.

External delivery cannot be made transactionally atomic with PostgreSQL. Preserve the actual receipt/locking behavior rather than promising exactly-once delivery across arbitrary provider crashes. Preview does not notify. Pausing a rule is distinct from disabling the scheduler process.

## Notification presentation

A notification record receives a global bigint sequence, serialized as a string. The SSE adapter polls the shared history, emits events and rechecks authentication. The client resumes by cursor, deduplicates and can fall back to polling. History and realtime events are visible to every signed-in account.

The bell's red dot is an in-memory dismissed cursor: clicking hides the current indication; a newer event shows it again. Reload/sign-out resets that browser state. There is no acknowledgement mutation or per-user read-state table.

Per-account Alert pop-ups controls toast presentation and sound together. The inbox continues updating when it is disabled. Web Audio waits for user activation, coalesces bursts, tolerates unavailable audio and disposes pending playback on sign-out. Re-enabling does not replay old alerts as new sounds.

## Activity and operational logs

Activity capture records login outcomes and successful user-scoped create/update/delete changes only. A request-local AsyncLocalStorage collector receives sanitized before/after differences from persistence adapters; concurrent requests and background work cannot share that scope. The response hook writes actor snapshots and field differences only after successful mutations. Reads, query/preview/test/evaluation traffic, exports and sign-out are excluded. Private values become redacted markers. Audit insertion is separate from the business transaction and can be lost during an intervening crash. The Settings Activity log is Admin-only and server-paged. It is not a forensic recording of every mouse movement or a substitute for infrastructure access logs.

Optional daily file logging is a separate operational facility. It is disabled by default, bounds its queue, rotates/retains owned files, and does not serialize raw bodies, query text or credentials. See [logging operations](../operations/logging.md) for its exact coverage and permissions.

## Cross-cutting failure ownership

| Failure | Expected owner/response |
| --- | --- |
| Invalid time pair, body or ID | Shared validation/controller; explicit client error |
| Expired access token | Coordinated renewal or a clear signed-out state |
| Revoked session/forbidden role | Authentication/access policy; no resource-grant fallback |
| Revision conflict | Dashboard service/repository; preserve newer persisted state |
| Source failure before streaming | Normal sanitized HTTP error |
| Source failure after headers | Terminal error frame; discard incomplete query |
| Expired/evicted snapshot | Owner-scoped result lookup; rerun/bootstrap as appropriate |
| Cache quota or queue overload | Explicit bounded failure; do not silently drop values |
| Worker/rendering failure | Recoverable visualization error/fallback, not an endless spinner |
| External recipient failure | Independent delivery state/retry; retain in-app history |
