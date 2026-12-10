# Observed

Observed is a Structural Health Monitoring System (SHMS) for visualizing sensor data, reviewing structural response trends, and tracking configured sensor conditions. It provides dashboards, threshold/missing-data alerts, Email/Telegram delivery hooks, and in-app notifications. This checkout is for local development.

## Requirements

- Bun 1.4.4, as declared in `package.json`.
- Node.js compatible with the Nuxt tooling.
- A local PostgreSQL server and a dedicated application database.
- An InfluxDB source containing sensor measurements for data-dependent features.

## Start locally

```sh
bun install --frozen-lockfile
cp .env.example .env
openssl rand -base64 32
```

Configure `DATABASE_URL` and `OBSERVE_SECRET_KEY` in your private `.env`. The key must be the generated 32-byte base64 value. Preserve an existing key when encrypted credentials already exist. Follow [local installation](docs/installation/local.md) to create the PostgreSQL role and database.

```sh
bun run dev
```

Open [Observed](http://localhost:3000). Create the first administrator at `/sign-in`, then configure data sources and optional Alert Hooks through Settings. Setup runs once per application database. Connecting a source does not create sample measurements.

Use `PORT` in `.env` to choose a different local port. Restart the development process after changing environment settings. Stop it with Ctrl+C.

## Development checks

```sh
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run docs:check
bun run audit:architecture
```

Integration and live browser checks require isolated databases ending in `_test`, synthetic sources, and local email capture. See [testing](docs/development/testing.md). Never target the development application's data with destructive test fixtures.

## Check a compiled build locally

```sh
bun run build
bun --env-file=.env .output/server/index.mjs
```

The build prepares `.output` and verifies that source maps are absent. `bun run verify:output` repeats that read-only verification. The compiled server needs its environment loaded explicitly.

## Documentation

Open `/docs` for bundled guides or `/swagger` for the local API reference. Documentation is rebuilt with the application.

- [Complete illustrated user guide](docs/guides/user-manual.md)
- [Dashboard design and sensor maps](docs/guides/dashboard-design.md)
- [Daily monitoring and handover](docs/guides/daily-monitoring.md)
- [Documentation index](docs/README.md)
- [Architecture](docs/architecture/overview.md) and [runtime flows](docs/architecture/runtime-flows.md)
- [Tool-neutral AI agent handbook](docs/ai/README.md)
- [Isolated development environments](docs/development/isolated-environments.md)
- [Realtime monitoring and inspection](docs/guides/realtime-monitoring.md)
- [On-premises/container operations](docs/operations/on-premises.md)
- [Performance/capacity](docs/operations/performance-and-capacity.md) and [release runbook](docs/operations/releases-and-upgrades.md)
- [Environment settings](docs/settings/environment.md)
- [Data sources](docs/settings/data-sources.md)
- [Alert Hooks: Email and Telegram](docs/settings/alert-hooks.md)
- [Contributing](docs/development/contributing.md)
- [Security](docs/security.md)

## License

Observed is licensed under the [MIT License](LICENSE), with AMTI copyright. Third-party attribution remains in bundled code.
