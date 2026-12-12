# Data contracts and examples

Zod schemas in [shared/domain](../../shared/domain) are the source of truth. TypeScript types are inferred where applicable; frontend validation alone is insufficient. The API uses UUIDs, ISO 8601 timestamps, and JSON. Endpoints with validated bodies require `Content-Type: application/json`, reject form/plain-text payloads with HTTP 415, and enforce a 2 MiB body limit. `z.object` generally strips unknown properties; import and some request schemas use strict objects and reject extras.

## Validated examples

- [dashboard.json](../examples/dashboard.json): a native dashboard with one row, a time-series panel, a table, and an image.
- [query.json](../examples/query.json): a Flux query request.
- [alert-rule.json](../examples/alert-rule.json): a threshold rule with no Alert Hooks and automatic in-app events.
- [user.json](../examples/user.json): An Editor account input.

All example IDs and metric names are placeholders. Replace `dataSourceId` with an existing source ID. Any example credentials are synthetic and do not create measurements.

## Dashboards and panels

Required dashboard fields: `name`, `description`, `range`, `refresh`, `panels`. Required panel fields: `id`, `title`, `type`, `span`, `dataSourceId`, `query`; `additionalQueries` defaults to empty. `dataSourceId` may be null for draft/text panels, but data queries need a valid source.

Geometry uses `x`, `y`, `height`, `span`, and `columns` (12 or 24). Rows use `sections` containing UUID, title, y, collapsed, and optional `width` (`full`, `half`, `third`, `two-thirds`, `quarter`, `three-quarters`). Omitted widths display as full. Width determines the desktop container proportion. Each row renders its panels within its own 12/24-column grid. Stored panel `y` coordinates include the serialized row offset; layout operations translate them to local coordinates for rendering. Mobile stacking does not persist geometry changes. Panels reference `sectionId`. Array order is not a replacement for layout coordinates. Updates include the current revision to detect concurrent edits.

| Limit | Value |
| --- | --- |
| Resource name | 1–120 characters after trimming |
| Dashboard description / panel note | Up to 1,000 characters |
| Panels and sections per dashboard | 100 each |
| Dashboard variables | 20, unique names |
| Queries per panel | One primary + nine additional |
| Query length | 25,000 characters |
| Panel height | 2–100 grid units |
| Panel width | 1–24; must fit the layout columns |
| Decimals | 0–8 |
| Color thresholds | Up to 10 |
| Palette | 1–30 six-digit hex colors |

`PanelOptions` covers units, decimals, min/max, fixed/palette/threshold colors, reducers, legend placement/list/table/calculations, tooltip, line width/fill/interpolation/stacking, axes, field ordering/renaming/visibility/units, field appearance, stat modes, table header/cell modes/alignment, and text. See [panel.ts](../../shared/domain/panel.ts) for exact types. The editor exposes standard, threshold, palette, chart/legend/tooltip, metric, table, field, query label controls (layout uses drag and drop). Apply validates the panel schema, numeric ranges, and field min/max relationships, then sorts only legacy starting-value thresholds by ascending value; explicit operator priority is preserved. The editor normalizes legacy ordered bounds into explicit `gte` rules when opening a draft.

Threshold rules support optional `operator` (`gt`, `gte`, `lt`, `lte`). Missing operators retain legacy numeric-ordered inclusive starting bounds. Explicit operators use authored array order, with the last matching rule winning and the base color otherwise. Comparison/value pairs must be unique; different operators may share a boundary. Chart bands and metric/table/gauge colors share the same pure evaluator. Percentage thresholds default to a 0–1 range for ratio units and 0–100 otherwise; explicit min/max overrides that range. Axis-chart `thresholdDisplay` is independent of palette/fixed series identity colors: `off`, `lines`, `segments` or `both`. Legacy threshold-mode line/area panels default to reference lines; legacy bars retain value colors. Lines use the target series axis and explicit numeric boundaries, without altering query text or bounds. `thresholdLineStyle` and `thresholdShowLabels` control reference styling; `thresholdBaseColor` is separate from a fixed curve color. Reducers summarize numeric widgets/markers and legend statistics, not source queries. Stacked line/area bands follow cumulative plotted height. Field/query palette colors identify series; explicitly selected numeric segment coloring overrides those drawing colors only. Native chart mappings retain explicit finite boundary stops, and constant-color results bypass visualMap to avoid empty gradients.

