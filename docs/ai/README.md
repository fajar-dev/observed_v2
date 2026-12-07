# AI coding agent guide

This is repository context, not an instruction to implement every idea mentioned in documentation. Read [AGENTS.md](../../AGENTS.md) first. The active user's explicit request determines scope; documentation describes existing behavior.

## Reading order

1. [Product introduction and limits](../introduction.md).
2. [Architecture](../architecture/overview.md) and [database](../architecture/database.md).
3. [Users and roles](../guides/users-and-roles.md), [security](../security.md), [UI](../reference/branding-and-ui.md).
4. Relevant `shared/domain` schemas and feature controllers/services.
5. Related tests and [how to run them](../development/testing.md).
6. The [API catalog](../reference/api.md), JSON examples, and inventory as indexes, not substitutes for source inspection.

## Change map

| Request | Start with |
| --- | --- |
| Dashboard/header/kiosk | `app/features/dashboards`, shared dashboard/layout utilities |
| Drag/resize/rows | DashboardGrid, DashboardPanelGrid, useDashboardSections, shared layout utilities |
| Queries/No data | `app/features/queries`, `server/features/queries`, DataSourceService |
| Value mappings/images | `shared/domain/panel*`, `app/features/panels`, visualization helpers, Grafana appearance adapters |
| JSON import | DashboardImportDialog, useDashboardImport, dashboard-json-importer, import-appearance |
| Alerts/Delivery | `server/features/alerts`, `server/features/alert-hooks`, `app/features/alerts` |
| Inbox/toasts/SSE | `app/features/notifications`, `server/features/notifications`, notification schema |
| Users/auth/OAuth/profile | `app/features/auth`, `server/features/auth`, authorization middleware |
| Resource access | `shared/domain/auth.ts`, `server/http/access-policy.ts`, authentication middleware, collection handlers |
| Forms/dialogs/tabs/styles | `app/app.config.ts`, `app/assets/styles`, shared components |
| Database | `server/platform/database`, typed Drizzle schema, generated SQL migrations, feature repositories |
| Local runtime | package.json, nuxt.config.ts, health feature |
| Branding/metadata | `shared/config/product.ts`, SEO helpers, nuxt.config |

## Invariants

- Preserve Observed branding and the AMTI logo. Position the product as a Structural Health Monitoring System (SHMS) for visualizing sensor data and reviewing structural response trends, with configurable sensor alerts. Use structural sensor examples and preserve the distinction between displayed readings, configured alert conditions, and engineering interpretation. Do not claim damage diagnosis, direct sensor acquisition, or independent safety assessment. User guides should explain tasks in plain language; keep implementation details in technical references. Do not alter application copy, metadata, sidebar/header/palette without clear scope.
- Admin has full access. Editor can create, edit, evaluate, and delete all dashboards and alerts. Viewer reads all monitoring resources. All signed-in users can query every source.
- Notifications are shared by all signed-in users. No dashboard, alert, source, or notification grants exist.
- Authenticator MFA is optional, owned by each user, and applies only to email/password sign-in. Provider sign-ins use provider security. Do not issue password sessions before MFA verification, expose stored secrets/recovery hashes, or add administrator enforcement.
- Administrator setup is atomic and one-time. Session revocation, refresh rotation/replay protection, and explicit OAuth linking remain enforced.
- Saved credentials and stored MFA secrets/recovery hashes must not enter general API payloads, logs, fixtures, or Git as plaintext. Only new MFA provisioning material and newly generated recovery codes are returned to their authenticated owner through the dedicated enrollment/replacement flows. The key must match encrypted data.
- Preserve dashboard revisions, 12/24-column geometry, row membership, and desktop layout when presenting mobile.
- Kiosk retains toolbar/variables/time/refresh/exit while hiding edit/actions and the global shell.
- Firing/recovery follows transitions; no_data/error is not recovery; preview never notifies. The scheduler always runs; pause is per rule. Do not reintroduce global scheduler or domain/network environment switches.
- Notification cursors remain bigint strings, streams recheck authentication, and streams clean up on logout.
- Alert pop-ups default on and persist per account. Turning them off stops alert pop-ups and their sound; inbox updates and other notifications remain active.
- Prefer Nuxt UI and semantic tokens. Toasts require a title and useful description, without progress. Do not add UAlert.
- Do not restore Playground, Grafana ID import, stars/sharing, dashboard tags, per-resource grants, or notification read tracking without an explicit new feature request.
- Use English for documentation, source UI/notification copy, examples, and comments. Keep English and Indonesian application catalogs aligned when changing UI copy, and regenerate the application-message lookup. Preserve proper names, public/persisted identifiers, and user-authored content.

## Agent workflow

Inspect status/diffs first. Search and read relevant source; do not infer behavior from class names or old audit reports. Make the smallest complete change, including service/UI/schema/docs as needed. Do not rewrite unrelated domains for a copy edit.

Do not read or print `.env` to find example credentials. Do not run integration/live browser tests against production databases. Simulations that create real rules or send email require test sources and email recipients or explicit user instructions. Do not push/deploy/reset/drop data without authorization.

Run appropriate lint/type/unit and targeted checks. Report actual passes, skips, failures, and unverified limits. Reproduce bugs using representative fixtures without copying confidential data.

For documentation work, follow [documentation maintenance](../development/documentation.md). Screenshots must use synthetic fixture data, remain readable on desktop/mobile, and ship as local bundled assets. Never publish MFA enrollment material or real credentials.

When schemas/source change, update related guides/API/contracts/examples, run `bun run docs:check`, and regenerate with `bun run audit:architecture --inventory`. Never invent features, Grafana compatibility guarantees, or test results. Static reachability is not proof of complete runtime correctness.
