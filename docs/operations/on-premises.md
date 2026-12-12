# On-premises and container deployment

Observed can run as a compiled Bun application connected to external PostgreSQL and InfluxDB. This runbook describes the deployment responsibilities around that artifact. The repository does not currently ship a production Dockerfile/Compose stack or a managed container registry image; templates here are operator-adapted examples, not a claim of a tested turnkey distribution.

Read [security](../security.md), [environment settings](../settings/environment.md), [release/upgrade procedure](releases-and-upgrades.md) and [capacity planning](performance-and-capacity.md) before exposing an installation.

## Deployment components

| Component | Durable content / responsibility |
| --- | --- |
| Bun application | `.output` server/public assets; scheduler, API, UI, docs and streams |
| PostgreSQL | Accounts, sessions, configuration, dashboards/revisions, rules, notifications and activity |
| InfluxDB | Sensor measurements; independent acquisition/retention/backup policy |
| TLS/reverse proxy | Canonical public URL, trusted forwarded headers, HTTPS and streaming behavior |
| Secret management | Database/provider credentials and the matching application encryption/signing key |
| Temporary storage | Private exact query snapshots; bounded and disposable, but potentially sensitive |
| Optional log volume/collector | Private operational JSON lines and retention |
| Email/Telegram providers | Optional external alert delivery; receiver policy is installation-owned |

A container image does not contain or replace the live PostgreSQL/InfluxDB backup. The application does not create sensor measurements or calibrate devices.

## Build an artifact safely

1. Select the reviewed commit and the Bun version declared in `package.json`.
2. Build from source without operator `.env` files, private dumps, keys or logs in the build context.
3. Install with the frozen lockfile, apply the pinned compatibility patch and run `bun run build`.
4. Run `bun run verify:output`. This checks source-map/debug artifact rules and required release output; it is not source-code encryption.
5. Promote the same immutable artifact/image digest that was tested. Do not rebuild a different dependency tree on the client server and call it the same release.

Illustrative Dockerfile, assuming an approved Bun image and numeric runtime UID/GID compatible with your environment:

```dockerfile
ARG BUN_IMAGE
FROM ${BUN_IMAGE} AS build
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile
RUN bun run build

FROM ${BUN_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=1000:1000 /app/.output ./.output
COPY --from=build --chown=1000:1000 /app/LICENSE ./LICENSE
USER 1000:1000
EXPOSE 3000
CMD ["bun", ".output/server/index.mjs"]
```

Supply `BUN_IMAGE` as an operator-approved, verified image reference, preferably a pinned digest compatible with the repository's Bun version. Adapt runtime UID/GID and base-image requirements; this document does not validate a particular registry tag or operating-system image.

At minimum, a companion `.dockerignore` for that example should exclude:

```text
.git
node_modules
.nuxt
.output
.env
.env.*
logs
backups
*.dump
*.sql.gz
```

Inspect additional local files before building. Ignoring conventional names cannot prove that a differently named secret is absent. Never pass runtime secrets through Docker build arguments, image ENV layers, source files or published logs. The template is documentation; adding deployment assets to the repository is a separate implementation task.

## Runtime configuration and storage

Provide `DATABASE_URL` and a base64 `OBSERVE_SECRET_KEY` decoding to exactly 32 bytes through the deployment's private runtime configuration. Preserve the same key for the lifetime of its encrypted records. Set `APP_COMPANY` and `OBSERVE_TIMEZONE` deliberately. Enable OAuth/delivery only after their providers are configured correctly.

The built server reads its process environment. Do not assume copying `.env` next to `.output` loads it automatically. An operator-managed env file may be passed by the container runner, but must stay outside the image/repository and have restricted host permissions.

Use the configured listener settings consistently; inherited `NITRO_PORT` can override `PORT`. Publish the application port only to the intended private interface/proxy. Do not expose PostgreSQL directly simply because the application is containerized.

Provision writable private temporary storage. The runtime uses the platform temporary-directory setting; an operator may set `TMPDIR` to a dedicated writable mount. Align mount ownership with the non-root runtime UID, allow private subdirectories/files, and budget capacity for the process's exact query store. Never mount query snapshots under `.output/public` or another web-served directory.

A read-only root filesystem is feasible only if required temporary/log locations remain writable and the selected image/runtime has been tested that way. Optional file logging needs its own writable directory when enabled. Keep secrets/backups and query cache storage separate.