`queryColors` stores optional #RRGGBB overrides by query index, used only by Palette-mode axis charts. Dashboard palettes supply inherited defaults; a panel palette overrides them without changing threshold colors. Field colors override query colors. Both label/color records survive duplicate/removal and worker packing with original query identity.

`pointSize`, `areaFill`, `barWidth` and `barShowValues` are visualization-specific drawing settings, removed on Apply for incompatible types.

`queryAliases` stores per-query labels keyed by zero-based query index, with tag/field templates supported. Nonblank query labels take precedence over imported field/global display names, which remain fallback labels. Query removal and blank-query normalization reindex labels alongside query text; duplicating copies the label. Table column labels remain independent.

Dashboard metadata contains the name, description, and optional folder. Dashboard tags are not part of the contract. Importing an older native or Grafana dashboard discards its dashboard tags; measurement tags inside queries remain unchanged.

## Image panel contract

`type: "image"` uses `options.imageSource`, `imageAlt` (up to 500 characters), and `imageFit` (`contain`, the rendering default, or `cover`). It renders without query results. Editor Apply removes query/source bindings and inactive query formatting for static text/image panels. Changing away from Image removes its inactive image settings when applied. Source mapping, dependency indexing, and diagnostics exclude static panels from query requirements. Dashboard creation/import retains the application's existing source prerequisite in the surrounding flow.

`imageSource` accepts a credential-free HTTP/HTTPS URL of up to 2,048 characters or a base64 PNG/JPEG/WebP/GIF data URL. [panel-image.ts](../../shared/domain/panel-image.ts) validates the encoded size, base64, MIME, and file signature on both client and server. Embedded files are limited to 512 KiB; the browser adapter also requires a decodable image of at most 16 million pixels. SVG and arbitrary data URLs are rejected. Images are stored in the existing panel JSON, so no public upload endpoint, filesystem volume, or separate asset ACL is introduced. Existing 2 MiB API request and import-document limits still apply to the complete payload. Prefer URLs when combining large images in one dashboard.

Remote images are requested directly by the browser with no referrer; the server does not fetch arbitrary URLs. Browser mixed-content rules, authentication at the image host, and host availability may affect loading. Rendering handles errors locally and constrains the image to the panel's content area. Exported JSON includes embedded image bytes; dashboard revisions retain them like other panel options. Classic Grafana image plugin formats are not automatically converted; native Observed JSON supports image panels.

## Value mapping contract

`PanelOptions.valueMappings` and `fieldOptions[field].valueMappings` are optional ordered arrays of up to 100 rules. See [value-mapping.ts](../../shared/domain/value-mapping.ts). Each rule accepts optional `text` (up to 500 characters, including an explicit empty string) and `color` (six-digit hex). Omitted text preserves standard formatting; omitted color preserves the normal color. Rules are:

```json
[
  { "type": "value", "value": 0, "text": "Offline", "color": "#f2495c" },
  { "type": "range", "from": 1, "to": 10, "text": "Normal", "color": "#73bf69" },
  { "type": "null", "text": "Unavailable" }
]
```

Exact values accept finite numbers, strings up to 500 characters, and booleans. Matching compares scalar string representations, case-sensitively; numeric `0` and string `"0"` match the same exact rule. Ranges only match finite numeric readings, include both bounds, and allow `null` bounds for either infinity. From cannot exceed To. Null rules match actual null/missing cells, not the string `"null"`. The first match wins. Field rules replace panel rules; an omitted override inherits, while `[]` disables inherited rules. Raw query results, inspection/export data, calculations, alerts, and chart geometry are unaffected. Latest-value metric rendering retains a final null, `lastNotNull` selects the latest non-null scalar, while numeric reducers ignore nulls; empty results never synthesize a mapped reading.

Native import/export validates and preserves these arrays. Grafana `fieldConfig.defaults.mappings` and by-name field override `mappings` support value, range, and special null/boolean rules. Legacy `valueMaps` and `rangeMaps` also convert. Named supported colors become hex. Unsupported mapping kinds/special values, invalid bounds, unsupported colors, and excess entries produce review warnings instead of silently changing their meaning. Regex mappings are not evaluated. Plot colors ignore value mapping colors; table mapping colors require a colored cell mode.

## Import source mapping

