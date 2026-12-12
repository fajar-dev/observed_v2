# API design and client conventions

Use the [endpoint catalog](api.md) and generated `/swagger` specification for exact operations. This article explains the patterns that keep new endpoints consistent. Runtime schemas and handlers remain authoritative; examples here use synthetic values.

## Base paths and authentication

Application resource routes use `/api`. Readiness is `GET /health`, outside that prefix. Public docs and Swagger do not create an anonymous monitoring API. Nuxt Icon assets have their separate bundled-asset route.

Browser calls use the shared ApplicationApi boundary. Access authentication supports the established cookie/Bearer handling; do not invent a permanent API key, a second refresh mechanism or a display-session credential. The HTTP adapter sets session cookies and interprets authentication challenges. Authorization remains server-side even if the UI hides an action.

Ten-minute access tokens, rotating refresh credentials, revocation and explicit OAuth linking are part of the existing authentication contract. A browser retry must distinguish an expired access session from an invalid MFA proof. Avoid retrying every 401 or every failed stream indiscriminately.

## Four resource shapes

| Shape | Purpose | Example |
| --- | --- | --- |
| Collection summary | Search/sort/filter/count a bounded server page | Dashboard library |
| Minimal options | Complete set of allowed selector choices, without table pagination | Data-source/folder/hook selectors |
| Detail | Load the selected resource and its editable definition | Open a dashboard |
| Command/stream | Perform a validated operation or receive an ongoing result | Query, preview, restore, SSE |

Do not return full panel definitions from a library endpoint or use a paged table response as a selector catalog. Options are unpaginated because they are minimal choices, not because every field of every resource should be downloaded.