A tmpfs mount uses RAM. Named/bind volumes can survive restarts and retain orphan temporary files after a crash. Establish a private, installation-owned cleanup policy that does not remove files used by another live process. Do not indiscriminately clean every `observed-*` directory on a shared host.

## Proxy and TLS requirements

The current application accepts all request origins and trusts forwarded host/protocol/client-address headers. Those are retained product/security characteristics, not a deployment allowlist. Restrict exposure at the network/proxy and overwrite forwarded headers from trusted deployment facts. Do not forward arbitrary client-supplied headers as authoritative.

Set `APP_URL` to the canonical public origin and forward the correct scheme for secure session cookies. Register exact `/api/auth/sso/:provider/callback` paths with enabled providers. Recheck cookie behavior after HTTP-to-HTTPS changes.

Streaming queries and notification SSE require buffering/timeout handling distinct from ordinary JSON. Illustrative Nginx location fragments inside an already configured trusted TLS server:

```nginx
location /api/queries {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_buffering off;
    proxy_read_timeout 180s;
}

location /api/notifications/stream {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_buffering off;
    proxy_read_timeout 180s;
}
```

Configure the rest of the application/static routes and certificates separately. If another load balancer terminates TLS first, `$scheme` on the inner proxy may be HTTP; derive the public scheme from a verified trusted boundary instead. Verify the deployed chain rather than copying a fragment blindly. Preserve response content types, no-store policies, gzip negotiation and disconnect propagation. Do not cache authenticated API responses in a shared CDN/proxy cache.

## Readiness, first setup and startup effects

`GET /health` checks PostgreSQL readiness and migration status, returning 200/503. It does not test every InfluxDB, SMTP or identity provider, and can trigger schema initialization. Use an explicit bounded probe interval; do not mistake repeated readiness failure for permission to reset the schema.

Before first exposure, ensure the intended operator completes one-time administrator setup. There is no default account or setup token. Once complete, startup does not reopen setup after restart or account deletion. Verify account recovery/backup policy rather than planning to remove the setup marker.

The scheduler runs whenever the process runs, even if no browser is open. A restored verification database may contain enabled rules and live recipients. Pause restored rules in the isolated copy before starting its application, as described in [backup and recovery](backup-and-recovery.md).

## Multi-replica and restart behavior

Sessions and monitoring configuration are PostgreSQL-backed, but exact query snapshots and small caches are process-local. A subsequent inspector/viewport/CSV request must reach the process that owns its snapshot, or explicitly re-execute after an unavailable-result response. No distributed query cache or shared snapshot registry is bundled.

Database rule locks coordinate scheduled evaluation. Test failover, provider retry and duplicate-notification behavior under your chosen replica topology before claiming HA guarantees. During graceful shutdown, allow active cleanup/log draining; after restart the query cache is cold and initial charts must query again.

## Acceptance checks on the installed topology

- Correct HTTPS/public URL, secure cookie behavior and provider redirects.
- Health/readiness and current migration history without data loss.
- Setup/sign-in, roles, revocation, refresh rotation and failed sign-out recovery.
- Data-source connectivity using a read-only token and explicitly selected synthetic/safe query.
- Progressive query display through the proxy, cancellation and lazy inspector/zoom/CSV.
- Relative rolling refresh, absolute fixed ranges, Default refresh Off and active zoom behavior.
- Notification reconnect/cursor handling; pop-up/sound policy after browser activation.
- Controlled delivery tests only to approved test recipients; never send real client alerts as a smoke test without authorization.
- Temporary/log storage capacity, ownership, retention, restart cleanup and representative monitor responsiveness.

Record what was actually tested. Building the application successfully is not proof that a container, reverse proxy, provider tenant or 24/7 monitor has been qualified.

## Code visibility

Production minification and removal of source maps reduce casual readability but do not prevent an operator with image/host access from extracting JavaScript. Browser assets and bundled public documentation remain readable. Keep server credentials out of the image/client bundle and use contractual/licensing and deployment controls for ownership concerns. Containerization is not a cryptographic source-protection boundary.

For administrative server-to-server integration, optionally configure private `APP_API_KEY` and forward the `x-api-key` header through the reverse proxy. Do not expose the setting as a public frontend variable or bake it into image assets. Rotate/disable with a configuration change and restart. See [external API usage](../reference/api.md#external-system-access).