Native definitions and wrapped native definitions are validated before conversion. Invalid native files report schema paths instead of a Grafana format error. The default source replaces missing/foreign references on panels and variables; existing local references remain intact. Data source variable choices/current values are rebuilt from local sources. Native layout and panel options are retained.

Query variables support optional `dataSourceVariable`: a variable name binds their query source, `null` selects a fixed `dataSourceId`, and omission preserves legacy single-source-variable inference. Explicit bindings support multiple source variables without selecting one by accident. The import mapper infers bindings where an exported query source matches one source variable's selection. Source checks identify offending panels/variables before query evaluation or persistence. Dependency indexing includes a source variable's saved selection as well as static references, so its selected source cannot be deleted while referenced. Dropdown choices alone do not lock unrelated sources.

Preview performs conversion/mapping without executing metric queries. Check and import resolve variables and run panel queries; failed/unconfigured panels block import, while empty results remain reviewable. Client check results are bound to a draft fingerprint and stale responses cannot replace a newer JSON preview.

## QueryRequest and QueryResponse

Request: `dataSourceId`, `query`, `range`; optional `from`, `to`, and `variables`. Relative ranges: `5m`, `15m`, `30m`, `1h`, `6h`, `24h`, `7d`, `30d`. Absolute `from`/`to` must be supplied together, start before end, with no fixed maximum calendar span.

Response:

```json
{
  "columns": ["_time", "_value", "instance"],
  "rows": [{"_time": "2026-01-01T00:00:00Z", "_value": 0.12, "instance": "sensor-02"}],
  "duration": 24,
  "truncated": false,
  "timeRange": {"from": "2025-12-31T23:00:00.000Z", "to": "2026-01-01T00:00:00.000Z"}
}
```

`duration` is milliseconds. Cells are strings, numbers, booleans, or null. Unsafe Influx integers remain strings. The JSON compatibility response defaults to 50,000 rows and can be configured up to 250,000; `rowLimit` reports the cap and `truncated` means incomplete data. Alerts reject truncation.

