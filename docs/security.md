# Security and trust boundaries

## Authentication

Passwords use scrypt hashes. HS256 access JWTs last 10 minutes and bind to sessions; each user-session request checks current database account/session state. The signing key is derived from the application key with usage separation. Random refresh tokens are stored as SHA-256 hashes, rotate on refresh, and revoke their session on replay. Sessions have no absolute lifetime or inactivity timeout. Access JWT expiry remains enforced; successful refresh rotates both tokens. Server sessions remain valid until sign-out, revocation, replay detection, or an account/security change invalidates them. Local password sign-in defaults to non-persistent browser-session cookies; Remember me opts into persistent cookies with a one-year refresh-cookie expiry renewed at every successful rotation, subject to browser storage limits. The preference is stored on the database session and MFA challenge, retained on refresh, and cannot be selected by the MFA verification payload. Session-cookie removal depends on browser shutdown/session-restore behavior; it is not server-side revocation. Existing sessions and provider/setup sign-in persistence are preserved.

Session cookies use HttpOnly, SameSite Lax, and Secure for HTTPS request URLs. Browser-binding cookies for HTTPS SAML POST callbacks use SameSite=None and Secure. Refresh cookies are restricted to the authentication path. Browsers do not store tokens in localStorage. Sign-out, revocation, and account disabling revoke database sessions rather than merely clearing UI state. Authentication throttles are persisted in PostgreSQL.

First-administrator bootstrap is one-time and uses a durable database marker. OIDC verifies PKCE/state/nonce/issuer/audience and provider identity; accounts are never silently linked by matching email.

## Optional authenticator MFA

MFA is opt-in per user and applies only to email/password authentication. Provider sign-ins use OIDC or signed SAML verification and use provider-managed MFA. Password success for an enrolled user returns a five-minute opaque challenge, without creating a session, JWT, or refresh cookie. Challenge hashes bind to the account's password hash and MFA revision; completion consumes the challenge once before issuing a guarded session. Password and MFA changes cannot race into an unverified local session.

Authenticator secrets are AES-GCM encrypted, including ten-minute pending enrollments. Six-digit SHA-1 TOTP uses thirty-second periods with a one-period clock tolerance and monotonic replay prevention. Ten random recovery codes contain eighty bits of entropy each; only user-scoped SHA-256 hashes are stored. Proof consumption and recovery-code replacement run under database account locks. Recovery codes are returned only at activation or regeneration, never by status/list endpoints. Management requires the current password; disabling or regenerating also requires a current second-factor proof. MFA changes revoke other sessions and pending challenges.

Password, account/challenge, verification, and management throttles apply. MFA has no enforcement setting, administrator toggle, or environment requirement. The Users API exposes only the enabled flag; profile endpoints operate on the current principal. Preserve the encryption key and database backups. Lost authenticators and exhausted/lost recovery codes do not introduce a password-only bypass.

## Authorization

Middleware authenticates each request and enforces the role matrix. Every signed-in role reads all monitoring content; Admin and Editor can manage any dashboard or alert, without ownership restrictions. Frontend route guards are not the access boundary.

All signed-in users may query all sources. This does not isolate raw metric data between tenants. Administrators control source URLs and credentials. Private network connectivity is intentional; no source network sandbox is provided. Limit administrator access and egress according to installation needs.

The per-user alert pop-up preference controls client pop-ups and their notification sound. It does not grant access, change account roles, stop event persistence/streaming, or suppress email delivery. Only the authenticated principal can change their own preference.

## Secrets and transport

InfluxDB credentials, SMTP passwords, Telegram bot tokens and authenticator secrets use the application credential vault with AES-256-GCM. APIs never return saved plaintext. Secure database backups and preserve the corresponding key separately. Automatic encryption-key rotation with re-encryption is not implemented.

All request origins are accepted, including missing or `null` Origin and cross-site requests. API CORS responses allow the requesting origin and credentials; preflights do not require a session. Authentication and role checks still apply to actual requests. Forwarded host, protocol, and client-address headers are trusted without an allowlist or environment switch. Validated request bodies require `application/json`; form and plain-text payloads are rejected. JSON body limit is 2 MiB. JSON/internal InfluxDB queries default to 32 MiB, 30 seconds and 50,000 rows; bounded environment settings permit up to 128 MiB, 120 seconds and 250,000 rows. Exact protobuf streams instead use a 120-second upstream deadline and record/frame guards. The normal overview path retains exact results in an account-owned temporary store with separate per-result/process quotas; raw compatibility has a browser encoded-input budget. These are not unlimited resources. See [query protocol](reference/query-protocol.md). Other remote calls retain an 8 MiB response limit and 12-second timeout. Remote redirects are rejected.

