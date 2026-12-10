# Branding and UI system

## Identity

The product name is **Observed**, a **Structural Health Monitoring System (SHMS)** for visualizing sensor data and reviewing structural response trends. Use this positioning consistently in application descriptions, sign-in copy, metadata, examples, and user guides. Keep the AMTI logo and the existing UI system. Describe actual capabilities: sensor dashboards, time-range exploration, configured threshold/missing-data alerts, notification history, and optional Email and Telegram delivery through Alert Hooks.

Use examples involving displacement, strain, vibration, tilt, and temperature, with identifiable structures and sensors. Example names and values are synthetic. Keep query languages and connection details in technical references where they help the reader. The application reads measurements already stored in InfluxDB; it does not directly acquire or calibrate sensors, diagnose damage, or independently determine structural safety. Recovery means a configured alert condition cleared, not a certification of structural condition.

Identity is centralized in [product.ts](../../shared/config/product.ts). Global metadata lives in [nuxt.config.ts](../../nuxt.config.ts); pages use the SEO helper. Observed is a private console with `noindex, nofollow`, not a public landing page.

Write source copy, documentation, server notifications, examples, and code comments in English. Application UI supports English and Indonesian through the matching localization catalogs. Application date and count formatting follows the selected UI language while retaining the configured time zone; technical metric units and query syntax stay stable. Do not translate proper names, public identifiers, or user-authored resource names/queries. Do not put “workspace” or old monitoring brands into UI copy, claim automatic ingestion, or advertise unimplemented features. Internal application services, errors, API clients and shell components use the Application naming convention.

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

Use short sentence-case labels. Use **New** for dashboards and alert rules and **Add** for users, data sources, and Alert Hooks. Errors should name the failed operation and explain the next step without claiming an action succeeded. Setup failures must not be labelled as sign-in failures. Preserve user-entered names, summaries, queries, and values verbatim; terminology changes do not rename API routes, environment variables, or stored identifiers.

## Visual rules

- Preserve the logo, sidebar, header, blue palette, white background, and fluid content container.
- Prefer Nuxt UI, shared [app.config.ts](../../app/app.config.ts), and existing primitives before custom components.
- Use component sizes `xs`, `sm`, `md`, `lg`, `xl`. Use semantic spacing/dimension tokens from [tokens.css](../../app/assets/styles/tokens.css), not per-page numeric/arbitrary utilities. Nuxt configuration registers those token names with the Nuxt UI class merger so component overrides replace default spacing, typography, and shadows consistently.
- Application pages, including Overview, share ContentToolbar. Descriptions use the body font, regular weight, normal letter spacing, and the same size and spacing below the title/action row.
- Main content uses comfortable shared gutters: wider on desktop and compact on mobile. Keep toolbar and section edges aligned, with consistent space between sections and padding inside cards.
- Toolbars/filters/actions and dashboard variable controls use `sm`; other form fields use `md`. Inputs/selects/textareas that require values have labels, meaningful placeholders, and validation messages.
- Use solid buttons for primary and destructive confirmations, soft buttons for supporting actions, and ghost buttons for icon utilities and cancellation. Fields and status badges use soft fills. Form controls use a slightly darker neutral fill to stay visible against cards, with consistent hover/focus contrast across inputs, selects, textareas, and code entry. Cards, dashboard panels, grouped lists, and overlays retain thin muted borders and subtle shadows, with white surfaces in light mode. Avoid heavy outlines on every control. Keep visible keyboard focus, validation indicators, and useful table/section separators.
- Horizontal tabs use compact, content-sized pill controls on a neutral track, with a surface-colored active tab and a faint shadow. Do not stretch a short tab list across the page. Keep icons and padding consistent in Settings, dashboard settings, panel/query editors, and the query inspector; narrow containers scroll the tab list locally. Action menus use vertical ellipsis icons and right alignment.
- Regular dialogs have a title without a subtitle or header/footer separators. Use compact shared padding. Modals/slideover overlays have a light tint and subtle blur. Fullscreen editors retain their editing structure.
- Use the shared toast helper with a short title and description explaining the outcome or next step; both are required by its contract. The optional-MFA sign-in reminder is persistent, has no close icon, and uses Remind me later and Activate MFA actions; other toasts retain their normal timeout and close button. Saving configuration must not claim a successful connection test. Do not use progress/loading toasts, `UAlert`, or parallel inline error banners for flows already using toasts.
- Overview summary cards use a faint primary-blue gradient from the bottom into the default surface, with slightly stronger tint in dark mode. Keep status meanings in labels and icons rather than changing every card to a different color.
- Keep empty states concise and provide a CTA when the role can create resources. Avoid repetitive footer counts and long explanatory paragraphs.

