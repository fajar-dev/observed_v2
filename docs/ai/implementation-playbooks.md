# Implementation playbooks for agents

These are change recipes to use when a user requests the corresponding work. They do not authorize new features, external messages, deployment or database resets. Start with [engineering rules](engineering-rules.md) and the relevant existing implementation.

## A small behavior or copy change

1. Reproduce the visible behavior and identify its owning component/service.
2. Check whether the text/state is generated from shared configuration, a schema, API data or localization. Avoid changing a duplicate string while leaving the real source untouched.
3. Make the narrow change, update both locale catalogs if needed, and regenerate the lookup.
4. Verify affected states and relevant desktop/mobile layouts. Use existing tests when sufficient; do not create implementation-mirroring tests for a reversible label edit.
5. Update the user guide if the workflow or visible terminology changed.

## Add or change a resource endpoint

1. Define the current problem, who can use the endpoint, its request, minimal response, failure behavior and concurrency requirements.
2. Add/change the shared Zod contract. Decide whether this is a paged collection, a complete minimal option list, detail, command, or stream. Do not reuse a large detail DTO for every case.
3. Implement the business operation in an application service. Add the narrow repository/gateway port only if needed.
4. Implement typed persistence/HTTP behavior in the appropriate adapter and wire new dependencies in `server/bootstrap`.
5. Keep the route thin: existing body/UUID/query validation, principal context, service call and response mapping.
6. Update `server/http/access-policy.ts` and relevant shared UI role helpers. Test direct requests for permitted and forbidden roles, not merely button visibility.
7. Update `tooling/openapi/operations.ts`, `schemas.ts` and parameter generation where affected; run `bun run openapi:generate`.
8. Update the API catalog, contracts, examples and clients. Verify that unknown/repeated/unbounded query parameters are rejected where the contract requires strictness.
9. Exercise success, invalid input, missing records, conflicts, secret exclusion and stale/concurrent changes.

See [API conventions](../reference/api-conventions.md) for concrete payload shapes.

## Change a dashboard or its settings

Trace the shared dashboard schema, editor draft, persisted definition, request DTO, service revision check and repository snapshot together.

- Keep stable panel/row IDs, desktop coordinates, row membership and native JSON round trips.
- Distinguish saved defaults from current view state. Default refresh persists in Settings; the toolbar refresh selection is view-only.
- Do not save incidental mobile compaction over the desktop layout.
- Preserve revision conflicts. A stale editor must not silently overwrite a newer save.
- Check create, edit, cancel/discard, reload, duplicate, import/export, revision history and restore when affected.
- Test both normal and kiosk display, including the themed transparent content footer.

If you add a persisted property, define its default/absence semantics for older definitions. Do not migrate every row merely to materialize a harmless schema default unless the behavior requires it.

## Change or add a visualization

A complete visualization change touches more than a switch statement:

| Surface | Check |
| --- | --- |
| Schema/catalog | Identifier, defaults, units and validated options |
| Capability model | Applicable controls and hidden irrelevant controls |
| Editor | Type selection, style choices, field overrides, validation and preview |
| Renderer | Empty/null/non-finite data, actual timestamp spacing and signed values |
| Geometry | Bounded drawing, extremes, raw statistics and viewport behavior |
| Persistence | Save/reload, revisions and native JSON import/export |
| Conversion | Supported external JSON appearance conversion and explicit warnings |
| Presentation | Theme/palette, axis labels, legends, tooltips and layout bounds |
| Export | Frozen PNG/SVG behavior and original-data CSV where applicable |
| Tests/docs | Focused math tests and composed desktop/mobile browser behavior |

Keep SHMS units meaningful. Unit labels do not convert measurements automatically. Do not silently rescale accelerometer, distance, strain or temperature values. If a requested conversion is introduced, define it explicitly and apply it consistently to values, axes, thresholds, tooltips and exports.

For image plans, preserve relative image coordinates. For geographic maps, validate latitude/longitude and use the established Leaflet/tile configuration and attribution. Never reinterpret image percentages as geographic coordinates.

## Change query execution, caching or rendering

1. Identify the exact path: JSON/internal, raw Protobuf compatibility, or application overview stream.
2. Record the authored query, selected bounds, resolved variables, interval macro and original query index using synthetic values.
3. Separate upstream first-byte delay, transfer/parse time, server snapshot work, Worker preparation and chart drawing.
4. Preserve query text and authored aggregation. Do not fix a slow query by changing its function or interval invisibly.
5. Keep server/client queues, retention, file lifetime, backpressure and disconnect cleanup bounded.
6. Compare actual returned values/statistics and drawing coordinates. An unchanged count/min/max does not prove the waveform is unchanged.
7. For rolling changes, compare automatic and full evaluation at identical bounds over short and long ranges, including both partial aggregate edges, overlap corrections and expiry/rebase.
8. Test provider failure, malformed/late terminal records, cancellation at each stage and an expired/other-account result ID.
9. Verify inspector/zoom/CSV read the stored completed result and do not accidentally query InfluxDB again.
10. Verify timer ticks cannot cancel a busy initial query, manual refresh retains the expected view, and partial failures preserve original Query A/B/C identity.

