# Changelog

This log records notable application changes. Dates use the project maintainer's local calendar. Unreleased entries describe development work and do not imply a tagged release.

## Unreleased — 2026-12-03

Tracking issue: [#1 — Application architecture and UI rewrite](https://github.com/fajar-dev/observed_v2/issues/1).

### Changed

- Reorganized reusable frontend components, composables, HTTP adapters, and helpers under `app/shared`. Data sources and SMTP accounts now own their feature modules, while Configuration composes their navigation.
- Split authentication persistence into account, session, identity, and attempt adapters. Moved OAuth orchestration into an injected application service and kept HTTP callbacks focused on cookies, sessions, and redirects.
- Moved dashboard and alert persistence ports and adapters into their feature folders, narrowed resource-store capabilities, and retained dependency composition in `server/bootstrap`.
- Separated query formatting, field appearance, and time-series transformations. Reused cancellation-aware request coordination for query batches, alert previews, and source connection tests.
- Replaced the historical development migration chain with a complete schema baseline organized by identity, resources, access, and notifications.
- Standardized application layout, tables, toolbars, forms, pagination, and navigation around Nuxt UI and semantic Tailwind utilities. Removed redundant layout wrappers and custom styling.
- Refined the desktop sidebar, compact rail, account menu, search, appearance controls, and Documentation link. Mobile retains header utilities, full-width content, and bottom navigation.
- Unified page-description typography, reduced corner radii and shadows, improved form-field contrast, added primary-blue gradients to Overview summary cards, and darkened dark-mode content surfaces.
- Updated architecture, installation, UI, testing, and troubleshooting guides, regenerated the source inventory, and refreshed synthetic documentation screenshots.

### Fixed

- Prevented superseded query responses, alert previews, and connection tests from replacing newer results or errors. Editing or deleting a source invalidates its connection test.
- Validated OAuth flow state, provider, expiry, and the original linking session before issuing credentials or binding an identity.
- Corrected a Tailwind token collision that could collapse full-width containers, and registered semantic scales with Nuxt UI's class merger so component overrides replace defaults consistently.
- Corrected mobile toolbar wrapping for long dashboard titles and kiosk controls, and preserved full-width Overview list rows.
- Replaced obsolete browser style selectors with semantic roles/data hooks and waited for sidebar transitions before measuring the collapsed rail.

### Installation requirement

Use a fresh application database for the new schema baseline. Historical development schemas are not an upgrade contract. Schema initialization does not erase existing data, and the rewrite did not reset an active installation. See [local installation](installation/local.md) and [database schema](architecture/database.md).

### Verification

The rewrite passed 150 unit tests and six PostgreSQL integration tests. Browser coverage includes desktop/mobile fixtures, targeted regression reruns, and isolated live permissions, MFA, source/SMTP forms, JSON import, firing/recovery, inbox receipts, and logging checks. Formatting, lint, type checking, documentation/OpenAPI validation, architecture checks, production build, and release-output verification completed successfully.

The dependency advisory audit reported no vulnerabilities among 974 checked packages. Integration and live-flow tests used disposable databases, simulated metrics, and local SMTP capture. Real OAuth providers and customer InfluxDB/SMTP services were not exercised. See the [quality audit](development/quality-audit.md) for details and limits.
