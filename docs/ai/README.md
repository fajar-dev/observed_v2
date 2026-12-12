# AI agent development handbook

This handbook lets any repository-capable coding assistant continue Observed development without relying on a particular vendor, IDE, account, conversation history, or hosted tool. Documentation is project context, not permission to perform every operation it describes. The current user's request defines the task.

## Start here in a new session

1. Read the root [AGENTS.md](../../AGENTS.md). If your tool does not discover that filename automatically, open it manually. Do not create competing instruction copies for individual assistant products.
2. Establish the requested outcome, constraints, and authorization. Separate a question from an implementation request; distinguish implementation from permission to publish, reset data, contact external services, or send notifications.
3. Run `git status --short` and inspect the current branch and relevant diffs. Existing uncommitted work belongs to the user; do not reset, clean, stash, overwrite, or publish it merely to obtain a clean checkout.
4. Read [product purpose](../introduction.md), [architecture](../architecture/overview.md), and [the feature map](project-map.md). Inspect the actual files for your task before deciding what to change.
5. Follow [engineering rules](engineering-rules.md), [implementation playbooks](implementation-playbooks.md), and [verification/debugging](verification-and-debugging.md).
6. Finish with concrete evidence and a [handoff](handoff.md) when work is incomplete or another agent must continue.

The repository is the durable source of project context. Do not assume access to an earlier assistant's memory, terminal sessions, private temporary files, browser cookies, database IDs, or connected accounts.

## Product in one page

Observed is AMTI's Structural Health Monitoring System presentation and monitoring application. It reads measurements already stored in InfluxDB, displays sensor dashboards, and evaluates configured alerts. PostgreSQL stores application accounts, configuration, dashboards, revisions, alerts, notification history and activity records. Sensor acquisition, calibration, engineering certification and automated structural damage diagnosis are outside the application.

The UI is a Nuxt SPA using Vue, Nuxt UI and the existing semantic Tailwind tokens. Nitro runs the backend with Bun. Server persistence uses typed Drizzle PostgreSQL schemas/builders. Queries support Flux and InfluxQL. A source file named after Grafana may implement supported JSON appearance conversion; it does not authorize restoring Grafana ID import or a general-purpose Grafana clone.

The public product name is **Observed**. Preserve the AMTI logo. Company text comes from the existing `APP_COMPANY` runtime configuration. Technical documentation, comments, examples and source-owned messages are English. The application has aligned English and Indonesian catalogs.

## Handbook navigation

| Article | Use it for |
| --- | --- |
| [Project and feature map](project-map.md) | Finding owners, contracts, entry points and tests |
| [Engineering rules](engineering-rules.md) | Layer boundaries, DI, types, persistence, UI and lifecycle discipline |
| [Implementation playbooks](implementation-playbooks.md) | Coordinated changes to endpoints, visualizations, queries, alerts, auth and schema |
| [Verification and debugging](verification-and-debugging.md) | Selecting checks, diagnosing failures and producing reliable evidence |
| [Handoff and task templates](handoff.md) | Resuming work without private assistant memory |
| [Runtime flows](../architecture/runtime-flows.md) | Following startup, authentication, dashboards, queries, alerts and streams |
| [API conventions](../reference/api-conventions.md) | Collections, options, errors, streaming and compatibility |
| [Query protocol](../reference/query-protocol.md) | Exact data, sampled drawings, Protobuf, snapshots and rolling windows |
| [Isolated development environments](../development/isolated-environments.md) | Safe local databases, fixture browsers and opt-in live tests |
| [On-premises operations](../operations/on-premises.md) | Containers, proxies, storage, keys and deployment boundaries |
| [Capacity and performance](../operations/performance-and-capacity.md) | Dense sensors, refresh cost, resource budgets and profiling |
| [Release and upgrade runbook](../operations/releases-and-upgrades.md) | Authorized publication, migration checks and recovery |

For end-user behavior, start with the [illustrated manual](../guides/user-manual.md). The [documentation index](../README.md) lists the complete knowledge base.

## Non-negotiable project behavior

| Area | Preserve |
| --- | --- |
| Access | Admin administers; Editor writes dashboards/alerts; Viewer reads. All signed-in accounts can query all sources and see all monitoring history. Connection/account administration remains Admin-only. |
| Authentication | Optional server-only `x-api-key` resource access uses External System after initial setup, without a user/session; personal auth endpoints remain session-only. Preserve one-time setup, revocation, rotating refresh tokens, ten-minute access tokens, optional per-account MFA, explicit provider linking, and no absolute session-age deadline. |
| Secret handling | Saved connection/provider/MFA material stays encrypted or hashed as designed. Never expose it through collections, logs, screenshots, examples or commits. |
| Dashboard persistence | Stable IDs, revisions, optimistic concurrency, row membership and desktop geometry survive editing/import. Mobile presentation must not overwrite desktop coordinates. |
| Query fidelity | Do not silently change authored query text, aggregate function, explicit interval, filters or limits. Drawing samples are not replacement measurement values. |
| Realtime | Completed charts survive refresh. Rolling boundaries are repaired; manual and automatic draws match at identical time bounds. Source polling is not an InfluxDB push subscription. |
| Notifications | Shared history and realtime events; bigint cursors are strings. There is no read-state table or acknowledgement endpoint. Pop-ups/sound are presentation preferences. |
| Alerts | Evaluation and in-app transitions are atomic. `error`/`no_data` do not imply recovery. External delivery has separate per-destination receipts/retries. Preview must not notify. |
| Operations | No active-database destructive tests, unsolicited real notifications, secret inspection, or publishing without task authorization. |

Do not restore removed Playground, stars/sharing, dashboard tags, per-resource grants, source ACLs, Grafana ID import, notification read tracking or a dedicated display-session model without an explicit product request.

## Sources of truth and contradictions

Use this order when establishing current behavior:

1. The user's current instructions and applicable repository rules.
2. Runtime shared schemas, authorization policies, services, adapters and their composition.
3. Tests that exercise that behavior, checked against current code rather than assumed to be correct forever.
4. Generated OpenAPI/inventory and maintained technical guides.
5. Changelog entries as historical evidence, not a current implementation specification.

If code and documentation disagree, reproduce the behavior and state the discrepancy. Do not quietly weaken an invariant to make an old test pass. Fix obsolete assertions when the product intentionally changed, or fix the implementation when it violates the current contract. Do not guess missing deployment facts or manufacture successful test results.

## A task is complete when

- The requested behavior is implemented at its proper ownership boundary.
- Contracts, authorization, persistence, UI and translations agree where affected.
- Cancellation, stale results, partial failure, empty data and responsive behavior are covered as appropriate.
- Relevant checks actually pass, or specific blocked/skipped checks are clearly reported.
- Docs/examples and the generated source inventory are updated when needed.
- The diff excludes secrets, unrelated work, generated build output and abandoned implementations.
- Any requested publishing workflow is completed and verified; otherwise the work remains local.

Do not equate lint, static reachability, or one screenshot with proof that every runtime scenario works. Production hardware benchmarks and a 24/7 soak are separate evidence.
