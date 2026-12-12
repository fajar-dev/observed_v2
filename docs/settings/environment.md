# Environment reference

Server environment is read by [configuration.ts](../../server/bootstrap/configuration.ts), authentication modules. Never expose credentials in frontend payloads. The configured company label and display time zone are public. `OBSERVE_` is the technical configuration prefix retained for the Observed product.

## Application

| Variable | Default/behavior | Purpose |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | Canonical public application origin used for all SSO callbacks and SAML metadata; HTTPS required except localhost OIDC development |
| `APP_API_KEY` | Empty / disabled | Optional server-only key for `x-api-key` administrative resource requests after initial setup; 32–256 URL-safe characters; never returned to the browser; restart after changing or disabling it |
| `APP_COMPANY` | `AMTI` when omitted or blank | Public company label on the authentication banner; whitespace is trimmed, served through auth configuration, and rendered as plain text |
| `DATABASE_URL` | Required | Application database URL using `postgresql://` or `postgres://` |
| `OBSERVE_TIMEZONE` | `UTC` when omitted or empty | IANA display time zone shared by dashboards, date inputs, history, notifications, and alert emails, for example `Asia/Jakarta` |
| `OBSERVE_SECRET_KEY` | Required | Base64 decoding to exactly 32 bytes; credential/MFA-secret encryption and JWT signing-key derivation |
| `PORT` | `3000` | HTTP listening port for local development and the built server; set in `.env` for direct Bun runs |
| `HOST` | Runtime setting | Server listener binding address |
| `NITRO_HOST`, `NITRO_PORT` | Runtime settings | Listener settings for the compiled Bun server |
| `NODE_ENV` | Runtime/build setting | Node-compatible runtime mode |

`OBSERVE_SETUP_TOKEN` and `MONITORING_SECRET_KEY` are not used by the current implementation. Preserve the encryption key throughout the lifetime of encrypted data; changing it without migrating credentials is not a supported rotation procedure.

## Daily file logging

| Variable | Default | Purpose |
| --- | --- | --- |
| `OBSERVE_LOG_ENABLED` | `false` | Enable daily JSON files only with `true` |
| `OBSERVE_LOG_DIR` | `./logs` | Writable log directory |
| `OBSERVE_LOG_LEVEL` | `info` | Minimum level: debug, info, warn, error |
| `OBSERVE_LOG_RETENTION_DAYS` | `30` | Retain current day plus preceding days; `0` keeps all files |

Daily filenames follow `OBSERVE_TIMEZONE`; record timestamps remain UTC. Disabled logging does not create files or perform retention. See [daily file logging](../operations/logging.md) for coverage, privacy and collector configuration.

## Testing

Testing variables (`TEST_DATABASE_URL`, `BROWSER_BASE_URL`, `BROWSER_EXECUTABLE`, `NOTIFICATION_TEST_DATABASE_URL`, `ROLE_TEST_DATABASE_URL`, `COLLECTION_TEST_DATABASE_URL`, `ACTIVITY_TEST_DATABASE_URL`, `MFA_TEST_DATABASE_URL`, `AUTH_TEST_DATABASE_URL`, `PROGRESSIVE_TEST_DATABASE_URL`, `LOGGING_TEST_DIRECTORY`, `LOGGING_TEST_ENABLED`) are documented in [testing](../development/testing.md). They are not production application settings. See [isolated environments](../development/isolated-environments.md) for suite-specific safety, matching server/database configuration and setup-account requirements.

Restart the application process after changing environment values. Editing an environment password does not automatically change an initialized PostgreSQL role's password.

For example, set `PORT=4000` in `.env`, then restart the direct Bun process. The application listens on `http://localhost:4000`. An inherited `NITRO_PORT` overrides `PORT` in the built server.

## Requests and alert evaluation

Domains/TLS are handled outside the application. Every request origin is accepted. Forwarded host, protocol, and client-address headers are trusted for session-cookie attributes and authentication throttling; no origin or proxy allowlist or environment configuration is provided. The alert scheduler always runs while the server is alive. Enable/pause is configured per rule in Alerts.

## Display time zone

Set `OBSERVE_TIMEZONE=Asia/Jakarta` for WIB or leave it unset for UTC. Use an IANA identifier such as `Asia/Makassar`, `Asia/Jayapura`, or `Europe/London`. Invalid identifiers are rejected with a configuration error. Restart the Bun server and reload open browsers after changing it. This setting is read at runtime, so a rebuild is unnecessary.

All users see the same configured zone, regardless of browser or operating-system time zone. Absolute dashboard range inputs use this zone and convert to UTC for queries. Nonexistent local times during daylight saving transitions are rejected; repeated times use the earlier occurrence. Relative ranges and alert evaluation intervals retain their elapsed durations. Stored timestamps remain absolute instants; the setting does not reinterpret existing data. The explicit ISO timestamp panel unit continues to show UTC ISO timestamps.

## Query capacity

| Variable | Default | Allowed range |
| --- | --- | --- |
| `OBSERVE_QUERY_MAX_ROWS` | `50000` | 1,000–250,000 rows per query |
| `OBSERVE_QUERY_MAX_RESPONSE_MB` | `32` | 1–128 MiB per upstream query response |
| `OBSERVE_QUERY_TIMEOUT_SECONDS` | `30` | 5–120 seconds for fetching and reading the upstream response |

The application validates these values at startup. Unset or empty values use defaults. Apply them through the process environment and restart after changes. These settings govern bounded JSON/internal queries, including alerts, previews and variables. The negotiated display stream instead parses incrementally without a total row/byte prefix cap, retaining a 120-second deadline and bounded per-record/batch guards. It never changes the query interval to fit a limit. The normal overview path stores exact originals in private server temporary files: 256 MiB logical data per result, 1 GiB physical data per process, up to 64 entries and five-minute completed-result expiry. These centralized code budgets are not overridden by the JSON query environment variables. Raw protobuf compatibility separately retains up to 256 MiB encoded input per query in the browser. Larger requests can still exceed device memory or upstream execution capacity; see [streaming queries](../reference/query-behavior.md#exact-streaming-execution). Alerts reject truncated results.

Application endpoints use `/api`; the public readiness check is `/health`. Provider redirect registrations must use the `/api/auth/sso/:provider/callback` URL for this contract. A previous browser refresh cookie scoped to an older API path is not carried to the new path; signing in issues cookies for `/api/auth` without deleting accounts or monitoring data.

## Sign-in providers

Configure Google, Microsoft, one custom OIDC and one custom SAML provider in [Settings → Authentication](authentication.md). Client secrets, tenant/issuer settings, certificates and per-provider registration policy live in the database, not environment variables. Only `APP_URL` supplies the shared application address. No automatic environment-credential import runs during startup.

## External-system API key

Set `APP_API_KEY` in the installation's private runtime environment. Use a newly generated high-entropy value, for example 32 random bytes represented as 64 hexadecimal characters. Accepted characters are letters, numbers, `.`, `_`, `~` and `-`, with a length from 32 to 256. Blank disables this authentication method; malformed configured values fail startup. Do not reuse `OBSERVE_SECRET_KEY`, a user's password or a provider credential.

Restart the application after setting, replacing or clearing the value. Send it only in the `x-api-key` header; query parameters and request-body fields do not authenticate. The key is never included in auth configuration, account DTOs or browser runtime configuration. Existing user sessions and the credential-encryption key are independent of this setting.

The first administrator must complete the normal initial setup before key access becomes available. The key grants administrative resource access, including settings and account administration, while personal `/api/auth` routes require user authentication. Changes are attributed to **External System**. See [external API usage](../reference/api.md#external-system-access).
