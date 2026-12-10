# Development workflow

For a source ownership map, detailed engineering constraints and coordinated change recipes, use the [tool-neutral development handbook](../ai/README.md). Set up [isolated environments](isolated-environments.md) before database or live browser verification.

## Start a change

1. Read the [introduction](../introduction.md), [architecture](../architecture/overview.md), and [UI rules](../reference/branding-and-ui.md).
2. Complete [local installation](../installation/local.md). Do not use production data for development or testing.
3. Inspect `git status`, existing diffs, and the relevant schemas, ports, controllers, and services.
4. Define the intended behavior and access rules before changing components.
5. Use descriptive branch names such as `refactor/<change-name>`, `feature/<change-name>`, or `fix/<change-name>` according to the change.

## Code conventions

Use TypeScript, shared schemas/types, descriptive names, structured errors, and constructor injection for services/adapters. Keep transformations/evaluators as pure functions when appropriate. Do not introduce another abstraction or generic repository when existing ports already cover the need.

Feature views orchestrate UI; composables handle state/lifecycle; server application services own business rules; handlers validate/map HTTP only. Database/HTTP infrastructure stays in adapters. Remove dead code, dependencies, and imports after a change instead of maintaining duplicate legacy paths.

Run `bun run format` to apply the shared Prettier and ESLint rules, or `bun run format:check` to check without writing. The formatter covers application/server/shared code, Vue templates and their script/style blocks, CSS, tests, tooling, root JavaScript/TypeScript configuration files. It does not rewrite Markdown, environment files, SQL strings, or release data.

Use two-space indentation, single quotes, no semicolons, and no trailing commas. Target 100-character code lines; long literal values may exceed this width. Write one variable declaration per statement, use braces for control flow, keep multi-property objects/types on separate lines, and separate methods and control-flow blocks with blank lines. Group related declarations together. Preserve text whitespace in SVG labels with a local formatter directive when necessary.

Follow repository ESLint formatting, including no trailing commas. Prefer Nuxt UI and semantic tokens. Public/persisted endpoint names, JSON fields, and SQL columns require migrations and contract updates when changed. Write comments, examples, documentation, and application-owned copy in English.

## Database and API changes

Update Zod schemas, services, repositories/schema, clients, and UI as one coherent change. Check saved-data compatibility and concurrency. Handlers continue using shared body/ID validation and principal context. Access changes require direct request tests and filtered-collection verification, not just hidden buttons.

## Before review

Run the relevant [checks](testing.md). Update affected user guides, API/environment references, and examples. Regenerate the inventory after source changes. Inspect the diff for secrets, generated builds, backups, production credentials in fixtures, and unrelated files.

Separate commits by logical change, such as domain/API, UI, tests, and documentation. Describe the resulting behavior. Do not invent test results or report skipped checks as passed. Push/deploy only when authorized by the task owner.

## Dependency installation

The project installs the official Nuxt Icon package with a tracked Bun compatibility patch for its DevTools registration. Keep `bun.lock` committed and verify dependency changes with `bun install --frozen-lockfile` and `bun run build` in a clean checkout. The minimatch override resolves to patched 11.0.10 for GHSA-3924-r96c-gp9w. The cross-spawn override resolves to the patched 7.1.x series for GHSA-ghv9-86vm-4v8m; keep the lockfile and dependency audit aligned when updating it.

The tracked patch replaces Nuxt Icon 2.6.3's deprecated `addCustomTab` call with `onDevtoolsReady` registration. Preserve `patchedDependencies` and the matching lockfile. Review the patch against upstream when updating the package; remove it only when the resolved release includes an equivalent fix. Do not edit installed dependencies by hand or suppress warnings globally.

The OpenAPI toolchain uses local Swagger UI assets and Redocly validation with telemetry disabled. Dependency overrides also select patched node-forge, tar, and Terser versions; dependency audits, build preparation, and local checks validate these toolchain updates.