Typography uses Inter for body text, navigation, forms, and actions; Manrope for headings/metrics; and JetBrains Mono for queries/code. Use regular text for values, medium labels/actions, and semibold headings. Shared radius tokens progress from small details to controls, overlays/cards, and the desktop shell. Shared shadows stay shallow: cards and shell use a faint edge shadow, popovers use a small lift, and dialogs use a slightly wider shadow. Dark mode uses a charcoal page surface, darker shell, raised card surfaces, and restrained borders; primary blue remains an accent. Form controls stay distinct from both page and card surfaces, with a slightly lighter charcoal fill in dark mode. Mobile content has no shell radius or shadow. Follow the weight hierarchy rather than making every label bold. Charts need room for axes/legends; wide tables scroll locally without page overflow.

Mobile header actions use consistent neutral ghost buttons, including Appearance and Language.

The authenticated content footer displays the public `APP_COMPANY` name on the left and a semibold “Powered By AMTI” credit on the right, with AMTI linking to `https://amti.co.id` in a new tab. Use the shared small text size, muted company text, and a semibold neutral credit prefix with a primary-blue AMTI link. Omit separators and icons, match the content's horizontal padding, and let long company names wrap on mobile. The footer follows page content inside the scroll area, sits at the bottom on short pages, and remains visible in kiosk mode. Reuse the public authentication configuration; do not expose environment files to the browser.

Paired form fields use the shared `FormFieldGrid` layout: labels share a row and controls share the next row, so wrapped labels and validation/help text do not offset neighboring inputs. Keep labels visible, use full-width controls, and separate related actions with the shared gap tokens. In narrow editors, action labels wrap and buttons share the same row height instead of truncating their meaning.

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

Authentication uses a full-viewport split layout: credentials, initial setup, or MFA verification on the left and a primary-blue SHMS banner on the right. The banner retains its own margin and rounded corners, with concise sensor copy and an illustrative dashboard preview. Omit the feature-list footer and its divider. The authentication-specific AMTI logo uses the full light/dark logo on desktop and mobile, with a 52 px height token, and aligns to the far left of the form area without an adjacent wordmark or divider. Authentication omits Appearance/Language controls and retains saved browser preferences; provider options and recovery-code entry remain available. Provider buttons use the neutral soft variant with the accented semantic surface so they remain distinct from the patterned background. Short-height layouts compact the form; mobile uses a full-width form without the desktop banner. The banner eyebrow displays the public `APP_COMPANY` value without an icon; it is not translated. The sign-in heading scales up on desktop, and the description uses the shared heading text size. The banner uses a full-height architectural image at subdued opacity with a navy gradient protecting the company name and lower text. A restrained two-line SHMS title and short description sit near the bottom, followed by five compact translucent sensor cards: a Strain Gauge area trend, an Accelerometer waveform, Temperature bars, a Tilt Meter gauge, and a Laser Distance Meter illustration. Each card stacks its label, reading, and full-width chart, with one shared illustrative caption. The English title reads “Structural Health / Monitoring System”; Indonesian uses the matching localized title. Keep the photo as the visual focus, with no device mockup, miniature application shell, or oversized dashboard panels. The locally bundled generated image is decorative and does not represent a monitored site. The fixed readings are 180 µε, 0.0033 g, 28.4 °C, 0.12°, and 12.48 m and are labeled illustrative; they are not live monitoring data or a safety assessment. Readings and charts remain static, with no animation or presentation timer. Do not fetch sensor data from the sign-in page. Credential fields use the shared input styling without leading email or password icons; retain the password visibility button. The full authentication canvas uses compact primary-tinted corner gradients and a visible dot pattern that fades gently behind the form, with a clear central reading area in both color modes. Apply these backgrounds to the layout rather than the form column so no vertical color seam appears beside the inset banner. Align the heading, description, and compact trace on the same inset.

## Standalone documentation

`/docs` uses its own public `documentation` layout, separate from the application shell. Use Nuxt UI for a dedicated logo/header, guide navigation on the left, an article in the center, and an on-page outline on the right. Search belongs in the documentation sidebar; mobile navigation uses a drawer. Keep the Open Observed link in the documentation header, and place the application Docs link in the desktop sidebar footer or mobile header; it opens `/docs` in a new tab. Reuse the AMTI logo, existing color palette, typography, semantic tokens, and prose components.

## Mobile navigation and list controls

