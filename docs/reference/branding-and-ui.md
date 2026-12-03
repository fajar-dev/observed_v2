# Branding and UI system

## Identity

The product name is **Observed**. Describe it in documentation as a custom dashboard application for InfluxDB time-series data, with threshold/no-data alerts, email delivery through SMTP, and in-app notifications. Keep user guides focused on everyday tasks in plain language. Put technology names, protocols, storage details, and implementation behavior in developer or administrator references when needed for setup or troubleshooting. Avoid limiting the documentation to a specific industry, profession, or type of asset. Use general examples such as application metrics, request rates, response times, and service availability. Keep the AMTI logo; documentation changes do not alter the application UI or metadata.

Identity is centralized in [product.ts](../../shared/config/product.ts). Global metadata lives in [nuxt.config.ts](../../nuxt.config.ts); pages use the SEO helper. Observed is a private console with `noindex, nofollow`, not a public landing page.

Write documentation, UI text, notifications, examples, and code comments in English. Date and number display uses an explicit English locale. Do not translate proper names, public identifiers, or user-authored resource names/queries. Do not put “workspace” or old monitoring brands into UI copy, claim automatic ingestion, or advertise unimplemented features. Internal application services, errors, API clients and shell components use the Application naming convention.

## Copy conventions

Use the shared product description for default page metadata, social metadata, and the web manifest. Keep the product name **Observed** and company identity **AMTI** distinct: Observed is the application; AMTI owns its identity and logo. Keep the standard MIT LICENSE with AMTI copyright. Preserve required third-party attribution in bundled code without a separate product NOTICE file.

| Concept | Preferred wording |
| --- | --- |
| Saved monitoring condition | Alert rule; New alert rule; Edit alert rule |
| Notification event | Firing or Recovered; Normal describes the current rule state |
| Connection used for a query or alert | Data source |
| Alert reading | Current value |
| Destructive UI action | Remove; Cancel/Remove in confirmations |
| Account access | Sign in / Sign out; Sign-in methods as a section title |
| External identity association | Link Google / Link Microsoft; Linked |

Use short sentence-case labels. Use **New** for dashboards and alert rules and **Add** for users, data sources, and SMTP accounts. Errors should name the failed operation and explain the next step without claiming an action succeeded. Setup failures must not be labelled as sign-in failures. Preserve user-entered names, summaries, queries, and values verbatim; terminology changes do not rename API routes, environment variables, or stored identifiers.

## Visual rules

- Preserve the logo, sidebar, header, blue palette, white background, and fluid content container.
- Prefer Nuxt UI, shared [app.config.ts](../../app/app.config.ts), and existing primitives before custom components.
- Use component sizes `xs`, `sm`, `md`, `lg`, `xl`. Use semantic spacing/dimension tokens from [tokens.css](../../app/assets/styles/tokens.css), not per-page numeric/arbitrary utilities.
- Toolbars/filters/actions usually use `sm`; form fields use `md`. Inputs/selects/textareas that require values have labels, meaningful placeholders, and validation messages.
- Horizontal tabs use the underlined link variant. Action menus use vertical ellipsis icons and right alignment.
- Regular dialogs have a title without a subtitle or header/footer separators. Use compact shared padding. Modals/slideover overlays have a light tint and subtle blur. Fullscreen editors retain their editing structure.
- Use the shared toast helper with a short title and description explaining the outcome or next step; both are required by its contract. The optional-MFA sign-in reminder is persistent, has no close icon, and uses Remind me later and Activate MFA actions; other toasts retain their normal timeout and close button. Saving configuration must not claim a successful connection test. Do not use progress/loading toasts, `UAlert`, or parallel inline error banners for flows already using toasts.
- Keep empty states concise and provide a CTA when the role can create resources. Avoid repetitive footer counts and long explanatory paragraphs.

Typography uses Inter for body/forms, Manrope for headings/metrics, and JetBrains Mono for queries/code. Follow the weight hierarchy rather than making every label bold. Charts need room for axes/legends; wide tables scroll locally without page overflow.

## UI verification

Check desktop/mobile, long titles, many series, wide tables, empty states, restricted roles, keyboard focus, dialog closing, and kiosk. Make shared style changes in tokens/component configuration instead of per-view overrides. Semantic UI lint rules live in [semantic-ui.mjs](../../tooling/eslint/semantic-ui.mjs).

