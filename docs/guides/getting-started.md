# Getting started

For the full illustrated workflow, read the [complete user guide](user-manual.md).

## First administrator

1. Start Observed using [local installation](../installation/local.md).
2. Open `/sign-in` and create the first administrator. Setup is available only before the installation has been initialized.
3. Add a data source through **Settings → Data sources** and test the connection.
4. Create a dashboard through **Dashboards → New dashboard → Create new**.
5. Add a panel, choose its source, build or write a query, run the preview, and configure its visualization and units. Follow [Customize a panel step by step](panel-editor.md) for labels, dashboard/panel palettes, query colors and operator thresholds.
6. Apply the panel and **Save** the dashboard. Layout changes are not persistent until the dashboard is saved.
7. Create a rule in **Alerts** using a verified numeric query, preview the condition, choose a threshold/schedule, and save.
8. Optionally add an Email or Telegram Alert Hook and its recipients in Settings, then select that hook on the rule.
9. Add accounts through **Users**, and select Admin, Editor, or Viewer roles.

## Existing users

Sign in with a password or an enabled provider. Open any dashboard, adjust its variables/time range, and inspect query results when necessary. Editors can manage all dashboards and alerts; Viewers can read all monitoring content.

The header bell is available to every signed-in role. Its inbox shows the shared alert event history. The account menu opens **Profile** and **Sign out**. Header Search opens available pages and dashboards.

On desktop, the sidebar starts expanded on the first visit. Use the sidebar button beside the breadcrumb to switch between full navigation and a compact icon rail. Observed remembers your last choice in this browser across page reloads and later visits, independently of sign-in cookies. The header and page content sit inside a rounded panel beside the sidebar. Mobile continues to use bottom navigation.

## Example workflow

For displacement measurements, build a time-series panel using your displacement field and filters for the structure and sensor. Choose units matching the stored values, such as millimetres when the source stores millimetres. Create an alert using the monitoring condition defined for that sensor, then check its preview, time range, and missing-data behavior before enabling delivery.

Use the structure identifiers, sensor names, and fields available in your own data. Connecting a source does not create example data.

## Before you begin

Have the installation address and your sign-in details ready. You do not need to install a desktop application. If you are responsible for connecting data, ask the person managing the data server for its address, query language, default bucket or database, and read credentials. An Observed account and a data-server account are different things.

| Your task | What you need |
| --- | --- |
| View a dashboard | Any signed-in account |
| Create a dashboard or alert | Admin or Editor role and an available data source |
| Change an existing resource | Admin or Editor role |
| Connect data or email | Admin role and the connection details |
| Receive in-app alerts | Any signed-in account; no delivery configuration |
| Receive email alerts | Your email included in the Email hook selected by the rule |

## Find your way around

![SHMS overview with sensor dashboard summaries and recent dashboards](../assets/screenshots/overview.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

| Area | Use it to |
| --- | --- |
| Overview | Return to recent dashboards and review resource counts |
| Dashboards | Search, organize, open, and create dashboards |
| Alerts | Review conditions, current states, and evaluation history |
| Settings | Manage data sources and Alert Hooks as an Admin |
| Users | Manage accounts and roles as an Admin |
| Search in the header | Find available pages and dashboards |
| Documentation in the desktop sidebar footer or mobile header | Open Docs in a new tab |
| Bell in the header | Read firing and recovery notifications |
| Appearance button in the desktop sidebar footer or mobile header | Switch the color appearance |
| Account menu in the desktop sidebar footer or mobile header | Open Profile or sign out |

On a phone, use the bottom navigation. Docs and your account menu stay in the header. The content fills the screen without the desktop inset frame. Tables retain their columns: swipe within the table to see columns that do not fit. A dashboard's panels stack vertically; this does not change its saved desktop layout. Breadcrumbs remain in the header to identify the current page.

## Your first useful dashboard

Start with one known measurement, one device, and a short time range containing data. Run the query and confirm that the returned values agree with the source before adjusting the appearance. Give the panel a meaningful title, choose the correct unit, and save the dashboard. Add more panels only after that first result is correct.

A connected source does not guarantee that every query returns readings. The selected time range, measurement, field, and device must match what the source actually stores. If you cannot create anything, see [roles and access](users-and-roles.md) and [troubleshooting](troubleshooting.md).

## Save, apply, and cancel

These actions have different effects:

- **Apply panel** copies the editor's changes into the dashboard draft.
- **Save** on the dashboard stores the complete draft, including panel and row changes.
- **Discard** abandons the dashboard draft.
- **Save rule** stores an alert rule directly. Alerts do not depend on saving a dashboard.
- **Cancel** in a dialog leaves that dialog's unsaved changes unapplied.

Before leaving an editor, check whether you applied a panel and saved its parent dashboard. A preview is not a saved resource.

## Continue by task

Read [dashboard layouts](dashboards.md) for rows and kiosk, [panels](panels-and-queries.md) for query and display choices, [alerts](alerts.md) for automatic checks, and [notifications](notifications.md) for event history, pop-ups, and sound. [Step-by-step examples](examples.md) combine these tasks into complete workflows.