Use [protocol details](../reference/query-protocol.md) and [capacity guidance](../operations/performance-and-capacity.md). A lower byte count is not proof of faster source execution or correct drawing.

## Change alert evaluation or external delivery

Keep condition evaluation, transition state, persistence and external delivery separate.

- Threshold and no-data evaluators return explicit states. `error` is not recovery; missing data must not be replaced by zero.
- Preserve pending duration, pause, mute and the scheduler's always-on process lifecycle.
- Persist evaluation and in-app transition events atomically under the existing repository locking model.
- External delivery is not inside that SQL transaction. Preserve per-hook/per-destination receipt state and retry successful/failed destinations appropriately.
- Receivers belong to Alert Hooks. Rules select in-app only, Email, Telegram or both through configured hooks.
- Preview/evaluate-without-notification must never send real messages as a side effect of opening a form.
- Test one firing per episode, recovery, repeated evaluations, failure/retry and no-data timing using controlled clocks/sources.

Use fake gateways or local SMTP capture. A real client recipient or bot chat is not a test fixture.

## Change authentication, MFA or provider linking

Read the service, repository transaction, cookie adapter, browser renewal client and direct request tests first. Keep one-time setup closed after completion; never reopen it by removing a marker or counting users differently.

Preserve ten-minute access tokens and refresh rotation/replay protection. There is no absolute session-age deadline or separate display identity. Remember me controls browser persistence of sign-in, not storage of the user's plaintext password. Use the shared renewal flow rather than introducing a second refresh timer in a page.

Local MFA is optional per account and gates password sign-in before session issuance. OAuth uses the provider's security; do not force it through a local password-MFA proof. Preserve enrollment encryption, one-time recovery proofs, account ownership, revision guards and explicit linking intent.

Test revoked sessions, password/role/account changes, failed sign-out, stale proofs, recovery-code reuse and cross-account linking. Never publish provisioning keys, QR material, cookies or recovery codes in screenshots/logs.

## Change activity capture

Activity history is intentionally narrow: login outcomes and successful create/update/delete changes. Read the [activity guide](../guides/activity-log.md) before adding a route or event. Do not reintroduce query, view, export, preview, test or scheduler logging as incidental instrumentation.

The route policy selects which HTTP workflows can open a capture scope. `ActivityCapture` isolates the request with AsyncLocalStorage and implements the injected mutation-sink port. Persistence adapters supply the actual locked/returned before and after values; do not re-read a resource later to guess what this user changed. The pure change projector omits runtime/revision noise, keeps stable nested panel IDs, bounds permitted text and redacts private values. Never emit plaintext credentials, raw queries or a complete request/response object.

The response hook records verified actor snapshots after a successful mutation. Failed mutation scopes and no-op diffs must not produce records. Login completion/failure is separate from a password step awaiting MFA. Preserve scope isolation, background exclusion, correct newly created/deleted resource IDs, historical filtering and the known commit-to-audit crash gap. There is no client report endpoint.

Verify actual SQL adapter mutations, concurrent request isolation, nested field edits, redaction, no-op writes, old-row migration and UI detail rendering. Update the activity DTO, Drizzle schema/migration, OpenAPI, both locale catalogs, screenshots and guide when their behavior changes.

## Persisted schema change

1. Confirm whether the behavior needs SQL changes or only a JSON/schema default.
2. Inspect typed tables, current migration files/journal, deployed assumptions and related constraints.
3. Generate a migration with Drizzle Kit; review generated DDL and data implications.
4. Explain handling of existing records, foreign keys, ciphertext, timestamps and notification cursors.
5. Verify fresh initialization, restart, representative upgrade, concurrent initialization and rollback-on-failure where relevant.
6. Document upgrade and recovery steps. A backup without its matching encryption key is insufficient.

Do not collapse deployed migrations or add automatic legacy-schema adoption as incidental cleanup. Follow [database architecture](../architecture/database.md) and [release operations](../operations/releases-and-upgrades.md).

## Finish or hand off

Run the [verification workflow](verification-and-debugging.md), update affected docs and inspect the complete diff. If publishing is authorized, use logical commits and a review description based on the final behavior, verify the correct account/repository, wait for required checks and confirm the resulting remote state. If not authorized, leave reviewable local work and state that it has not been pushed.