Keep the application breadcrumb visible on mobile, truncating long labels within the available header space. Bottom navigation uses the same access rules, active routes, and solid-primary active styling as the desktop sidebar; the Appearance menu sits in the desktop sidebar footer and mobile header. The desktop shell places the full AMTI logo above the expanded navigation, with the compact logo in the icon rail on a muted background, beside a rounded content panel containing the header and scrollable page. The sidebar defaults to expanded and uses Nuxt UI dashboard local storage to remember its last state across reloads and browser visits. Do not add a second persistence mechanism. Sidebar links use medium text with full neutral contrast, small icons when expanded, larger icons in the collapsed rail, and consistent small gaps; the active route uses a solid primary-blue background with contrasting text and icons. A borderless sidebar button beside the header breadcrumb switches between expanded navigation and an icon rail. The collapsed rail centers the logo, navigation icons, and footer controls on one shared track. Desktop width and padding ease together during the transition; reduced-motion preferences disable this animation. Use the same layout-dashboard icon for the sidebar Dashboards entry, dashboard page headings, Quick access, summary cards, resource links, and search results. Keep the application header pinned above scrolling content with a translucent default surface and a strong frosted backdrop blur in both color modes. Reserve the header height and scroll padding so initial content and keyboard targets remain visible; kiosk has no header spacing. Keep search and notifications at the right of the desktop header. Desktop search shows a text label and keyboard shortcut in a soft control; mobile search stays icon-only. Put the Appearance dropdown with Light, Dark, and System options above Documentation in matching menu rows, followed by the account menu in the sidebar footer; expanded mode shows the account name, while the rail uses an avatar. The dropdown shows the full name and email above Profile and a red Sign out action in one menu group without a separator between them. On mobile, keep Docs, the Appearance menu, and the account avatar in the header. The main content fills the viewport width with no outer margin, rounded shell corners, border, or shadow. Kiosk hides the global header and both navigation areas.

Preserve tables on mobile, with horizontal scrolling confined to the table container. Do not convert table rows to cards. List pagination uses compact `xs` page buttons and a matching row-count selector. It groups the visible record range and Rows per page selector on the left, with page controls on the right. The default is 10 rows, with 10, 25, 50, and 100 available. On narrow screens, the range and row selector share the first row, and page controls stay grouped in the center of the row below. Hide pagination when there are no matching records. Dashboard primary actions and time controls each fill their mobile toolbar row.

Password fields share the PasswordInput component, including independent eye toggles and accessible Show/Hide labels. Actionable toasts use shared semantic spacing between their description and buttons.


Absolute time ranges use the shared DateTimeInput with Nuxt UI InputDate, Calendar, and hour/minute/second selectors. Use the shared soft field styling, keep seconds editable, and interpret civil dates in the configured application zone. Do not use native datetime-local controls.


Appearance uses one shared Nuxt UI dropdown across the application, documentation, and Swagger headers. Expanded sidebars show Appearance; compact layouts retain an accessible icon button. The selected preference is checked in the menu and remembered by Nuxt color mode. System is the default for browsers without a saved preference and follows operating-system changes automatically. Explicit Light or Dark choices override system changes until System is selected again.


The Language dropdown sits beside Appearance in the same sidebar/header locations. English is the default; Bahasa Indonesia is optional. Browser storage remembers the last selection. Locale changes update application copy and Nuxt UI controls without changing resource routes, stored identifiers, user content, or the configured time zone. See [Localization](../development/localization.md).


Standalone Appearance and Language icon buttons use the neutral soft variant and standard `md` button size. The mobile application header uses `sm` to match its adjacent controls. Sidebar utilities use ghost menu rows with the existing navigation sizing.

Alert Hook recipient editors use the shared soft Nuxt UI InputTags variant, semantic spacing, and wrapping tags. Inner tag text inputs keep their intrinsic height while the complete control has the shared minimum control height.

The desktop sidebar footer includes a compact soft-blue help banner above its utility menus. Contact Us opens the public AMTI website in a new tab; a tooltip-labelled help button replaces the banner in the collapsed rail. Copy follows the selected English/Indonesian locale, and colors follow semantic theme tokens.

Profile sign-in methods use the same provider brand marks as authentication buttons, compact soft rows, connection status, and primary soft linking actions. Linked providers show a success badge. Session revocation and Turn off MFA use the danger/error color with the soft variant. Notification settings share the same soft row treatment, with the switch on the right and a responsive preview footer. Profile cards keep their natural height rather than stretching to fill their grid row.

Administrative resource tables use the shared TableRecord identity cell: a semibold title and an optional muted secondary line, without decorative identity icons. Record identity comes first, action menus align right, statuses use soft badges, and collection pagination sits outside the table card. Query-result tables retain visualization-specific formatting. Activity log has no refresh toolbar button.