## Collection envelope

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 0
  }
}
```

There is no additional universal `data` wrapper. Detail/create/update returns the resource DTO defined by that operation. Empty collection pages are successful responses, not missing-resource errors.

Collection defaults and validation live in [collection.ts](../../shared/domain/collection.ts). Current table collections default to ten rows and permit limits up to 100. Search/sort/filter/count runs over the full allowed PostgreSQL collection, not only rows the browser already has.

Typical request:

```text
GET /api/dashboards?q=strain&page=2&limit=10&sort=name&order=asc
```

- `q` is a trimmed literal substring, at most 200 characters. SQL wildcard characters are escaped, not treated as a query language.
- `page` is one-based; `limit` is bounded. Invalid numeric values, repeated/unknown fields and unsupported filters follow the strict endpoint contract.
- Sorting is deterministic, including a tie-breaker so page boundaries do not drift arbitrarily.
- Only filters supported by the specific catalog are accepted. Do not assume every shared optional filter applies to every collection.
- A changing collection can move records between requests; these pages are not a long-lived snapshot transaction across browser navigation.

`useServerCollection` owns client search debounce, page criteria and refresh coordination. Do not add independent client-side filtering as a substitute for server search.

## Stored query pages are different

`GET /api/queries/results/:id?page=1&limit=100` reads an already completed execution artifact. Its envelope contains query columns/rows, duration, truncation metadata, optional time range and `pagination.page/limit/total`; it is not the resource `Page<T>` model with `items/totalPages`.

The shared `QueryResultPage` and `queryResultRequestSchema` define this path. Page sizes are bounded at 100. Paired ordered `from/to` parameters request viewport geometry; `format=csv` requests original-value export. Snapshot ownership and expiry are checked on every request. These reads do not query InfluxDB again.

An expired, evicted, restarted or other-account snapshot returns 410. This does not mean the dashboard or source was deleted. The application should request a new execution rather than inventing a replacement dataset.

## Public DTOs and write models

Keep read projections independent from persistence records. Saved ciphertext, refresh hashes, MFA material and delivery credentials must not appear in public lists/detail merely because a repository row contains them. Use explicit projection/mapping and test secret exclusion.

A read model may embed a relation. Avoid adding redundant top-level `userId` when the same response already includes `user.id`, unless that endpoint has a deliberate distinct need. A write input can still require a foreign key rather than a full nested resource. Apply the rule to the model's purpose, not as a blanket removal of IDs.

Preserve optional/default/nullable semantics. An omitted credential edit can preserve a saved secret, while an explicit clear operation can differ; follow the feature schema/service rather than assuming every empty string means the same thing. Discriminated Email/Telegram hook variants have different required fields.

## Validation and errors

Validated JSON bodies require `application/json` and have a 2 MiB body limit. Shared validation adapters sanitize malformed JSON, bad IDs and schema issues. Display queries and stored-result requests require both time bounds when either is supplied, with `from < to`.

| Status | Interpretation |
| --- | --- |
| 400 | Malformed JSON |
| 401 | Authentication or proof failure; inspect renewal classification |
| 403 | Current role cannot perform the action |
| 404 | Requested resource/provider does not exist |
| 409 | Revision, lock, duplicate or reference conflict |
| 410 | Temporary execution result unavailable/expired for this owner |
| 413 / 415 | Body too large / unsupported request media type |
| 422 | Invalid validated input, bounds, ID or explicit capacity constraint |
| 429 | Authentication throttling |
| 502 / 504 | Upstream response failure / query deadline |
| 503 | Configuration/readiness, storage or execution capacity unavailable |

The specific handler may use only a subset. H3 error bodies carry sanitized `statusCode`, `statusMessage` and details where provided. Do not bind client behavior to stack traces or raw provider error strings. Show useful operation-specific feedback instead of silently substituting zero, an empty table or a success toast.

## Streaming contracts

`POST /api/queries` negotiates JSON, raw Protobuf or the application overview MIME type. These are distinct result strategies; consult [query protocol](query-protocol.md) before changing any of them. JSON/internal queries retain their configurable bounds. Overview draws carry original statistics and temporary snapshot references.

For any stream:

1. Treat pre-header failure as an HTTP error.
2. After headers begin, inspect the protocol's terminal completion/error state.
3. Validate counts/format and reject interrupted or malformed prefixes.
4. Cancel reading and upstream work when the caller disconnects or inputs change.
5. Respect backpressure and bounded queues; do not buffer the whole response simply to log/inspect it.

Notification SSE is a different protocol with a global string cursor and event deduplication. Do not reuse query row offsets as notification cursors or add read acknowledgements.

## Cache and side-effect boundaries

Resource/catalog responses and query streams use the established no-store policies. Browser state and process-local result caches are internal execution aids, not permission to expose private data through a public CDN cache.

A source-query call has no dashboard write side effect. Inspector/CSV reads do not create revisions. Alert preview does not send notifications. Activity capture records only login outcomes and committed user changes with sanitized field differences; logging must not serialize request bodies or secret-bearing queries.

## Making a coordinated API change

1. Change the runtime shared input/response model and service behavior.
2. Change the projection/repository or gateway adapter as needed.
3. Add/update the thin route and role policy.
4. Update client types, request construction, lifecycle and UI feedback.
5. Update `tooling/openapi/operations.ts`, `schemas.ts` and parameter definitions where affected.
6. Run `bun run openapi:generate`, inspect `swagger.yml`, and run `bun run docs:check`.
7. Test invalid input, direct role requests, minimal response fields, secret exclusion, concurrency and compatibility.

The generated YAML, handwritten endpoint catalog and runtime handlers must agree. Do not manually patch a generated schema to make a check pass while leaving the runtime input different.

## Deleted dashboards and alert rules

`GET /api/dashboards` and `GET /api/alert-rules` accept `lifecycle=active|deleted`, defaulting to `active`, alongside their existing paging/search filters. Summary items include nullable ISO `deletedAt`. Other collections reject `lifecycle=deleted`.

For either resource, `DELETE /api/{resource}/{id}` moves an active item to Deleted. `POST /api/{resource}/{id}/restore` restores only a deleted item. `DELETE /api/{resource}/{id}/permanent` permanently removes only a deleted item. Successful commands return 204. Wrong lifecycle returns 409 and missing IDs return 404. Admins and Editors may mutate; Viewers may list but cannot mutate. The normal detail, update, dashboard-version and alert-evaluation paths treat deleted items as unavailable (404).

Deleted resources retain their existing dependency references. Restored dashboards advance revision; restored alert rules are paused with cleared evaluation runtime. Permanent deletion retains historical activity and notification records. These commands never delete InfluxDB measurements.