Responses include anti-framing, MIME-sniffing, base/object restrictions, referrer, and unused-browser-permission headers. These headers are defense in depth, not a complete script CSP or CSRF boundary. Credentialed access from every Origin and unconditional forwarded-header trust remain explicit, unresolved deployment risks; SameSite=Lax does not isolate sibling origins on the same site. See the [security review](development/security-review.md) for retained risks and verification limits.

Parameterized SQL and Zod validation constrain inputs. InfluxQL has an additional read-only check, but read-only InfluxDB tokens remain the actual privilege boundary. Do not assume the application filter covers every Flux capability.

## Operations

Supply the public host/scheme in forwarded headers, provide HTTPS through the deployment infrastructure, use least-privilege database/provider/SMTP credentials, and keep private backups. Never print secrets or export dashboards containing tokens inside queries.

Security changes need direct-request tests for roles, revoked sessions, expired credentials, and stream reconnects. See the [access matrix](guides/users-and-roles.md) and [testing guide](development/testing.md).

## Release output and code visibility

Production builds explicitly disable client and server source maps and enable Vite frontend and Nitro backend minification. `bun run build` then runs `tooling/release/prepare-output.mjs`, which removes any map files and trailing source-map debug comments copied with dependencies. It preserves executable code and license notices. The build fails if the subsequent output verification finds map artifacts or debug directives. `bun run verify:output` repeats the read-only check on an existing `.output` folder.

Minification reduces readability; it does not encrypt JavaScript or prevent extraction. Frontend assets remain accessible to the browser. Original repository source is maintained for development; source-level debugging of release stack traces is reduced because source maps are not distributed. Use the release commit and server logs when investigating production issues.

## Built-in documentation

The `/docs` route is public and uses a separate documentation layout without application navigation. Documentation pages do not initialize authentication, load private application collections, or open notification streams. Application screens and API endpoints retain their existing authentication and permission requirements. Markdown and JSON guides are compiled into browser assets, so this is documentation rather than a private content store. Never place credentials, tokens, or deployment secrets in documentation. The renderer restricts Markdown elements and unsafe attributes, and links resolve against a known catalog rather than arbitrary filesystem paths.

## Federated provider configuration

Only Admin can read redacted or write encrypted provider settings. Exactly four providers exist. `APP_URL`, rather than request Host headers, determines SSO callback origins. OIDC requires code/PKCE/state/nonce/signature/issuer/audience verification; Google requires verified email and Microsoft one tenant. SAML requires initiated browser-bound flows, signed response/assertion, expected audience/issuer/recipient and one-use request/assertion state in PostgreSQL. Settings changes invalidate pending flows. Identity namespaces separate replacement issuers/clients from existing links. Provider identities never auto-link by email or supply administrator roles. Provider disablement blocks new authentication; normal session revocation remains a separate operation.

## External integration credentials

`APP_API_KEY` enables a single server-side administrative integration identity after initial setup. It is verified through fixed-length SHA-256 digests and a constant-time digest comparison. Blank disables key access; supplied invalid headers fail closed rather than falling back to a session. The key is not a user, does not receive cookies/JWTs/refresh credentials, cannot access personal `/api/auth` endpoints and does not bypass last-administrator or resource invariants. Activity mutations retain an External System snapshot without a user foreign key. Operational logging redacts API-key field/text patterns and does not capture request headers.

Treat this as an administrative server credential. Keep it in private runtime configuration, use HTTPS and rotate/disable it by updating the setting and restarting. It is independent of account revocation/MFA and has no automatic expiry. Clients sharing the key share integration permissions and the private query-snapshot namespace. Existing CORS and forwarded-header policies are unchanged.

## JSON error diagnostics

All application JSON errors include `error.stack` with at most twenty sanitized call frames. Raw exception messages, cause chains, credentials and request payloads are excluded from that field. Top-level `message` uses a safe operation/status description; validation details may appear in `error.message`. Stack locations remain visible diagnostics and may change between release builds.
