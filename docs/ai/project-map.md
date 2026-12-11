# Project and feature map for agents

Use this map to locate the smallest coherent change. Verify paths against the [generated inventory](../reference/source-inventory.json) and the current checkout. A directory name alone does not prove what its code does.

## Repository layers

| Path | Ownership | Typical change |
| --- | --- | --- |
| `app/pages`, `app/layouts` | Route mounting and shell composition | Mount a feature view; change layout metadata |
| `app/features/<feature>/views` | User-facing feature orchestration | Connect existing forms, actions and collection state |
| `app/features/<feature>/composables` | Reactive state and disposal | Coordinate requests, dirty state, cancellation and UI lifecycle |
| `app/features/<feature>/application` | Framework-independent client workflows | Query execution, scheduling and Worker input preparation |
| `app/features/<feature>/domain`, `shared/utils` | Pure rules and transformations | Geometry, units, conditions, variable resolution helpers |
| `app/features/<feature>/infrastructure` | Browser/provider adapters | Worker transport, image files, DOM capture, audio |
| `app/shared` | Reusable shell, HTTP, form and collection primitives | Reuse before building another global utility |
| `shared/domain` | Public models and validation | Add or evolve request/response and persisted definitions |
| `server/api`, `server/routes` | Thin HTTP entry points | Validate, authorize, delegate and map responses |
| `server/http`, `server/middleware` | HTTP lifecycle and policy | Authentication context, errors, cancellation, SSE and CORS |
| `server/features/<feature>/application` | Server business workflows | Coordinate repositories, gateways and pure evaluators |
| `server/features/<feature>/domain`, `server/domain` | Ports and business models | Specify capabilities without ORM/framework dependencies |
| `server/features/<feature>/infrastructure`, `server/platform` | IO implementations | Drizzle repositories, InfluxDB, SMTP, Telegram, files and crypto adapters |
| `server/bootstrap` | Dependency composition and runtime configuration | Instantiate/inject concrete implementations |
| `server/plugins` | Process/request hooks | Scheduler, activity capture and logging lifecycle |
| `tooling`, `tests` | Generation and verification | Maintain artifacts, fixtures and behavioral regressions |

`~` resolves to `app`; `~~` to the repository root; `#shared` to `shared`. Nuxt auto-imports are configured in [nuxt.config.ts](../../nuxt.config.ts). A worker referenced by static `new URL(..., import.meta.url)` is also a real dependency.

## Trace a user action

Start from the page or visible control, then follow:

```text
page → feature view → composable/client workflow → shared API client
     → middleware/controller → application service → port → adapter
     → public response → state update → rendering
```

Use [runtime flows](../architecture/runtime-flows.md) for detailed sequences. Inspect both success and failure paths. A disabled button is not server authorization; a typed fetch call is not runtime response validation; a saved record is not proof the editor round trip preserves every field.

## Feature ownership