## Delete confirmations

Delete confirmations share one compact, centered layout with a small red trash icon, a short resource-specific heading such as “Remove dashboard?” above the resource name, and equally sized Cancel/Remove buttons. Long names wrap to at most two lines and remain available in the title and accessible dialog name. The resource name uses muted text, and explanatory sections are omitted. They are visually distinct from form dialogs. Panel removal uses the same component and Remove action; removal is persisted when the dashboard is saved. Loading locks dismissal; request failures appear through the existing toast system.

Lucide icons are served by the bundled application icon endpoint, including dynamic icons. Rendering does not depend on the public Iconify service.

Dashboard panel action menus use the same vertical ellipsis button anchored to the top-right corner, with space reserved so titles cannot overlap the controls.

In view mode the panel menu is revealed on card hover, keyboard focus, or while its dropdown is open. Edit mode keeps the menu visible. Touch devices without hover keep an accessible visible trigger. Kiosk hides panel menus.

## Alert emails

Email uses a shared [template](../../server/features/alerts/application/alert-email-template.ts) for firing, recovery, and examples. Keep the white background, Observed blue, compact typography, and consistent spacing. Status labels use the application's red/green palette and remain understandable without color. Current value and threshold have equal visual weight and share a compact group up to 360 px wide; metadata aligns beneath them without a border on every row. Summary is optional. Use the AMTI logo in the header and a compact recipient/automated-message footer below the card. Omit decorative banners, shadows, and oversized headings.

Use inline styles and layout tables because email clients cannot run Nuxt UI or load the application's CSS. Font stacks start with Inter/Manrope and include Arial/Helvetica fallbacks; the email requests only the configured AMTI logo image, with alternative text when blocked, and does not request external fonts or scripts. The card and footer are centered with a shared maximum width of 640 px and shrink to fit narrow panes, retaining a narrow outer gutter. The template fits narrow email panes and wraps long titles, sources, and values. Browser previews verify layout, but do not establish pixel-identical rendering in every email client.

## Authentication introduction panel

The desktop sign-in and setup layout pairs the existing form with a subtle grid background and a decorative dashboard illustration: metric cards, time-series charts, and an email-alert preview. Signal strokes draw in once and selected data points animate subtly; reduced-motion preferences disable these effects. The illustration makes no live-data claims. Keep the AMTI logo, Observed identity, existing form controls, and appearance toggle. The introduction panel is hidden on smaller screens; authentication remains usable without document scrolling.

## Standalone documentation

`/docs` uses its own public `documentation` layout, separate from the application shell. Use Nuxt UI for a dedicated logo/header, guide navigation on the left, an article in the center, and an on-page outline on the right. Search belongs in the documentation sidebar; mobile navigation uses a drawer. Keep the Open Observed link in the documentation header, and keep Docs out of the application sidebar and bottom navigation. The application header includes an icon-only, circular outline Docs link matching the appearance and notification controls; it opens `/docs` in a new tab. Reuse the AMTI logo, existing color palette, typography, semantic tokens, and prose components.

## Mobile navigation and list controls

Keep the application breadcrumb visible on mobile, truncating long labels within the available header space. Bottom navigation uses the same access rules and active routes as the desktop sidebar; the header includes the appearance toggle on desktop and mobile. The sidebar defaults to collapsed and uses Nuxt UI dashboard local storage to remember its last state across reloads and browser visits. Do not add a second persistence mechanism. The sidebar footer contains only its collapse control, labelled Collapse when expanded and shown as an icon when collapsed. Kiosk hides the global header and both navigation areas.

Preserve tables on mobile, with horizontal scrolling confined to the table container. Do not convert table rows to cards. List pagination groups the visible record range and Rows per page selector on the left, with page controls on the right. The default is 25 rows, with 10, 25, 50, and 100 available. On narrow screens, the range and row selector share the first row, and page controls stay grouped in the center of the row below. Hide pagination when there are no matching records. Dashboard primary actions and time controls each fill their mobile toolbar row.

Password fields share the PasswordInput component, including independent eye toggles and accessible Show/Hide labels. Actionable toasts use shared semantic spacing between their description and buttons.
