# Observed documentation

Observed is a Structural Health Monitoring System (SHMS) for visualizing sensor readings, reviewing structural response trends, and managing monitoring alerts. These guides cover sensor dashboards, alert rules, team access, local setup, and development. The application supports English and Indonesian; technical guides use English.

## Read in the application

Open `/docs` on your Observed installation without signing in. Documentation uses its own header, guide navigation, article area, and table of contents. It lists and searches the Markdown guides from this folder with a separate documentation navigation. The Documentation link in the desktop sidebar footer or mobile header opens Docs in a new browser tab. It supports direct links such as `/docs/guides/alerts`, code copying, tables, diagrams, and local links between guides. JSON examples open as formatted code. Documentation is bundled at build time; rebuild the application after editing these files.

## Reading paths

| Audience | Start here | Continue with |
| --- | --- | --- |
| Users | [Complete illustrated user guide](guides/user-manual.md), [Introduction](introduction.md), [getting started](guides/getting-started.md) | Dashboards, panels, alerts, notifications |
| Administrators | [Local installation](installation/local.md) | Settings, accounts, permissions, operations |
| Developers | [Architecture](architecture/overview.md), [contributing](development/contributing.md) | Database, API, contracts, testing |
| AI coding agents | [Tool-neutral handbook](ai/README.md), [repository rules](../AGENTS.md) | [Feature map](ai/project-map.md), [engineering rules](ai/engineering-rules.md), [playbooks](ai/implementation-playbooks.md), [verification](ai/verification-and-debugging.md), [handoff](ai/handoff.md) |

## Introduction and installation

- [Purpose, capabilities, and limitations](introduction.md)
- [Local installation and production builds](installation/local.md)
- [Environment reference](settings/environment.md)
- [Settings: InfluxDB](settings/data-sources.md)
- [Settings: Alert Hooks](settings/alert-hooks.md)

## User guides

For a detailed panel workflow, see [Customize a panel step by step](guides/panel-editor.md), including palette inheritance, query colors and operator thresholds.

Start with the [complete illustrated user guide](guides/user-manual.md) for the full workflow. Use [Dashboard design and sensor maps](guides/dashboard-design.md) for appearance, geographic maps and image-based sensors, and [Daily monitoring and handover](guides/daily-monitoring.md) for an operator checklist.

1. [Getting started and navigation](guides/getting-started.md)
2. [Overview and dashboard library](guides/overview-and-library.md)
3. [Dashboards, rows, layouts, versions, and kiosk](guides/dashboards.md)
4. [Panels, queries, visualizations, and inspector](guides/panels-and-queries.md)
5. [Dashboard variables](guides/variables.md)
6. [JSON import and export](guides/json-import.md)
7. [Alerts](guides/alerts.md)
8. [In-app notifications](guides/notifications.md)
9. [Users, roles, and permissions](guides/users-and-roles.md)
10. [Sign-in, profile, MFA, sessions, Google, and Microsoft](guides/authentication.md)
11. [Step-by-step examples](guides/examples.md)
12. [User troubleshooting](guides/troubleshooting.md)
13. [Activity log](guides/activity-log.md)
14. [Terms and concepts](guides/glossary.md)
15. [Realtime refresh, zoom, raw precision, inspector and exports](guides/realtime-monitoring.md)

## Find the right guide

| I want to… | Read |
| --- | --- |
| Learn the application and save my first dashboard | [Getting started](guides/getting-started.md) |
| Arrange panels or make two collapsible groups | [Dashboard layouts](guides/dashboards.md) |
| Choose chart colors, units, mappings, or table fields | [Panel editor](guides/panels-and-queries.md) |
| Switch devices or sources using a filter | [Variables](guides/variables.md) |
| Bring a dashboard from another installation | [JSON import](guides/json-import.md) |
| Monitor a condition and receive alerts | [Alerts](guides/alerts.md), [Alert Hooks](settings/alert-hooks.md) |
| Read events or turn off pop-ups | [Notifications](guides/notifications.md) |
| Manage account access | [Users and roles](guides/users-and-roles.md) |
| Set up an authenticator or change my password | [Sign-in and Profile](guides/authentication.md) |
| Understand an empty panel or failed action | [User troubleshooting](guides/troubleshooting.md) |

## Developer reference

- [Architecture and request flow](architecture/overview.md)
- [Runtime flows and lifecycle ownership](architecture/runtime-flows.md)
- [Database schema](architecture/database.md)
- [HTTP API and complete endpoint catalog](reference/api.md)
- [API design and client conventions](reference/api-conventions.md)
- [Exact query protocol, snapshots and Workers](reference/query-protocol.md)
- [Query languages and variable behavior](reference/query-behavior.md)
- [Data contracts, input limits, and examples](reference/data-contracts.md)
- [Branding and UI system](reference/branding-and-ui.md)
- [Generated source inventory](reference/source-inventory.json)
- [Dashboard example](examples/dashboard.json), [query](examples/query.json), [alert](examples/alert-rule.json), [user account](examples/user.json)

## Operations and development

- [Changelog](CHANGELOG.md)
- [Local runtime and health](operations/deployment.md)
- [On-premises and container deployment](operations/on-premises.md)
- [Sensor-query performance and capacity](operations/performance-and-capacity.md)
- [Release, upgrade and rollback runbook](operations/releases-and-upgrades.md)
- [Daily file logging and collection](operations/logging.md)
- [Backup and recovery](operations/backup-and-recovery.md)
- [Troubleshooting](operations/troubleshooting.md)
- [Security and trust boundaries](security.md)
- [Security review and retained risks](development/security-review.md)
- [Contribution workflow](development/contributing.md)
- [Testing and quality checks](development/testing.md)
- [Isolated development/test environments](development/isolated-environments.md)
- [Code quality and production audit](development/quality-audit.md)
- [Maintaining documentation and screenshots](development/documentation.md)
- [Localization](development/localization.md)
- [Extending the application](development/extension-guide.md)
- [AI agent handbook](ai/README.md)
- [Agent source/feature map](ai/project-map.md)
- [Agent engineering rules](ai/engineering-rules.md)
- [Implementation playbooks](ai/implementation-playbooks.md)
- [Verification and debugging](ai/verification-and-debugging.md)
- [Secret-free handoff templates](ai/handoff.md)

## Maintaining documentation

Update the relevant guides, contracts, and examples whenever behavior changes. Run `bun run docs:check` to validate local links, JSON examples against schemas, environment templates, and endpoint coverage. Regenerate the inventory with `bun run audit:architecture --inventory`. Test results apply to the revision and environment tested; they do not guarantee compatibility with every deployment or Grafana dashboard.

## License

Observed is licensed under the [MIT License](../LICENSE). The standard LICENSE retains AMTI copyright and is included in distributions. Third-party attribution remains in bundled code.
