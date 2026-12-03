# Code quality and production audit

This review covers the application source, HTTP contracts, dependency composition, database adapters, and built desktop/mobile flows. It records concrete changes and reproducible checks rather than claiming that a rewrite or a successful test run proves every possible deployment correct.

## Architecture and terminology

Internal application infrastructure now consistently uses `Application` naming. Bootstrap composition, error types, the HTTP client and handler, the database schema module, the application layout, and shared layout components follow the same terminology. No compatibility aliases or parallel legacy implementations remain. Public `/api/observe` URLs, `OBSERVE_*` configuration, database identifiers, persisted resources, and the approved visual system remain compatible.

`HttpPermissionPolicy` translates routes and HTTP methods into capabilities. It depends on the `ResourceAuthorizer` port implemented by `PermissionService`, keeping transport decisions outside the resource permission service. Bootstrap injects both dependencies. Administrators retain full access; existing resources still require grants for other roles, and notifications continue to follow alert access.

The architecture checker treats declaration files as types rather than executable modules, recognizes Nitro server routes, and checks their adapter boundaries. Its inventory is generated from the source tree; it is not a manual list of files to keep in sync.

## Authentication correction

A rejected MFA management proof previously looked like an expired access session to the browser HTTP client. The client could renew, repeat the rejected request, and then sign out a user whose session was valid.

The authorization middleware now attaches a Bearer `WWW-Authenticate` challenge when the access session is missing or invalid. A failed MFA proof remains a 401 response without that session challenge. The HTTP client renews only for the explicit session challenge. Unit and browser regressions cover the rejected proof, request count, refresh behavior, and preservation of the active session.

## API documentation

The standalone `/swagger` page loads the bundled `/swagger.yml` contract. It documents all 64 application API operations and 67 schemas, including authentication, MFA, permissions, queries, dashboard imports and revisions, alerts, email accounts, notifications, and health checks. See the [API reference](../reference/api.md).

Request schemas derive from the actual validation contracts. A drift check compares the committed specification with the generator, checks handler coverage and public access policy, validates examples, and rejects unresolved references. Swagger uses local assets, disables remote validation and URL configuration overrides, and keeps entered authorization only in memory. Opening the page does not initialize the signed-in application or execute API operations.

## Dependencies and local builds

Dependency overrides and the lockfile record patched versions of node-forge, tar, and Terser. Advisory audits are point-in-time checks, not guarantees against undisclosed vulnerabilities.

Local builds embed documentation and the API specification, preserve bundled dependency attribution, and omit source maps. Run the compiled output directly with Bun when verifying build behavior.

## Verification

Run the commands in [Testing and quality checks](testing.md). The available checks cover formatting, lint, TypeScript, unit tests, documentation/specification validation, dependency audit, architecture inventory, local builds, PostgreSQL integration, and browser fixtures/live flows against isolated QA databases.

Earlier verification counts describe an earlier source revision and do not establish that this checkout passes. Report the results actually observed after each change. Static reachability cannot prove runtime correctness.

Test data and credentials must be synthetic. Use disposable PostgreSQL databases and a local SMTP capture server; no customer data or external notifications are needed.

## Verification limits and retained decisions

- Live Google and Microsoft account consent/callbacks require provider configuration and are not exercised against real providers by local fixtures.
- External customer InfluxDB and SMTP availability is outside the isolated test environment.
- The existing permissive Origin and forwarded-header policy is retained at the user's explicit request. Its risks and deployment precautions remain documented in the [security review](security-review.md).
- The build still reports the upstream Nuxt Icon development warning and large lazy vendor chunks. These messages are not hidden or treated as proof of a functional failure.
- Static reachability checks cannot prove every dynamic interaction or eliminate the need for deployment monitoring and future regression tests.
