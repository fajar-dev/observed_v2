# HTTP API

The application API base path is `/api`. Validated request bodies require `Content-Type: application/json` (an optional charset parameter is accepted) and UUID identifiers. The complete OpenAPI 3.1 contract is available in [swagger.yml](../../swagger.yml). Open `/swagger` on your running installation for Swagger UI, or download `/swagger.yml` directly. The catalog below maps every current handler. `:id` and `:provider` are path parameters, not literal URL segments.

## Authentication and cross-origin requests

Browsers use HttpOnly cookies. Scripts may send `Authorization: Bearer <accessToken>` obtained from sign-in/setup. A completed sign-in/refresh returns `{user, accessToken, expiresIn: 600}`; MFA-enabled password sign-in instead returns `{mfaRequired: true, challengeToken, expiresIn: 300}` until verification succeeds; refresh tokens are sent only through cookies, not response JSON.

Requests are accepted from any origin, with or without Origin/Sec-Fetch-Site headers. API CORS responses reflect the requesting origin and allow credentials. OPTIONS preflights with Origin and Access-Control-Request-Method return 204 without authentication. Actual requests still require the documented authentication and permissions. Browser cookie delivery follows the existing SameSite Lax policy; cross-site clients can use an access Bearer token.

Example sign-in with a test account and a private, uncommitted payload file:

```sh
curl --request POST http://localhost:3000/api/auth/sign-in \
  --header 'Content-Type: application/json' \
  --data-binary @/absolute/private/sign-in.json
```

The file contains `{"email":"analyst@example.test","password":"YOUR_PASSWORD"}`. Responses and cookie headers contain session credentials: do not copy them into logs/issues. For non-browser refresh, retain response cookies in a private cookie jar and send them to `/auth/refresh`; an access Bearer token does not replace the refresh cookie.

To run a query, privately set shell variable `OBSERVED_ACCESS_TOKEN` to an active access token:

```sh
curl --request POST http://localhost:3000/api/queries \
  --header "Authorization: Bearer $OBSERVED_ACCESS_TOKEN" \
  --header 'Content-Type: application/json' \
  --data-binary @docs/examples/query.json
```

Replace the example source ID in a private copy before requesting. Protected endpoints require an active user session or, for administrative resource operations, a configured `x-api-key`. Nuxt Icon serves bundled public icon assets separately at `/api/_nuxt_icon/:collection.json`, including on sign-in and documentation pages; this is not a resource API. There is no anonymous dashboard API. External resource access uses the optional environment-managed key described below.

## Contracts and responses

Main schemas: [auth](../../shared/domain/auth.ts), [sources](../../shared/domain/data-source.ts), [dashboards](../../shared/domain/dashboard.ts), [panels](../../shared/domain/panel.ts), [queries](../../shared/domain/query.ts), [alerts](../../shared/domain/alert-rule.ts), [variables](../../shared/domain/variable.ts), [notifications](../../shared/domain/notification.ts). Bodies follow their schemas without an additional wrapper unless noted.

Resource collections return `{items, pagination: {page, limit, total, totalPages}}`; get/create/update returns the single record defined by the handler. These payloads are nested in the universal `{success: true, code: 200, message, data}` envelope. Failures use `{success: false, code, message, error: {message?, stack}}` instead. Notification updates use `{items, cursor, events}`. `auth/session` returns `{user, canRefresh}` for browser bootstrap, whereas `auth/me` requires authentication.

| HTTP status | Typical meaning |
| --- | --- |
| 400 | Invalid JSON body |
| 401 | Invalid or expired session/token |
| 403 | Role does not allow this action |
| 404 | Resource or provider unavailable |
| 409 | Revision conflict, occupied lock, duplicate name, or referenced resource |
| 413 | Body exceeds 2 MiB |
| 415 | A validated request body is not application/json |
| 422 | Invalid payload, UUID, variable, or time range |
| 429 | Authentication throttling |
| 502 | Remote connection/response failure |
| 503 | Configuration, database, or provider not ready |

Missing/invalid access sessions return a `WWW-Authenticate: Bearer` challenge with 401. A rejected MFA proof returns 401 without that challenge, so clients should show the proof error without refreshing or signing out.