The browser negotiates `Accept: application/vnd.observed.query.v1+protobuf` on this same endpoint. The [wire schema](../../shared/transport/query-stream.proto) defines versioned length-delimited batches, dictionary strings, double values and complete/error terminal records. That path has no total row/byte prefix cap; it enforces bounded records/batches and a 120-second deadline. Completion requires a matching row count. Fixed windows and functions are never rewritten. Read [streaming execution](query-behavior.md#exact-streaming-execution) for protocol, RAM budgets, rendering and compatibility limits.

Dashboard refresh is `"auto"` or seconds: 0 means Off; other valid values are 5–86,400. Variable values are strings or arrays of strings, up to 500 values of up to 500 characters each.

## Alerts and permissions

Alerts extend QueryRequest with name, enabled, operator, reducer, field, threshold, interval, and a delivery method with selected hook IDs. Summary/severity/folder/pending/mute are optional. Thresholds must be finite. Preview omits name, enabled, and delivery from the rule contract.

Accounts expose one role: `admin`, `editor`, or `viewer`. All roles view every dashboard, alert, and notification. Admin and Editor can change all monitoring content; account and connection administration are Admin-only. No per-resource permission payload or creator ownership metadata is exposed.

## Alert Hooks and rule delivery

`AlertHookInput` is discriminated by `type`: Email contains SMTP sender settings and `recipients`; Telegram contains `botToken` and `chatIds`. A hook supports up to 50 unique recipients. Omit a secret while editing to preserve it. Public administrator records use `hasSecret` and omit all plaintext/ciphertext credentials. The signed-in options endpoint exposes only ID, name, type, and recipient count.

`AlertRuleInput.delivery` is one of `{method: "in-app"}`, `{method: "email", emailHookId}`, `{method: "telegram", telegramHookId}`, or `{method: "both", emailHookId, telegramHookId}`. Rule payloads have no recipient fields. Hook IDs must resolve to matching, configured types. Preview excludes delivery entirely. Internal hashed delivery receipts are not returned in rule API responses.

## Notifications

Events include ID, string sequence, alert ID/name, source name, `state: firing|recovered`, value, threshold, operator, occurredAt, and optional metadata. Snapshot is `{items, cursor}`; updates add `events`. Cursors are digit strings limited to PostgreSQL bigint (`9223372036854775807`), never Number.

API bodies are limited to 2 MiB. Source credentials, SMTP passwords, and Telegram bot tokens are accepted only by configuration endpoints; responses expose `hasSecret`, not saved plaintext.

## Credential update semantics

For source updates, omitting `secret` preserves it, `secret: ""` removes it, and a nonempty value replaces it. The UI turns an empty edit field into an omitted property and Remove saved credential into an empty string. An empty UI field and an empty API string have different meanings.

For hooks, omitting `password` or `botToken` preserves the saved secret; an empty string fails validation. Clearing an Email hook username removes its saved SMTP password. Creating a user through Users requires a password even though the input schema makes it optional for updates. OAuth-only accounts are created through the provider flow, not by omitting a local-create password.

## Alert pop-up preference

AuthUser includes `realtimeAlertToasts: boolean`, default true in the database. `PUT auth/notification-preferences` accepts a strict object containing that property only and updates the principal's own account. False suppresses alert pop-ups and their notification sound, not streams/inbox or email. The endpoint does not change passwords, names, roles, or sessions.

## Dashboard identity and appearance validation

Panel IDs must be unique within a dashboard, and row IDs must be unique within its rows. Maximum values must exceed minimum values in panel defaults and field overrides. Threshold starting values must be unique. These checks apply to both editor saves and JSON imports through the shared schemas. Restoring imported configuration matches repeated panel titles one at a time, preserving distinct saved panel IDs and explicit row membership when retaining the existing layout.


## Authenticator MFA

`AuthUser.mfaEnabled` is a read-only local-authenticator status, also returned in administrator user lists. UserInput has no MFA setting. [mfa.ts](../../shared/domain/mfa.ts) defines current-password management inputs, six-digit enrollment codes, authenticator/recovery proofs, and opaque sixty-four-character challenge tokens. MFA-enabled password sign-in returns a challenge instead of session credentials. Verification accepts only the challenge and proof; profile management accepts no target-user identifiers. Status returns only the enabled/password flags and remaining recovery-code count. Enrollment returns its QR/setup key only during password-confirmed setup; recovery codes are returned only on activation or replacement.

### Notification history pages

`NotificationPage` contains `items: AlertNotification[]` and `nextBefore: string | null`. Pages use exclusive descending sequence cursors, with a fixed size of 25 and no offset. Cursors are bigint decimal strings throughout the API; clients must not convert them to JavaScript numbers. Realtime resumption cursors remain part of the snapshot contract, separate from history pagination. Events have no read-state fields or mutation endpoint.

Password sign-in accepts `rememberMe: boolean`, defaulting to false. It controls cookie persistence, not JWT lifetime or permissions. The MFA verification input remains `{challengeToken, code}`; persistence comes from the stored password challenge.

`profileFormSchema` adds client-side `repeatPassword` confirmation and requires the current password when entering a new password. The profile API continues to accept only name, currentPassword and password; confirmation is never persisted or transmitted by the form.

## Public authentication configuration

`GET /api/auth/config` returns `setupRequired`, enabled `providers`, and the public `company` label sourced from `APP_COMPANY`. It exposes no credentials. The company name is plain text and is not localized; unset or blank values default to AMTI. Restart the server after changing this environment value; no rebuild is required.

## Resource collection read models

Resource lists use the shared [collection contract](../../shared/domain/collection.ts) and [catalog types](../../shared/domain/catalog.ts). Pagination metadata describes the complete filtered result. List responses contain summaries rather than write definitions: dashboard panel counts replace full panel arrays, rule source references are represented once, and version lists omit snapshots. Detail reads are lazy. See [API collection parameters](api.md#collection-parameters) for bounds, filters, sorting, complete option catalogs, and cursor-specific notification behavior.

Variable resolution intentionally distinguishes `selections` (the UI choice, including an All marker) from `values` (expanded query interpolation values). They can match for a single choice but are not interchangeable; clients must not replace one with the other.


## Dashboard appearance and sensor plans

`DashboardDefinition.appearance` is optional. It stores a theme identifier, validated six-digit hex background/foreground/accent colors, optional pattern and image/opacity, palette and default panel surface. `PanelOptions.surface` overrides the dashboard surface. Presentation resolution does not mutate saved configuration. Existing dashboards without appearance keep their original application appearance.

Panel surface fields are optional: `style`, `opacity`, `background`, `secondary`, `foreground`, `accent`, `border`, `radius`, `shadow`, `padding`, `titleSize`, `titleAlign` and `hideTitle`. Style catalogs live in `shared/domain/design-catalog.ts`; runtime schemas and OpenAPI enforce bounded enums and colors.

The query-backed `sensor-map` visualization supports `mapMode` (`openstreetmap` or `image`), `mapViewport`, `mapTileUrl`, plain-text `mapTileCredit`, `imageSource`, `imageAlt`, `sensorMarkers` and `markerLabels`. Geographic markers require paired latitude/longitude within the supported Web Mercator extent; image plans retain their separate percentage coordinates. Existing image JSON remains supported. Each marker has a unique UUID, stable series identity, label, percentage `x`/`y` coordinates in [0,100] and optional shape. Up to 50 markers and 50 distinct series are supported; ordinary chart series retain their existing 24-series bound. Coordinates are relative to the contained image rather than its letterboxed container. Missing series display a dash. Image validation and upload limits match static image panels.

Appearance and marker configuration reside in the existing dashboard JSONB document, including revision snapshots. No SQL schema migration is required. Collection summaries remain lightweight and exclude dashboard appearance/panels; details load through the existing detail endpoint. Native JSON import/export round trips all optional fields. Presets do not change query text, calibration, units, calculations or threshold values.

Display query requests extend the normal query input with optional `previousResultId: UUID`. This is an owner-scoped temporary snapshot reference, not persisted panel configuration. Overview `series` may include `lastAt`, `lastNonNullAt`, and `numericLastAt` epoch milliseconds to combine exact cached block reductions correctly. Terminal `overview.rolling` contains `mode`, optional `fetchedFrom` and `rebased`. The original query request schema remains unchanged for alerts and stored panels.

Display-query and stored-result time bounds must be supplied together, with `from < to`; invalid pairs return HTTP 422 before query execution. Stored-result page responses share the typed `QueryResultPage` contract (`columns`, `rows`, `duration`, `truncated`, optional `timeRange`, and `pagination.page/limit/total`). Query identities used in table/inspector selection are original query indices, not positions in a partial-success result array.

## Scoped threshold settings

[threshold.ts](../../shared/domain/threshold.ts) defines shared operator rules and scoped settings. `queryThresholds` is indexed by original query position, `fieldOptions[field].thresholdOverride` configures field/column rules, and `sensorMarkers[].thresholdOverride` configures a marker. Missing overrides inherit. The marker is most specific, followed by field, query and panel. Scope settings can override rules, base/fixed color, absolute/percentage mode and numeric unit/precision/reducer/range; chart scopes additionally select reference/segment display. Undefined formatting settings remain inherited. Coordinate/image/OSM data is independent of these rules.

All threshold scopes use the same strict/inclusive operator evaluator. Query duplication deep-copies scopes and removal/blank-query normalization reindexes them with labels and colors. Native JSON export/import and dashboard revisions retain these optional JSON properties without a SQL schema migration. Raw inspector values and authored source queries are unaffected.

## Fixed authentication providers

`AuthProviderInput` configures one of `google`, `microsoft`, `oidc` or `saml`, with optional revision checking. Provider type must match the route identifier; entries cannot be created or deleted. Provider names are fixed as Google, Microsoft, SAML and OIDC. `name` is read-only output and is rejected in configuration requests. List summaries contain only id/name/kind, enabled/registration policy, update time and the callback URL generated from `APP_URL`. Detail responses add redacted settings, revision, saved-secret/key flags and optional SAML metadata URL. `clientSecret` and `privateKey` are write-only; blank updates retain their saved values. Public auth configuration contains only enabled provider descriptors `{ id, name, kind }`, not settings or client IDs. Linking reads retain provider identifiers without repeating the complete configuration.

Activity `actor` is a historical user snapshot `{id,name,email,role}`, an external snapshot `{type:"external",name:"External System"}`, or null for unauthenticated outcomes. External snapshots omit user IDs/emails and require no user record. Existing user history remains unchanged.

## JSON transport envelope

All application-owned JSON responses wrap the domain payload in `data` with `success: true`, numeric HTTP `code`, and `message`. Failures use `success: false` and `error` (sanitized `stack` frames and optional validation `message`) instead of `data`. Domain schemas below describe the payload, not a second nested envelope. See [API conventions](api-conventions.md#json-response-formatter).