| Concern | Starting files | Follow through |
| --- | --- | --- |
| Application shell/footer/navigation | `app/layouts`, `app/shared/components`, `app/shared/composables/useAppNavigation.ts` | Role helpers, kiosk state, semantic tokens, company/config |
| Overview/recent dashboards | `app/features/overview`, `app/features/dashboards/composables/useRecentDashboards.ts` | Catalog overview projection and account-scoped browser history |
| Dashboard editor/save/revisions | `app/features/dashboards/composables/useDashboardEditor.ts`, `server/features/dashboards/application/dashboard.service.ts` | Dashboard schema, repository, snapshots, revision guards and import |
| Rows/drag/resize/mobile | `DashboardGrid.vue`, `DashboardPanelGrid.vue`, `useDashboardSections.ts` | Shared layout helpers, GridStack adapter and desktop/mobile fixtures |
| Runtime range/refresh/variables | `useDashboardTimeState.ts`, `useDashboardVariables.ts`, `TimeRangePicker.vue` | Query interpolation, variable service, Default refresh vs toolbar state |
| Panel form/visualization capability | `app/features/panels/composables/usePanelEditor.ts`, `domain/visualization-capabilities.ts` | Panel schema/defaults, chart-specific forms, preview, import and export |
| Design presets/surfaces | `app/features/design`, `shared/domain/design-catalog.ts` | Field/surface precedence, chart eligibility and persistence |
| Image/geographic sensors | `PanelSensorMap.vue`, `PanelImageSensorMap.vue`, `PanelGeographicMap.vue` | Placement/readings composables, coordinate schemas, Leaflet and tile settings |
| Query request coordination | `useQueryRunner.ts`, `application/query-runner.ts`, `useQueryExecution.ts` | Authentication renewal, cancellation and original query indices |
| Exact/progressive/rolling queries | `server/features/queries/application/query-presentation.service.ts` | Pure rolling policy/window planning, result store, HTTP framing and Worker decoder |
| Canvas charts/tooltips | `QueryChart.vue`, `utils/canvas-chart-options.ts`, `utils/chart-tooltip.ts` | Worker geometry, field formatting, signed stacks, zoom and snapshots |
| Inspector/table paging | `QueryInspector.vue`, `QueryStoredTable.vue`, `useStoredQueryPage.ts` | Snapshot ownership/expiry, original query selection and raw precision |
| Data sources | `app/features/data-sources`, `server/features/data-sources/application/data-source.service.ts` | Credential vault, source options and InfluxClient |
| Alert rules | `app/features/alerts`, `server/features/alerts/application/alert.service.ts` | Pure threshold/availability evaluators, scheduler, persistence and delivery |
| Alert Hooks | `app/features/alert-hooks`, `server/features/alert-hooks` | Email/Telegram variants, encrypted credentials and recipients |
| Notifications/sound | `app/features/notifications`, `server/features/notifications` | SSE adapter, bigint cursor, inbox history and Web Audio activation |
| Sign-in/profile/users | `app/features/auth`, `server/features/auth` | Session/MFA repositories, `server/features/auth-providers` federation/configuration services and protocol adapters, access policy |
| Settings/activity | `app/features/settings`, `server/features/activity` | Admin-only login/change history, request-local mutation capture, safe differences and server collections |
| Documentation/Swagger | `app/features/documentation`, `app/features/api-documentation`, `tooling/openapi` | Bundled Markdown/assets, public independent layout and generated YAML |
| PostgreSQL/migrations | `server/platform/database` | Typed tables, schema migrator, journal, feature repositories and integration tests |
| Health/config/logging | `server/features/health`, `server/bootstrap`, logging plugins/adapters | Runtime environment validation, readiness and private logs |

Names in this table are entry points, not permission to move every file during a small change.

## High-value dependency seams

- [Composition root](../../server/bootstrap/application.ts): where concrete services/adapters are wired.
- [Resource ports](../../server/domain/resource-repository.ts): restricted generic persistence capabilities.
- [Gateway ports](../../server/domain/ports.ts): query, credential and delivery capabilities.
- [Access policy](../../server/http/access-policy.ts): server-side role decisions.
- [Collection contract](../../shared/domain/collection.ts): strict search/paging/filter inputs and page envelopes.
- [Query contract](../../shared/domain/query.ts): input, response, stored pages and time bounds.
- [Query budgets](../../shared/config/query-limits.ts): distinguish JSON/internal guards from display retention policy.
- [Client HTTP boundary](../../app/shared/http/application-api.ts): session renewal and retry behavior.

## Test entry points

Use filenames as a search map rather than fixed test counts:

| Change | Representative coverage |
| --- | --- |
| Auth/roles/MFA | `tests/unit` authentication/MFA tests, `tests/integration/authentication.test.ts`, `mfa.test.ts`, `roles.test.ts` |
| SQL collections/activity | Integration catalog/activity tests; browser server-collections, activity and console-audit |
| Query codec/capacity | Unit query-stream, query-capacity, query-performance and progressive-query |
| Rolling correctness | Unit rolling-query; browser rolling-query and progressive-query |
| Table query identity | Browser query-result-selection and query-partial-failure |
| Chart rendering | Browser chart-tooltip, chart-lifecycle, bar-chart-bounds, line-chart-readability and visualizations |
| Panels/maps/layout | Browser panel-editor, dashboard-design, sensor-geographic-map, rows, responsive and kiosk tests |
| User presentation | Browser appearance, localization, time-zone, mobile-lists and form-alignment |
| Docs/release | Documentation/Swagger browser tests, docs/OpenAPI checks and output verification |

Read each live test's environment guard before enabling it. Different live suites may require different fresh setup accounts and separate databases.
