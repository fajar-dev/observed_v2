# Engineering rules for maintainable changes

Use these rules with [AGENTS.md](../../AGENTS.md), the current feature contracts, and the active user's instructions. They describe repository conventions, not a requirement to rewrite unrelated working features.

## Ownership before implementation

Place each decision at the narrowest owner that can enforce it consistently:

| Decision | Owner | Avoid |
| --- | --- | --- |
| Is an action allowed? | Server access policy and principal-aware service/repository boundaries | Relying on hidden controls |
| Is an input structurally valid? | Shared Zod contract and HTTP validation adapter | Separate incompatible form/server validators |
| What does an alert condition mean? | Pure evaluator/application service | Threshold evaluation in a Vue template or SMTP adapter |
| What data may a list expose? | Catalog projection/repository | Returning a write model then removing secrets in components |
| How is data persisted? | Typed Drizzle adapter | SQL or database clients in views/services |
| How is a remote body read? | HTTP/provider adapter | Native fetch calls in domain/application logic |
| How are dependencies selected? | `server/bootstrap` | Constructing concrete adapters inside business methods |
| How does UI work stop on disposal? | Owning composable/browser adapter | Orphan timers, Workers, event listeners or requests |

Use constructor-injected classes for stateful workflows and adapters. Use pure functions for calculations, policies, geometry and transformations. Do not introduce a class hierarchy for simple values or a new generic repository when an existing narrow port already fits.

## Import boundaries

- `shared/domain` and shared pure helpers must not import the application UI, backend services, ORM, HTTP framework or IO adapters.
- Server domain/ports must remain independent of application services and concrete implementations.
- Application services depend on ports, contracts and pure helpers. They do not import `server/http`, `bootstrap`, `platform`, feature infrastructure or native file/network adapters.
- Frontend business helpers do not import Vue views/components/composables. Vue state belongs in the UI/composable layer.
- API controllers delegate to application services; stream headers, socket close handling and framing belong in HTTP adapters.
- Adapter implementations may depend inward on the interfaces they implement. Composition may import both sides to connect them.
- Type-only and dynamic imports still represent dependencies. Do not use inline `import('...').Type` to bypass a boundary.

The architecture audit checks static imports, type imports, worker URLs, selected adapter packages, direct HTTP calls and runtime reachability. It does not understand every possible runtime dependency or replace review. Standard cryptographic primitives used by existing auth workflows are not a reason to move secrets into shared/browser code.

## Type and contract discipline

Prefer explicit public request/response types, literal unions and validated enums. Avoid `any`, suppression comments, broad casts and optional properties used merely to conceal an incomplete model. An API DTO is not a database row. Preserve existing public/persisted identifiers unless the task explicitly includes their migration.

The central HTTP formatter wraps every application JSON response in `{success, code, message, data|error}`; feature code receives unwrapped domain payloads through the browser fetch adapter. Never wrap individual handlers or persisted documents. Use the shared `Page<T>` payload for resource collections and `QueryResultPage` for stored query rows; they serve different purposes. A dashboard list returns summary records, not complete panel definitions. Fetch detail when a dashboard opens. Minimal `/options` endpoints return complete allowed choices without table pagination, excluding credentials and unrelated details.

When an object already embeds a relation, do not add a redundant top-level identifier merely for convenience. Follow the specific endpoint's current DTO; do not remove a foreign key from a distinct write model because a read model embeds an object.

Validate paired/ordered time bounds, UUIDs, limits, filters and discriminated variants. Keep JavaScript-safe types for wire data: notification cursor bigints are strings; unsafe integer query values remain strings rather than rounded numbers. Never convert missing/null measurements into zero as a formatting shortcut.

## Persistence and concurrency

1. Edit typed tables in `server/platform/database/schema` or its schema entry point.
2. Generate SQL with Drizzle Kit and review the SQL/journal together.
3. Treat existing migration history as immutable deployed history. Startup validates its ordered hash/timestamp journal; it does not repair unknown schemas by guessing.
4. Use transactions, locks and constraints at the adapter when a workflow needs atomicity. Preserve optimistic dashboard revision checks.
5. Prove fresh initialization, restart and affected upgrade behavior in an isolated database. A `_test` suffix is a safety guard, not proof the selected server is disposable.
6. Do not reset the active database, regenerate a baseline over deployed records, delete the journal, or discard accounts/configuration without explicit task authorization.