All JSON endpoints use the [central response formatter](api-conventions.md#json-response-formatter), regardless of authentication method. Errors include sanitized frames in `error.stack` and optional validation details in `error.message`. Protected API responses use Cache-Control no-store. All resource table lists, dashboard versions, and profile sessions are searched, filtered, sorted, counted, and paginated by PostgreSQL. Notifications retain server-side bigint cursor pagination for reliable realtime history traversal. Provider names remain a fixed two-value catalog, not a resource list.

## Collection parameters

Example: `GET /api/dashboards?q=strain&page=2&limit=10&sort=name&order=asc`.

| Parameter | Contract |
| --- | --- |
| `q` | Trimmed, case-insensitive literal substring, at most 200 characters; `%`, `_`, and backslashes are escaped rather than treated as SQL search operators. |
| `page` | One-based integer, default 1, maximum 1,000,000. |
| `limit` | Integer from 1 through 100, default 10. There is no unlimited mode. |
| `sort` | `updated` (default), `name`, or `created`; sessions use their creation time for `updated`. |
| `order` | `desc` (default) or `asc`. Every sort has an ID tie-breaker; the requesting session sorts first in the sessions list. |

Dashboard lists accept `folder`; an empty value selects the default folder, and omission selects every folder. Alerts accept `state` and `enabled=true/false`; paused rules always have state `paused`. Users accept `role` and `enabled`. Hook table lists accept `type=email/telegram`. Unsupported, repeated, malformed, or out-of-range parameters return 422. Search/filter changes reset the UI to page 1. An out-of-range page returns an empty `items` array with the actual total; the UI moves back to the last available page after deletion.

`total` counts the complete filtered result, not the returned page. `totalPages` is zero for no matches. Counts and items are read in one repeatable-read database snapshot. Table clients render the returned page directly and debounce searches; they do not download every resource record or slice/filter table results locally. Select fields use separate complete option catalogs described below, rather than paged table responses.

Select catalogs are intentionally **unpaged arrays**, with no `q`, `page`, `limit`, or sorting parameters. They load all choices so no option is hidden behind a table limit. Nuxt UI may search these small metadata records in the select itself; this does not filter or paginate resource tables.

| Endpoint | Option fields |
| --- | --- |
| `GET /data-sources/options` | `id`, `name`, `queryLanguage`; the language selects the appropriate Influx query editor. No URL, username, secret flag, or connection settings. |
| `GET /alert-hooks/options` | `id`, `name`, `type`, `recipientCount`; no recipients or transport settings. |
| `GET /dashboard-folders/options` | `id`, `name`; no table timestamps or dashboard definitions. |

Dashboard list items are `DashboardSummary`: `id`, `name`, `description`, `folder`, `revision`, and `updatedAt`. They exclude panels, queries, variables, rows, and import metadata. Opening, duplicating, or exporting a dashboard fetches `GET /dashboards/:id`. Overview uses `GET /overview?recent=<comma-separated UUIDs>` for counts and up to four recently opened summaries. The optional parameter accepts up to 20 UUIDs in browser visit order. Missing slots are filled with newest-created unvisited dashboards; deleted IDs are ignored; repeated, malformed and unsupported parameters return 422. Header search requests at most ten matching summaries and never fetches dashboard details for breadcrumbs.

Alert summaries omit query text, variables, and evaluation history. Their `dataSource` contains `id` and `name`; a second `dataSourceId` is not returned. Editing or changing a rule fetches its current detail first. Dashboard-version lists contain metadata; a selected version snapshot loads from `GET /dashboards/:id/versions/:versionId`, without repeating the parent dashboard ID. Commands use relation IDs when no expanded relation is present. Secret hashes, ciphertext, delivery receipts, and refresh tokens never belong in public resource lists.

## Endpoint catalog

**Signed-in** means any authenticated role; **Create** means Admin/Editor; **View** means any signed-in role; **Edit/Delete** means Admin or Editor, regardless of the creator. Admin has full access. Reading source metadata needs no resource grant. SMTP connection settings are Admin-only. The options catalog returns all account IDs and names, without connection settings, for alert selection.

| Endpoint | Access | Payload / response / side effects | Source |
| --- | --- | --- | --- |
| `GET /api/data-sources/options` | Signed-in | All compact source choices, without pagination | [handler](../../server/api/data-sources/options.get.ts) |
| `GET /api/dashboard-folders/options` | Signed-in | All folder IDs/names, without pagination | [handler](../../server/api/dashboard-folders/options.get.ts) |
| `GET /api/activity-logs` | Admin | Paginated user activity with q/page/limit, area, outcome, actorId, from/to and chronological order | [handler](../../server/api/activity-logs/index.get.ts) |
| `GET /api/overview` | Signed-in | Counts and four recent DashboardSummary records | [handler](../../server/api/overview.get.ts) |
| `GET /api/dashboards/:id/versions/:versionId` | View dashboard | One selected version snapshot, scoped to its parent | [handler](../../server/api/dashboards/[id]/versions/[versionId].get.ts) |
| `GET /health` | Public | Database/migration readiness; 200 ok or 503 unavailable | [handler](../../server/routes/health.get.ts) |
| `POST /api/alert-rules/:id/evaluate` | Edit alert | Real evaluation; enabled/unmuted rules may notify; no body | [handler](../../server/api/alert-rules/[id]/evaluate.post.ts) |
| `DELETE /api/alert-rules/:id` | Delete alert | Move an active rule to Deleted under the evaluation lock | [handler](../../server/api/alert-rules/[id].delete.ts) |
| `POST /api/alert-rules/:id/restore` | Admin, Editor | Restore a deleted rule paused with cleared runtime | [handler](../../server/api/alert-rules/[id]/restore.post.ts) |
| `DELETE /api/alert-rules/:id/permanent` | Admin, Editor | Permanently delete an already deleted rule, retaining historical notifications | [handler](../../server/api/alert-rules/[id]/permanent.delete.ts) |
| `GET /api/alert-rules/:id` | View alert | One AlertRule | [handler](../../server/api/alert-rules/[id].get.ts) |
| `PUT /api/alert-rules/:id` | Edit alert | alertRuleSchema; update and reset active state when the condition changes | [handler](../../server/api/alert-rules/[id].put.ts) |
| `GET /api/alert-rules` | Signed-in | Paged AlertRuleSummary records | [handler](../../server/api/alert-rules/index.get.ts) |
| `POST /api/alert-rules` | Create alert | alertRuleSchema; create a rule | [handler](../../server/api/alert-rules/index.post.ts) |
| `POST /api/alert-rules/preview` | Create alert | alertPreviewSchema; evaluation with queryResult; no notification delivery | [handler](../../server/api/alert-rules/preview.post.ts) |
| `GET /api/config` | Public | Public company and display timeZone; defaults to UTC; no credentials | [handler](../../server/api/config.get.ts) |
| `GET /api/auth/config` | Public | setupRequired and enabled providers | [handler](../../server/api/auth/config.get.ts) |
| `GET /api/auth/mfa` | Signed-in, own account | {enabled, hasPassword, recoveryCodesRemaining}; no secrets | [handler](../../server/api/auth/mfa/index.get.ts) |
| `POST /api/auth/mfa/enroll` | Signed-in, own account | {password}; pending ten-minute QR/key enrollment, not activation | [handler](../../server/api/auth/mfa/enroll.post.ts) |
| `POST /api/auth/mfa/confirm` | Signed-in, own account | {code}; activate pending authenticator, return ten recovery codes once, revoke other sessions | [handler](../../server/api/auth/mfa/confirm.post.ts) |
| `POST /api/auth/mfa/disable` | Signed-in, own account | {password, code}; remove MFA and revoke other sessions/challenges | [handler](../../server/api/auth/mfa/disable.post.ts) |
| `POST /api/auth/mfa/recovery-codes` | Signed-in, own account | {password, code}; replace all recovery codes, return new codes once | [handler](../../server/api/auth/mfa/recovery-codes.post.ts) |
| `POST /api/auth/mfa/verify` | Public, valid password challenge and MFA proof | {challengeToken, code}; consume proof/challenge and issue full session cookies | [handler](../../server/api/auth/mfa/verify.post.ts) |
| `GET /api/auth/me` | Signed-in | Current AuthUser including role and pop-up preference | [handler](../../server/api/auth/me.get.ts) |
| `PUT /api/auth/notification-preferences` | Signed-in, own account | {realtimeAlertToasts: boolean}; persist preference and return AuthUser without revoking sessions | [handler](../../server/api/auth/notification-preferences.put.ts) |
| `GET /api/auth-providers` | Admin | Server-paged summaries of the four fixed providers, including generated callback URLs | [handler](../../server/api/auth-providers/index.get.ts) |
| `GET /api/auth-providers/:id` | Admin | Redacted provider configuration | [handler](../../server/api/auth-providers/[id].get.ts) |
| `PUT /api/auth-providers/:id` | Admin | Update a fixed provider; secrets remain encrypted | [handler](../../server/api/auth-providers/[id].put.ts) |
| `POST /api/auth/sso/:provider/callback` | Browser-bound initiated SAML flow | Encoded SAML POST response; only saml accepts POST | [handler](../../server/api/auth/sso/[provider]/callback.post.ts) |
| `GET /api/auth/sso/:provider/metadata` | Enabled SAML provider | Public service provider XML metadata | [handler](../../server/api/auth/sso/[provider]/metadata.get.ts) |
| `GET /api/auth/sso/:provider/callback` | Enabled provider; linking requires a session | OIDC authorization-code callback | [handler](../../server/api/auth/sso/[provider]/callback.get.ts) |
| `GET /api/auth/sso/:provider` | Enabled provider; linking requires a session | Redirect to provider; ?link=1 connects an identity to the signed-in account | [handler](../../server/api/auth/sso/[provider]/index.get.ts) |
| `PUT /api/auth/profile` | Signed-in | profileSchema: update own name/password | [handler](../../server/api/auth/profile.put.ts) |
| `GET /api/auth/providers` | Signed-in | Identity providers linked to the current account | [handler](../../server/api/auth/providers.get.ts) |
| `POST /api/auth/refresh` | Valid refresh cookie | Rotate refresh token and update cookies; no body | [handler](../../server/api/auth/refresh.post.ts) |
| `GET /api/auth/session` | Public | Browser session bootstrap: {user, canRefresh} | [handler](../../server/api/auth/session.get.ts) |
| `DELETE /api/auth/sessions` | Signed-in | {id: UUID}; revoke an owned session | [handler](../../server/api/auth/sessions.delete.ts) |
| `GET /api/auth/sessions` | Signed-in | Paged own active sessions | [handler](../../server/api/auth/sessions.get.ts) |
| `POST /api/auth/setup` | Public, before setup completion only | setupSchema: name/email/password; create the first Admin | [handler](../../server/api/auth/setup.post.ts) |
| `POST /api/auth/sign-in` | Public | signInSchema: email/password, optional rememberMe (false by default); return an MFA challenge when enabled, otherwise issue session cookies | [handler](../../server/api/auth/sign-in.post.ts) |
| `POST /api/auth/sign-out` | Public | Revoke the available session and clear cookies | [handler](../../server/api/auth/sign-out.post.ts) |
| `DELETE /api/dashboard-folders/:id` | Admin | Delete only when no longer referenced | [handler](../../server/api/dashboard-folders/[id].delete.ts) |
| `GET /api/dashboard-folders` | Signed-in | Folders relevant to visible resources | [handler](../../server/api/dashboard-folders/index.get.ts) |
| `POST /api/dashboard-folders` | Admin | {name}; create a folder | [handler](../../server/api/dashboard-folders/index.post.ts) |
| `POST /api/dashboard-imports/check` | Create dashboard | dashboardSchema; validate source references; resolve variables and diagnose draft panels before import | [handler](../../server/api/dashboard-imports/check.post.ts) |
| `POST /api/dashboard-imports/preview` | Create dashboard | {document: JSON, dataSourceId: UUID or null}; validate/convert/map local panel and variable sources without queries or saving | [handler](../../server/api/dashboard-imports/preview.post.ts) |
| `POST /api/dashboards/:id/diagnostics` | View dashboard | Diagnose saved queries/variables; no body | [handler](../../server/api/dashboards/[id]/diagnostics.post.ts) |
| `POST /api/dashboards/:id/restore-import` | Edit dashboard | {dataSourceId: UUID or null, restorePanelOptions?: boolean}; repair an imported dashboard | [handler](../../server/api/dashboards/[id]/restore-import.post.ts) |
| `GET /api/dashboards/:id/versions` | View dashboard | Paged version summaries; fetch one selected snapshot separately | [handler](../../server/api/dashboards/[id]/versions.get.ts) |
| `DELETE /api/dashboards/:id` | Delete dashboard | Move an active dashboard to Deleted; retain configuration and versions | [handler](../../server/api/dashboards/[id].delete.ts) |
| `POST /api/dashboards/:id/restore` | Admin, Editor | Restore a deleted dashboard and advance revision | [handler](../../server/api/dashboards/[id]/restore.post.ts) |
| `DELETE /api/dashboards/:id/permanent` | Admin, Editor | Permanently delete an already deleted dashboard and its versions | [handler](../../server/api/dashboards/[id]/permanent.delete.ts) |
| `GET /api/dashboards/:id` | View dashboard | One Dashboard | [handler](../../server/api/dashboards/[id].get.ts) |
| `PUT /api/dashboards/:id` | Edit dashboard | dashboardSchema with current revision; update and save previous version | [handler](../../server/api/dashboards/[id].put.ts) |
| `GET /api/dashboards` | Signed-in | Paged DashboardSummary records | [handler](../../server/api/dashboards/index.get.ts) |
| `POST /api/dashboards` | Create dashboard | dashboardSchema; create dashboard revision 1 and validate source references | [handler](../../server/api/dashboards/index.post.ts) |
| `POST /api/data-sources/:id/test` | Admin | Run a connection query using the saved source | [handler](../../server/api/data-sources/[id]/test.post.ts) |
| `DELETE /api/data-sources/:id` | Admin | Delete only when no longer referenced | [handler](../../server/api/data-sources/[id].delete.ts) |
| `PUT /api/data-sources/:id` | Admin | dataSourceSchema; omitted secret preserves it, empty string removes it | [handler](../../server/api/data-sources/[id].put.ts) |
| `GET /api/data-sources` | Signed-in | Paged source metadata without secrets | [handler](../../server/api/data-sources/index.get.ts) |
| `POST /api/data-sources` | Admin | dataSourceSchema; save a source | [handler](../../server/api/data-sources/index.post.ts) |
| `GET /api/notifications` | Signed-in | Snapshot/update with optional ?after=cursor | [handler](../../server/api/notifications/index.get.ts) |
| `GET /api/notifications/stream` | Signed-in | SSE notifications events; optional ?after=cursor | [handler](../../server/api/notifications/stream.get.ts) |
| `POST /api/queries` | Signed-in, all sources | Unchanged query; negotiated progressive overview or raw Protobuf stream, bounded JSON compatibility | [handler](../../server/api/queries/index.post.ts) |
| `GET /api/queries/results/:id` | Signed-in, snapshot owner | Lazy original-row pages, viewport detail or CSV from a completed temporary result; 410 on expiry | [handler](../../server/api/queries/results/[id].get.ts) |
| `POST /api/alert-hooks/:id/test` | Admin | Verify Email/Telegram connection and access without sending notifications | [handler](../../server/api/alert-hooks/[id]/test.post.ts) |
| `DELETE /api/alert-hooks/:id` | Admin | Delete only when no longer referenced | [handler](../../server/api/alert-hooks/[id].delete.ts) |
| `PUT /api/alert-hooks/:id` | Admin | alertHookSchema; omitted password/botToken preserves saved credentials; type is immutable | [handler](../../server/api/alert-hooks/[id].put.ts) |
| `GET /api/alert-hooks/options` | Signed-in | All compact hook choices, without pagination | [handler](../../server/api/alert-hooks/options.get.ts) |
| `GET /api/alert-hooks` | Admin | Paged Email/Telegram hooks with recipients and hasSecret; no credentials/ciphertext | [handler](../../server/api/alert-hooks/index.get.ts) |
| `POST /api/alert-hooks` | Admin | alertHookSchema; Email SMTP/recipients or Telegram bot token/chat IDs | [handler](../../server/api/alert-hooks/index.post.ts) |
| `DELETE /api/users/:id` | Admin | Delete a user; self/last-Admin protections apply | [handler](../../server/api/users/[id].delete.ts) |
| `PUT /api/users/:id` | Admin | userInputSchema; update a user | [handler](../../server/api/users/[id].put.ts) |
| `GET /api/users` | Admin | List users | [handler](../../server/api/users/index.get.ts) |
| `POST /api/users` | Admin | userInputSchema; create a local user with a password | [handler](../../server/api/users/index.post.ts) |
| `POST /api/variables/resolve` | Signed-in, all sources | variableResolutionSchema; selections/variables/values/errors | [handler](../../server/api/variables/resolve.post.ts) |

## SSE and replay

`GET /api/notifications/stream?after=<cursor>` sends frames named `notifications` containing NotificationUpdate. Clients retain the string cursor and supply it when reconnecting. Without a cursor, history becomes the initial snapshot rather than a reason to replay historical toasts. The server checks access on each read and emits periodic heartbeats; JSON fallback uses GET notifications.

## Adding an endpoint

Update role/resource policy, controller, client, schema, tests, and this catalog together. `bun run docs:check` compares METHOD/path signatures against handler files so endpoints cannot be silently omitted. Check linked handlers/services for exact action-specific responses instead of inferring them from route names.

### Notification history

`GET /api/notifications?history=true` returns `{ items, nextBefore }` with up to 25 visible events, newest first. Pass the returned string cursor as `before` with `history=true` to fetch the next page. `nextBefore: null` marks the end. History requests cannot also pass `after`; invalid cursors return 422. The existing snapshot, polling `after`, and SSE contracts are unchanged.

## No-data alert contracts

Alert bodies and previews accept `condition: "threshold" | "no_data"` (omitted means threshold), optional `timestampField`, and `noDataFor` (required for no_data, 30–2,592,000 seconds). Existing threshold fields remain in the common request shape but do not decide no-data conditions. The editor supplies them. Availability checks override `from`/`to` with their moving timeout window and require supported time-range macros. `field` selects the numeric reading column in both modes.

No-data evaluations add `condition: "no_data"` and `lastSeen` (ISO instant or null); `value` is data age in seconds or null when no sample is available. Notification payloads preserve these fields and use `threshold` for the timeout in seconds and `operator: "gte"`. Older notifications without a condition keep threshold semantics. PostgreSQL stores these additive fields in the existing configuration/runtime/payload JSON; no new migration or access permission is required.

See the [no-data alert JSON example](../examples/no-data-alert.json) for a complete request. Replace the example source ID with an accessible source.


## Swagger UI and OpenAPI

Open **`/swagger`** on the same host and port as Observed. This is a standalone public API reference, separate from the application sidebar and bottom navigation. It loads Swagger UI and the specification from the installation itself, without a CDN or online validator. Opening the page does not sign in, create an account, query a data source, or send a notification.

The machine-readable specification is **`/swagger.yml`**, with its committed source at [swagger.yml](../../swagger.yml). It uses OpenAPI 3.1, local component references, a same-origin server URL, reusable request/response schemas, synthetic examples, per-operation role requirements, body limits, and documented side effects. API contract version `1.0.0` is independent of the application build.

### Authorize requests

1. Open **Authentication → POST /api/auth/sign-in**.
2. Select **Try it out** and replace the synthetic email/password with your own credentials. Values displayed in examples are not real accounts or tokens.
3. If sign-in returns `mfaRequired: true`, complete **MFA → POST /api/auth/mfa/verify** with its challenge token and a fresh authenticator/recovery code. No session exists before successful verification.
4. For Bearer authentication, copy the returned `accessToken`, select **Authorize → AccessBearer**, paste only the token, and authorize. Swagger UI does not automatically copy tokens from response bodies.
5. If already signed in on the same origin, the browser can send its HttpOnly cookies automatically. Swagger UI cannot manually set HttpOnly cookies through the cookie scheme fields.
6. Access tokens expire after ten minutes. **POST /api/auth/refresh** needs the refresh cookie, not the Bearer token. Refresh rotates the cookie and returns a new access token; update the Authorize value if using Bearer authentication.
7. **POST /api/auth/sign-out** revokes the session and clears browser cookies. Use **Logout** in Swagger Authorize to clear its in-memory Bearer value as well. Closing/reloading the page clears Swagger authorization; it is not persisted to local storage.

Provider sign-in/linking is a browser redirect flow. Navigate to `/api/auth/sso/google`, `/api/auth/sso/microsoft`, `/api/auth/sso/oidc` or `/api/auth/sso/saml`; use `?link=1` only while signed in to explicitly link the account. Swagger does not provide a separate OAuth client or store provider secrets. Callback state, PKCE and nonce must be provided by the actual flow, rather than fabricated in Try it out.

### Request and response details

- Request bodies are JSON with a 2 MiB limit. There is no multipart upload/import endpoint. Image uploads are embedded image data URLs in panel options; dashboard imports accept parsed JSON in `document`.
- Resource table collections return the validated `items`/`pagination` envelope; select catalogs return complete minimal arrays. Both are nested under `data` in the standard success envelope.
- Source/SMTP list/save responses exclude saved passwords and ciphertext. Omitted credentials preserve saved values on update. Data-source `secret: ""` clears its credential; SMTP clears authentication by setting username to an empty string.
- Dashboard updates use the current revision; 409 means reload and reconcile instead of overwriting. Previous snapshots are readable through `/versions`; reapply a snapshot using PUT with the current revision.
- Successful dashboard/source/SMTP/folder/alert deletions return **200 with `data: null`**. User deletion and session revocation return `{ "ok": true }`.
- A successful alert-preview or diagnostic HTTP response can still contain an `error`, `empty` or `unconfigured` evaluation/panel state. Read the payload rather than treating every 200 as healthy upstream data.
- Error examples are illustrative, not guarantees of exact message text. Use HTTP status and the available sanitized fields. Never log passwords, JWTs, cookies, MFA enrollment material or recovery codes.

### Safe use of Try it out

Try it out is idle until selected and executed. Executed requests operate on the selected live installation and can use any active browser session. Deleting resources, changing roles, changing passwords, performing first-time setup, or evaluating enabled/unmuted rules has real effects. Use an isolated test installation and paused rules for experiments. **Preview alert** never sends notifications; **Evaluate a saved alert** can deliver real email and in-app events.

There is no API operation for sending an arbitrary test email or producing server-rendered dashboard PNG/SVG snapshots. The SMTP test endpoint verifies connectivity without sending mail; image snapshots are browser-side features.

### Notification streaming example

Use a private environment variable for the access token; keep it out of shell history and shared logs:

```sh
curl --no-buffer 'http://localhost:3000/api/notifications/stream?after=0' \
  --header "Authorization: Bearer $OBSERVED_ACCESS_TOKEN"
```

A representative frame is:

```text
event: notifications
data: {"items":[],"cursor":"9007199254740993","events":[]}

: heartbeat
```

Real frames include complete event payloads described by `NotificationUpdate`. Keep `cursor` as a string and reconnect with `after`. SSE `Last-Event-ID` alone is not used. Without `after`, the initial snapshot avoids replaying old alert toasts. The stream closes on disconnect or failed reauthentication; use the JSON polling endpoint as a fallback. Browser EventSource cannot set an Authorization header; use same-origin cookies or fetch streaming for Bearer authentication. Swagger UI displays the contract but is not a full-featured SSE client.

### Maintain the contract

The generator reuses HTTP input Zod schemas from `shared/domain`; operation descriptions, response schemas, limits and examples live in `tooling/openapi`. Edit those sources and run:

```sh
bun run openapi:generate
bun run openapi:check
bun run docs:check
```

Do not edit generated `swagger.yml` by hand. Checks compare all current handler signatures, unique operation IDs, runtime public-route policy, request examples, component references, generated artifact drift and OpenAPI syntax. They run offline without accessing an application database or resolving remote specification references. CI rejects missing/stale operations or schemas. Run the production Swagger browser test after UI/transport changes.

Session list items contain `id`, `createdAt`, `current`, and `userAgent`; there is no absolute `expiresAt` field. Access tokens expire after 600 seconds and refresh tokens rotate on use. Server sessions have no absolute or inactivity deadline; current account state and revocation remain authoritative.

## Activity history

`GET /api/activity-logs?q=&page=1&limit=10` returns `ActivityPage` with items/pagination. Optional `area`, `outcome` (`success`/`failure`), `actorId` (UUID), and inclusive ISO timestamp `from`/`to` filters are evaluated in PostgreSQL. `sort=updated` means event time; `order=desc` is newest first. Repeated/unknown/invalid parameters or a reversed range return 422. Every item embeds its actor snapshot (or null for unauthenticated attempts), with no redundant actorId. Resource UUID, route template, method, status and outcome are metadata only. No saved credentials, whole request bodies, URL query parameters or raw errors are returned; permitted changed field values are returned as bounded details. The read endpoint is Admin-only; no edit/delete API is provided. Only login outcomes and successful create/update/delete changes are returned. Each entry includes `changes` with `field`, scalar/null `before` and `after`, and `redacted`; private values are never included. Older records default to an empty change list. Non-mutating traffic, no-op saves and failed mutations are excluded. There is no client event-report endpoint.


## Geographic sensor maps

Sensor-map panels accept `mapMode` (`openstreetmap` or `image`), optional `mapViewport` (`latitude`, `longitude`, integer `zoom` 2–19), optional HTTP/HTTPS `mapTileUrl` containing `{z}/{x}/{y}` placeholders, and plain-text `mapTileCredit`. Geographic markers use paired `latitude` (−85 to 85) and `longitude` (−180 to 180), retaining separate image `x/y` percentages. OpenStreetMap mode requires coordinates for every saved marker; incomplete/out-of-range values and unsafe tile URLs fail normal dashboard validation. Existing image-map JSON remains supported. Options are stored in the existing dashboard JSON/revision structure; no new endpoint or SQL migration is required. See the [validated example](../examples/geographic-dashboard.json).

Overview-stream `POST /api/queries` accepts optional `previousResultId` (a completed result UUID owned by the caller) for automatic rolling refresh. Incompatible or expired references fall back to full evaluation. The terminal overview includes `rolling.mode` (`incremental` or `full`), optional `fetchedFrom`, and `rebased`. These fields describe execution and do not change the stored query. Manual refresh omits the reference. See [query behavior](query-behavior.md#rolling-relative-windows).

Provider management has no POST-create or DELETE operation: exactly one entry exists for each fixed kind. IDs are `google`, `microsoft`, `oidc` and `saml`; these routes do not use resource UUIDs. Callback URLs are generated from `APP_URL`. SAML POST callbacks accept `application/x-www-form-urlencoded`; other validated request bodies remain JSON. See [Authentication settings](../settings/authentication.md).

## External-system access

Use the same resource endpoints with `x-api-key` when `APP_API_KEY` is configured. No separate sign-in, token-exchange or refresh endpoint is needed. Complete initial administrator setup first. The installation operator should provide the key to the integrating server privately; never embed it in a public browser application or documentation. Transport it over the installation's HTTPS endpoint.

Privately set the external application's `APP_API_KEY` environment variable to the installation key, then request metadata:

```sh
curl --request GET 'https://monitoring.example.com/api/dashboards?page=1&limit=10' \
  --header "x-api-key: $APP_API_KEY"
```

Use the same header for JSON creates/updates, lifecycle commands, source and Alert Hook configuration, authentication-provider settings, account administration, queries and notification history. Permissions are administrative; existing validation, last-administrator protection, revision checks, soft-delete guards and query limits remain enforced. `DELETE /api/dashboards/:id` still moves an active dashboard to Deleted, and permanent removal still requires the separate command for an already deleted item.

`/api/auth/*` routes are unavailable to API-key requests, including public login/config/session routes when the key header is supplied. Use normal user authentication for personal account operations. A wrong key does not fall back to cookies or a Bearer token, even if both are sent. An empty server setting disables key access. Rotate or disable the key in private runtime configuration and restart; it has no independent expiry or refresh cycle.

Mutations appear in Activity Log as **External System**. This actor is independent of user deletion and has no fabricated user ID/email. It follows the existing narrow activity policy: successful saved changes are logged; reads, queries, previews, tests and evaluations are not turned into user-change entries.

For notification SSE, use `curl -N --header "x-api-key: $APP_API_KEY" https://monitoring.example.com/api/notifications/stream` or fetch streaming. Native browser EventSource cannot attach this header. Progressive query and inspector result requests must carry the same key; user-session snapshots and other key namespaces cannot be reused.
