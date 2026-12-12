# Maintaining documentation and screenshots

Agent-facing documentation is maintained in the [tool-neutral handbook](../ai/README.md). Keep its source map and playbooks aligned with implementation; use [handoff templates](../ai/handoff.md) for secret-free continuation rather than copying private chat history into public docs.

Documentation is part of the shipped product. User guides explain tasks and visible behavior; technical references explain implementation and operating limits. Keep those reading paths distinct and link between them when needed.

## Article structure

Start with the task and prerequisites. Use the exact visible control labels, numbered steps for workflows, field tables for choices, and a clear explanation of what Save, Apply, Cancel, and Preview do. Include likely empty/error states and the next useful troubleshooting step. Explain permissions where they change available actions.

Keep user guides in plain English. Use illustrative structures, sensors, and readings rather than real installation data or prescribed engineering limits. Keep SHMS positioning consistent and distinguish sensor visualization from engineering interpretation. Keep database internals, transport limits, and API contracts in their technical references. Do not claim unsupported integrations or perfect Grafana compatibility.

The main reading paths and guide links live in [the documentation index](../README.md). Add new task guides there. Markdown documents are discovered automatically; no entry is added to the application sidebar or bottom navigation. Documentation in the desktop sidebar opens Docs in a new tab. On mobile, the book icon remains in the application header.

Docs and Swagger share the same header component, including branding, navigation, color mode, and Open Observed. Docs displays a Swagger button linking to `/swagger`; Swagger displays its own title and a Docs button linking back to `/docs`. It uses an icon on mobile to keep the header compact, with the same accessible label at every screen size.

## Screenshots

Screenshots are stored in `docs/assets/screenshots` and referenced from guide Markdown using paths such as `../assets/screenshots/panel-editor.png`. The documentation renderer resolves only bundled image assets, so images work in a built installation without fetching them from GitHub or a separate image service. Readers can select an image to open its full-resolution local asset in a new tab. Relative paths also work when reading the repository's Markdown.

The screenshot capture script uses synthetic application API responses. It does not connect to a real data source, configure real accounts, send email, or expose authenticator setup material. Screenshot captions identify demonstration data. The images illustrate interface placement rather than proving live source connectivity.

With a local QA server running the current application:

```sh
BROWSER_BASE_URL=http://127.0.0.1:3000 node tooling/docs/screenshots.mjs
```

Pass screenshot names after the script to update only selected files, for example `node tooling/docs/screenshots.mjs activity-log activity-details`. The full fixture workflow still runs.

The host needs development dependencies and Chrome, or `BROWSER_EXECUTABLE` pointing to a compatible Chromium browser. Use a local QA server. Application API calls are intercepted in the browser and unexpected calls fail the capture, so extend fixtures deliberately when a feature changes. Review each generated image visually before committing it. Do not capture an active customer's session or use real credentials to make screenshots realistic.

The [complete user manual](../guides/user-manual.md), [dashboard design guide](../guides/dashboard-design.md), and [daily monitoring guide](../guides/daily-monitoring.md) form the full end-user reading path.

Screenshots cover sign-in, Query inspector, dashboard Appearance/Variables, sensor-map editing, kiosk, Overview, the dashboard library and mobile view, panel/alert editors, the date/time picker, notification inbox, Profile, Users/roles, data sources, Alert Hooks, and JSON import. Re-capture the affected images when their layout or control labels change. Avoid secrets, real recipient addresses, TOTP QR codes, setup keys, recovery codes, or private query text in any published image.

## Built documentation checks

Navigation loads only article metadata. The build plugin in `tooling/docs/metadata-plugin.ts` extracts titles, descriptions and format; article bodies are separate lazy imports. `DocumentationRepository` caches selected articles and loads full-text search in batches of four, stopping subsequent batches when the search changes or its component unmounts. Keep text out of the eager navigation bundle and preserve body search when adding formats or navigation features.

1. Run `bun run docs:check` for local links, JSON examples, environment templates, and API catalog coverage.
2. Run type/unit checks after changing the renderer or asset resolution.
3. Build the application so Markdown and image assets are bundled.
4. Run the documentation browser suite against the built QA server on desktop and mobile.
5. Verify that screenshot images load locally, preserve their aspect ratio, and stay within the article width.
6. Verify direct article links, search, navigation, heading links, code copying, and the independent documentation shell.
7. Regenerate the architecture inventory when source files change.

Never treat a successful Markdown link check as proof that images render in the browser or that UI instructions match the current implementation. Inspect representative pages and their screenshots.

## Reading order and panel guides

The shared navigation order is defined in `app/features/documentation/domain/navigation.ts`. It drives the desktop/mobile navigation and previous/next article links. Keep introductory guides before dashboard workflows, group the separate panel guides together, and place deployment/developer references afterward. Update this manifest and the documentation index when adding a guide. Unknown documents remain discoverable through their folder group and an alphabetical fallback; JSON examples stay linked from reference pages.

Panel-specific guides live in `docs/guides/panels/`, one Markdown file per visualization, with separate image-plan and OpenStreetMap sensor-map guides. Each includes a result screenshot, an editor screenshot, supported controls, worked examples, troubleshooting and save checks. Use synthetic readings and approved example assets for screenshots.

## Authentication screenshots

Run `BROWSER_BASE_URL=http://127.0.0.1:3222 node tooling/docs/authentication-screenshots.mjs` against a local QA build to capture the overview, four fixed-provider forms, expanded OIDC claims and SAML request signing. Pass selected image basenames to limit writes. All application API responses are synthetic; configuration saves are rejected. Private inputs remain empty, public identifiers use example domains, and finite entry animations are completed before capture. Provider console instructions link to official documentation rather than fabricated external-console screenshots. Review all generated images before publication.