SQL escape hatches for migrations, transactions or advisory locks are not permission to assemble interpolated user SQL. Feature repositories use Drizzle builders and parameterized expressions.

## Exact data and responsive presentation

Maintain three separate concepts:

- **Authored query:** its functions, filters, explicit aggregation and limit retain their meaning.
- **Exact result:** the values returned by that query, including its own aggregation.
- **Drawing geometry:** selected original points used to render a bounded visual overview.

An exact result from `mean` every 500 ms is exact with respect to that authored query; it is not the original 100 Hz acquisition waveform. Do not relabel a sampled drawing as a new averaged dataset. Do not increase server windows behind the user's back to hide memory or query errors.

The application overview path streams progressive snapshots and retains originals on the server. It is different from the raw Protobuf compatibility path, which retains encoded blocks in the browser. Keep compatibility handling explicit; do not create a third parallel interpretation.

Rolling cache reuse must produce equivalent points to manual evaluation at the same time bounds. A block summary is safe only inside a current drawing bucket; crossing blocks and moving boundaries need original points. Re-evaluate partial aggregate edges and preserve the full-range interval macro context during narrow source reads. Unsupported/stateful queries use a full evaluation rather than an incorrect incremental approximation.

Bypassing result retention must not bypass the server admission queue. A timer tick skips busy work; a deliberate reload can cancel/restart as designed. Preserve completed results on refresh failure and show that the previous result remains visible.

## UI, localization and accessibility

Use existing Nuxt UI primitives, shared application components and [semantic tokens](../reference/branding-and-ui.md). Inspect `app/app.config.ts` before adding overrides. New numeric/arbitrary spacing utilities or page-specific CSS are not substitutes for a missing shared token.

- Keep `sm` toolbars/filters and the established regular form sizing.
- Use labels, associated descriptions and visible validation; placeholders are not labels.
- Use soft supporting actions, ghost icon utilities, and the existing destructive color/confirmation patterns.
- Keep dialogs/slideover titles, section padding, action placement and table layout consistent.
- Avoid decorative table icons. Retain icons when they identify a necessary action/status.
- Preserve keyboard focus, meaningful accessible names and mobile overflow behavior.
- Keep chart-specific controls conditional on actual capabilities. Do not expose options a renderer ignores.
- Use the shared code editor with the proper language for JSON, Flux and InfluxQL; use existing file/date/time components rather than native browser controls where the product already replaced them.

Write new source-owned copy in English and update the matching English/Indonesian catalogs. Regenerate the application-message lookup. Never translate user-authored dashboard names, queries, sensor tags or public identifiers.

## Async ownership and disposal

Every asynchronous path should answer:

1. Who owns this request/stream/Worker/timer/listener?
2. What cancels it when inputs change, the component unmounts, or sign-out begins?
3. Can an older success/error overwrite newer state?
4. What happens if cancellation occurs before admission, during IO, or after completion?
5. Is completion positively validated, or is a truncated prefix being accepted?

Use existing request coordinators and Worker pools. Do not add uncontrolled `Promise.all` over large collections, duplicate session-renewal loops, or unbounded event queues. Retain original query indices through partial failures; array position is not query identity.

Browser audio needs user activation and may be unavailable. Notification sound failure must not break the inbox. SSE cursors must resume safely and stop on sign-out. DOM capture freezes the visible state instead of issuing new queries.

## Errors and observability

Use transport-neutral `ApplicationError` in server workflows, then map through the shared HTTP adapter. Treat HTTP failure before stream headers differently from a terminal error frame after streaming begins. A 200 header alone does not prove a stream completed successfully.

Fallback must target a documented condition. Expired snapshots and unsupported incremental rows can bootstrap again; a provider conflict must not silently trigger a different query and hide the original failure. Authentication retry must use the existing renewal classification, not retry every 401 indiscriminately.

Logs must omit bodies, query text, credentials, cookies, authorization headers, SQL parameters and raw secret-bearing errors. Share synthetic reproductions and sanitized IDs/statuses, not customer payloads.

## Cleanup and review

Remove abandoned imports, branches of code, generated build artifacts and superseded helpers when their responsibility is replaced. Do not keep two independently maintained implementations of paging, validation, geometry or access policy for the same behavior. Keep purposeful compatibility paths until the task explicitly retires them.

Before declaring success, review the final diff rather than only the code you remember editing. Check authorization, secret boundaries, source/data fidelity, migrations, localization, responsive behavior, cancellation and documentation. Report actual checks and remaining verification limits.
