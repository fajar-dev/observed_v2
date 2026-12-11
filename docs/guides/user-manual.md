# Complete user guide

The [realtime monitoring guide](realtime-monitoring.md) explains progressive display, rolling windows, Default refresh, exact values, inspector pagination and export limits in detail.

This manual takes you from your first sign-in to daily monitoring, dashboard authoring, sensor visualization, alerts, and account administration. It describes the current Observed interface. Use the linked task guides for individual field references and worked examples.

## How to use this manual

Read sections 1–5 first if you only view dashboards. Continue through sections 6–12 if you create monitoring content. Administrators should also read sections 13–14. Use sections 15–18 for everyday checks and troubleshooting.

The interface supports English and Bahasa Indonesia. Control names in this guide and screenshots use English. Saved names, descriptions, sensor identifiers, queries, and other user-authored content are not translated automatically. Screenshots use fictional structures, synthetic readings, and example accounts; they do not show a live installation. Select any screenshot to open its full-resolution image.

| Your objective | Reading path |
| --- | --- |
| Read sensors and investigate a condition | Sign in → Overview → Open a dashboard → Inspect data → Alerts and notifications |
| Build a monitoring dashboard | Verify a source → Create dashboard → Add panels → Set units → Arrange and style → Save |
| Add automatic notifications | Verify query → Preview condition → Choose schedule → Select hooks → Save rule |
| Prepare a monitoring display | Select dashboard → Check readings → Set refresh → Kiosk → Daily checks |
| Administer an installation | Users and roles → Data sources → Alert Hooks → Account/session management |

## 1. Understand what Observed does

Observed visualizes measurements already stored in InfluxDB. A dashboard is a saved arrangement of panels; each queried panel selects readings from a configured source. Alerts evaluate their own saved queries and can produce in-app events, Email, and Telegram messages.

Observed does not acquire sensor measurements directly, calibrate instruments, establish engineering limits, diagnose damage, or independently certify structural safety. Sensor selection, units, thresholds, escalation procedures, and interpretation come from your monitoring plan and responsible engineering team.

Before relying on a value, check its sensor identity, timestamp, selected range, unit, and calculation. An attractive chart, green color, successful connection test, or Normal alert state is not a substitute for these checks.

## 2. Check your access and prerequisites

You need the installation address, an enabled account, and a supported browser. For authoring, you also need a configured InfluxDB connection and knowledge of its measurements, fields, tags, and units. Connecting a source does not create sensor data.

| Capability | Viewer | Editor | Admin |
| --- | --- | --- | --- |
| View all dashboards, alerts, and shared notification history | Yes | Yes | Yes |
| Query all configured sources and use Query inspector | Yes | Yes | Yes |
| Export dashboard JSON and visual snapshots | Yes | Yes | Yes |
| Create, edit, duplicate, and delete monitoring content | No | Yes | Yes |
| Preview/evaluate rules and manage their operation | No | Yes | Yes |
| Manage data sources, Alert Hooks, users, and folders | No | No | Yes |
| Manage own Profile, local MFA, sessions, and pop-ups | Yes | Yes | Yes |

All signed-in roles see the same saved monitoring resources. Folders organize content; they do not create access restrictions. Editors can manage content created by other users. See [Users and roles](users-and-roles.md) before assigning editing access.

## 3. Sign in and protect your account

![Sign-in form with the SHMS banner and provider choices](../assets/screenshots/sign-in.png)

1. Open the installation address and enter your email and password.
2. Optionally choose **Remember me** on a trusted device to retain sign-in cookies across browser restarts.
3. Choose **Sign in**.
4. If local MFA is enabled, enter the current six-digit authenticator code, or use one unused recovery code.
5. Confirm your account name and expected navigation after sign-in.

Google and Microsoft appear only when configured. To attach a provider to an existing account, sign in with the existing method first, then link it from Profile. Matching email addresses alone do not establish a link.

Remember me preserves the browser's sign-in session; it does not display your password. Refresh is automatic, access tokens last ten minutes, and refresh rotates credentials. There is no absolute or inactivity session deadline. Sign-out, revocation, account changes, deleted cookies, or browser policies can still require signing in again. Explicitly sign out on shared devices.

First-administrator setup is available only before installation initialization. Existing users should contact their administrator for a forgotten local password. See [Authentication and Profile](authentication.md) for MFA, provider linking, and session details.

## 4. Learn the navigation

![Overview with resource counts, Quick access, and Recent dashboards](../assets/screenshots/overview.png)

| Control or page | What it does |
| --- | --- |
| Overview | Resource counts, creation shortcuts, and Recent dashboards |
| Dashboards | Search, filter, sort, and open the complete library |
| Alerts | Inspect rule states and evaluation history; edit when allowed |
| Settings | Admin connection and Alert Hook management |
| Users | Admin account management |
| Search | Find pages and dashboard summaries |
| Book / Docs | Open the independent documentation area |
| Bell / Notifications | Open shared firing/recovery event history |
| Appearance | Light, Dark, or System; System is the default |
| Language | English or Bahasa Indonesia; English is the default |
| Account menu | Profile and Sign out |

Desktop navigation can collapse to an icon rail. The browser remembers its state. Mobile uses bottom navigation and header utilities. Appearance and language are remembered in the browser; they do not change source readings or user-authored content.

### Recent dashboards

Overview shows at most four distinct dashboards. Successfully opened dashboards come first, most recent first. Remaining places are filled with the newest-created dashboards that are not already listed. For example, one previously opened dashboard plus ten available dashboards produces that recent dashboard followed by three newer unvisited dashboards.

Visits are remembered per account in this browser, including across reloads and sign-in. Opening a dashboard again moves it to the top rather than duplicating it. Failed opens and the unsaved new-dashboard form do not create visits. Deleted dashboards are skipped. A browser with no history shows the newest-created dashboards. Clearing browser storage clears this visit list without deleting dashboard data.

Resource counts describe saved resources, not connection health or structural condition. Use **Browse all** for the complete library.

## 5. Find and read a dashboard

![Dashboard library with search, folder choice, view controls, and actions](../assets/screenshots/dashboard-library.png)

1. Open **Dashboards**.
2. Search for part of the name or description, and select a folder if useful.
3. Choose the available sort and list/grid presentation.
4. Use **Rows per page** and page controls for longer lists.
5. Open the dashboard and check its description, variables, and time range.

Search, filters, sorting, and page size operate together. Changing them returns to the first page. Clear search and folder filters when a dashboard seems missing. Empty search results are different from a failed load: retry the latter rather than assuming the library was deleted.

![Saved dashboard with a trend, latest-value metric, and toolbar](../assets/screenshots/dashboard.png)

### Read the time controls

- Relative ranges follow a duration such as the last hour.
- Absolute ranges use explicit From and To dates/times in the application's time zone.
- The date/time picker provides its own calendar and time controls. Choose valid boundaries and apply the range.
- Manual refresh runs the current queries again.
- Refresh interval controls repeated queries. **Off** stops that repetition; **Auto** adapts to the selected range.

![Absolute time selection with the application date/time picker](../assets/screenshots/time-range-picker.png)

The application time zone is configured by the administrator. Check the zone displayed by the picker before comparing events with another system. Absolute ranges have no fixed calendar-span limit. The query interval remains exactly as authored. Chart drawing can simplify large results while retaining original values; Shift + scroll inspects finer line/area detail, and Reset zoom restores the view. Query inspector provides original data through pages.

Dashboard refresh pauses during editing or while the tab is hidden. A chart that was drawn earlier can remain visible; inspect timestamps before calling its values current. Server alert checks are independent of an open dashboard.

### Read panel values correctly

A line represents readings over time; a Metric or Gauge shows the selected calculation over returned readings. Latest value is not the same as mean or maximum. Decimals change formatting, not original precision. Display units must match the source scale. Missing values, zero, an empty result, and a query error are different conditions.

Use labels and values as well as colors. A display threshold shows reference limits or colors values according to the visualization; it does not create a notifying alert rule.

## 6. Investigate a panel with Query inspector

![Query inspector showing returned readings in the Data tab](../assets/screenshots/query-inspector.png)

1. Open the panel's three-dot **Panel actions** menu.
2. Choose **Query inspector**.
3. Review **Stats** for execution/result information and truncation.
4. Review **Query** for the query text and **JSON** for the response.
5. Open **Data** to compare raw rows with the displayed value.
6. Use **Download CSV** when you need a local copy of returned results.

CSV contains query results, not the whole InfluxDB history. It preserves raw numbers rather than panel rounding. Query results that are partial require a narrower range, more specific filters, or aggregation before interpretation. Query inspector is available to every signed-in role, so saved query text is not a place for credentials.

If a result is empty, check range, source, measurement, field, filters, and variables. If the query fails, inspect its error and ask an Admin to test the source. **Check panel data** in dashboard actions helps identify affected panels and variable configuration.

## 7. Create and save a dashboard

As an Admin or Editor:

1. Open **Dashboards → New dashboard → Create new**.
2. Give the dashboard a recognizable structure/monitoring name.
3. Choose **Add → Add panel**.
4. Configure one known sensor query and verify the preview.
5. Apply that panel and arrange it on the dashboard.
6. Add related panels or rows as needed.
7. Review dashboard settings and default time range.
8. **Save** the dashboard, reopen it, and verify the saved result.

A data source must exist before source-dependent creation is available. Editors should ask an Admin if none is configured. Begin with a short known-good range and one sensor before adding many panels.

### Understand the save boundary

| Action | Effect |
| --- | --- |
| Run queries | Runs the editor preview; does not save a panel |
| Apply panel | Copies panel changes into the dashboard draft |
| Save dashboard | Stores the dashboard draft, panels, rows, variables, and appearance |
| Discard dashboard | Abandons unsaved draft changes |
| Restore version | Loads a historical configuration into the draft; Save is still required |
| Apply JSON | Loads valid configuration into the draft; Save is still required |
| Save rule | Saves the independent alert rule directly |

A correct preview is not a saved dashboard. If you apply a panel and then discard the dashboard, that panel change is not retained. If a different user saved while you were editing, review the latest saved version before reapplying your changes.

## 8. Build a sensor panel

![Panel editor with query, preview, visualization selector, and appearance controls](../assets/screenshots/panel-editor.png)

1. Select the InfluxDB source.
2. Use the source's Flux or InfluxQL builder to choose measurement, numeric field, aggregation, and sensor/tag filters, or switch to code.
3. Run queries and check timestamps and values.
4. Select the visualization in the header.
5. Set a meaningful title, unit, decimals, and supported calculation.
6. Use **Field settings** for per-sensor labels, colors, units, visibility, or axis overrides.
7. Choose a style and review the result at its actual dashboard size.
8. Apply the panel, then save the dashboard.

On mobile, **Data & preview** and **Appearance** separate the workspace. Query code uses syntax highlighting for the selected source language; Ctrl+Enter or Cmd+Enter runs the preview.

| Visualization | Useful question | Important choice |
| --- | --- | --- |
| Time series / Area | How did a sensor change over time? | Time range, interpolation, axes, legend |
| Bar chart | How do readings compare? | Grouping, stacking, field selection |
| Metric | What is the selected summary value? | Calculation, precision, unit, sparkline |
| Gauge / Bar gauge | Where is a value in a defined range? | Meaningful Min/Max, calculation, color thresholds |
| Table | What are the returned rows and fields? | Visible columns, order, labels, cell style |
| Text | What context does the reader need? | Concise text, alignment, readable size |
| Image | What photo or diagram should be shown? | Fit/cover, alternative text, image availability |
| Sensor map | Where are these sensors located? | OpenStreetMap or image/plan, series binding, marker coordinates |

Only controls supported by the selected visualization are shown. Query letters identify separate queries. Set **Series label** directly in each query; leave it empty for automatic sensor names or include `${__field.labels.channel}` for multiple channels. Field settings keeps **Column label** for tables without duplicating chart labels. Help buttons explain the relevant controls on hover or keyboard focus.

### Units, calculations, colors, and mappings

Select units matching the actual values. A laser distance stored in millimetres must not simply be labeled metres; an accelerometer stored in g differs from one stored in m/s². Confirm the query and sensor documentation before deciding scale. Keep unrelated quantities on separate panels or use appropriate axes.

Latest value can retain a returned null; Latest non-null value skips missing values. Mean, maximum, minimum, sum, and count answer different questions. Averages can hide peaks. Display thresholds use their configured values/range; labels alone do not establish limits. Time-series reference lines and per-query identity colors are independent. Use query/field overrides for distinct limits, and each sensor-map marker’s own threshold settings for different sensor limits on one plan.

Value mappings can turn a returned value into text, such as `0 → Offline`. They affect display, not data or alert decisions. The first matching mapping wins. Null mappings do not manufacture rows for an empty query. See the [complete panel reference](panels-and-queries.md) for field tables and examples.

For separate illustrated instructions for each visualization, open [Guides by panel type](panels/index.md).

## 9. Arrange panels and choose a design

![Chart-specific style presets inside the panel sidebar](../assets/screenshots/panel-styles.png)

Drag panel headers and resize handles on desktop. Add collapsible rows to group related sensors; **Move to row** changes a panel's group. Row widths can place groups side by side. Mobile stacks groups/panels without overwriting desktop coordinates. Removing a row keeps its panels; removing a panel affects the draft until saved.

Use **Browse styles** inside the panel sidebar for presets matching the selected visualization. **Card and background** controls the panel surface. Palettes, colors, axes, legend, and other groups provide type-specific choices.

![Dashboard Appearance tab with coordinated themes](../assets/screenshots/dashboard-appearance.png)

**Dashboard settings → Appearance** controls the whole canvas, image/pattern, palette, and default card appearance. Explicit panel choices override inherited dashboard defaults. Global Appearance changes the application theme; dashboard Appearance changes that saved dashboard. Save the dashboard to persist either its panel or canvas customization.

For an illustrated design overview, see [Dashboard design and sensor maps](dashboard-design.md). For detailed controls, query labels, palette inheritance, operator thresholds, priorities, examples and troubleshooting, use [Customize a panel step by step](panel-editor.md).

## 10. Add filters with variables

![Variables tab in dashboard settings](../assets/screenshots/dashboard-variables.png)

Variables are reusable query inputs. They do not automatically change panels that do not reference them.

1. Enter dashboard edit mode and open **Dashboard settings → Variables**.
2. Add a unique name and reader-friendly label.
3. Choose **Manual values**, **InfluxDB query**, or **Data source**.
4. Configure its choices/default and any supported multi-select/All behavior.
5. Reference the variable in the relevant queries, such as `$sensor` or `${sensor}`.
6. Test at least two choices, plus All/multiple choices if enabled.
7. Save the dashboard.

A source variable selects one connection. It does not rewrite measurement names to match incompatible sources. Query variables may depend on other variables, but must not form a circular dependency. Dashboard variables do not configure alert-rule queries automatically. See [Variables](variables.md) for formats and dependencies.

## 11. Import, export, restore, and capture

![Upload tab of the dashboard JSON importer](../assets/screenshots/json-import.png)

![Paste tab with syntax-highlighted JSON](../assets/screenshots/json-import-paste.png)

### Import configuration

1. Open **Dashboards → New dashboard → Import JSON**.
2. Upload a dashboard JSON file up to 2 MB, or paste complete JSON into the code editor.
3. Select a default local source and preview the configuration.
4. Review panel and variable source mappings and any warnings.
5. Run **Test dashboard queries**; resolve failures and investigate empty results.
6. Create the dashboard and verify its measurements, units, calculations, mappings, and layout.

Supported classic Grafana configuration can be imported with limitations. Import by catalog ID/URL is unavailable. A file does not contain working connection credentials; compatible local sources are still needed. A successful import is not proof that all readings or options match the original installation.

### Export and restore

Use **Export JSON** to reuse dashboard configuration. JSON can contain queries, labels, image URLs, and embedded images; review before sharing. It does not transfer users, Alert Hooks, or InfluxDB history.

Under **Dashboard settings → Versions**, load a prior saved snapshot, inspect it, and save the draft. A new dashboard has no earlier version before updates. **Advanced** offers the JSON editor; apply JSON before saving.

### Save a visual snapshot

Choose **Dashboard actions → Save as → PNG** or **SVG**, or save a single panel from its menu. This freezes the current rendered view, not the live dashboard. It does not query new readings. Expand collapsed rows before capturing if you need their contents. Visible scroll positions and mobile layout affect the result.

PNG works well for reports. SVG contains embedded HTML and may not be supported by every document editor; use PNG if needed. Wait for queries and images to finish. Linked images need browser permission to embed; use an uploaded image when appropriate. CSV, JSON, and PNG/SVG serve different purposes: readings, reusable configuration, and a visual snapshot respectively.

## 12. Configure monitoring alerts

![Alert list with current states and actions](../assets/screenshots/alerts.png)

Alerts are independent of dashboards. A panel color does not send a message, and a dashboard refresh interval does not set a rule's evaluation schedule.

![Alert editor with query, condition, schedule, and delivery groups](../assets/screenshots/alert-editor.png)

As an Admin or Editor:

1. Open **Alerts → New alert rule**.
2. Name the rule and describe what recipients should check.
3. Select a source and a focused query for the intended sensor/stream.
4. Choose Threshold or No data.
5. For Threshold, choose field, calculation, comparison, and boundary in the query's scale.
6. For No data, set the absence duration and return original timestamps using moving time-range macros.
7. Configure evaluation interval, pending period, severity, and enabled state.
8. Choose **In-app only**, **Email**, **Telegram**, or **Email + Telegram**; select matching existing hooks for external methods.
9. **Preview condition**, verify the result, then save.

Preview does not save or notify. **Evaluate now** can send real notifications for enabled, unmuted rules. Recipients belong to Alert Hooks, not the rule editor.

| State | Interpretation |
| --- | --- |
| Normal | The configured condition is not met |
| Pending | True condition still within its waiting period |
| Firing | True condition has persisted through the waiting period |
| No data | A threshold rule has no usable readings |
| Error | Evaluation failed and needs investigation |
| Paused | Scheduled evaluation is disabled |

Recovery follows a previous firing condition returning to normal. An initial Normal state is not a recovery event. Query failures and missing data for a threshold rule do not count as recovery. A No data rule deliberately monitors absence; its Firing state means the configured absence condition was met.

**Pause** stops scheduled checks. **Mute** keeps checks running while suppressing delivery until its deadline. Inspect evaluation history to distinguish query failures, condition transitions, and delivery errors. Do not change a live monitoring threshold merely to test messages. See [Alerts](alerts.md) for exact timing and a controlled test procedure.

## 13. Configure connections and Alert Hooks

These tasks require Admin access.

### InfluxDB source

![Data sources in Settings](../assets/screenshots/settings.png)

1. Open **Settings → Data sources → Add data source**.
2. Enter a recognizable name and the server base URL.
3. Choose the language supported by that server: Flux or InfluxQL.
4. Enter its organization/default bucket or database and read credentials as appropriate.
5. Save and use **Test connection**.
6. Verify one known sensor query; connection success alone does not validate all panels.

Use the server base URL rather than a full query endpoint. Leaving a saved credential blank while editing preserves it; removing it is an explicit action. A referenced source cannot be deleted until its dashboard/variable/rule references are reassigned. Every signed-in user can query every configured source. See [InfluxDB configuration](../settings/data-sources.md).

### Email and Telegram destinations

![Alert Hooks list](../assets/screenshots/alert-hooks.png)

An Email hook contains SMTP settings and up to 50 recipient email addresses. A Telegram hook contains a bot token and up to 50 destination chat IDs. One hook can be reused by multiple rules, so changing its destinations affects every rule selecting it.

![Telegram hook with illustrative destination chats and no displayed token](../assets/screenshots/telegram-hook.png)

1. Open **Settings → Alert Hooks → Add alert hook**.
2. Select Email or Telegram and enter an identifiable name.
3. Enter the transport settings and complete recipient list.
4. Save and test the connection.
5. Edit the intended rule and select the hook for its delivery method.

Testing a connection does not send an alert message. SMTP verification is not proof of final inbox delivery; Telegram checks do not guarantee permission to post every future message. External delivery happens when a qualifying rule is evaluated. Use approved test recipients and controlled test data for an end-to-end test.

A hook's type cannot be changed after creation. Create a new hook to switch methods. Referenced hooks cannot be deleted until affected rules use another hook or In-app only. Saved secrets are not returned in forms. See [Alert Hooks](../settings/alert-hooks.md) for TLS, chat access, retries, and recipient changes.

## 14. Manage team access and your Profile

![User administration with role and MFA status](../assets/screenshots/users.png)

An Admin adds users, assigns Admin/Editor/Viewer, and enables or disables accounts. Local passwords require at least 12 characters. Leaving a password blank in an existing user's edit form preserves it. Role/password/enabled changes revoke affected sessions, so users sign in again. The installation protects its last enabled administrator and prevents self-removal of administrative access.

![Profile with notification, security, provider, and session controls](../assets/screenshots/profile.png)

Every user can open **Profile** to change their own name/password, link providers, manage optional local MFA, review sessions, and set alert pop-ups. Changing a password requires confirmation and signs you in again. **Revoke** ends the selected session; revoking this session signs you out immediately.

For local MFA, confirm your password, enroll an authenticator, verify its code, and save the recovery codes privately. Setup is not complete until verification succeeds. Recovery codes are shown once and each can be used once. **New recovery codes** invalidates the old set. **Turn off MFA** removes local authenticator protection; provider security is separate. Administrators can see status but cannot bypass a user's MFA by resetting their password.

Never send passwords, provider tokens, setup QR codes, setup keys, or recovery codes in support screenshots. The screenshots in this manual deliberately exclude enrollment material.

## 15. Read notifications and test sound

![Notification inbox showing a demonstration recovery event](../assets/screenshots/notifications.png)

Choose the bell to read the shared event history, newest first. Scroll inside the inbox for older events. An event's value and time describe that event; they do not update with the latest sensor query. An old Firing event can remain after recovery.

The red dot clears when the bell is clicked and returns for a new event. Reloading or signing in again restores it when history exists. Empty history has no dot. There is no read/unread tracking, acknowledgement action, or private per-user event history.

**Profile → Notifications → Alert pop-ups** controls new-event pop-ups and their sound together. Use **Test sound** after clicking/pressing a key in the application to unlock browser audio. Check device/tab volume. Turning this preference off does not stop inbox updates, server evaluations, or Email/Telegram. Turning it on does not replay history. Closing the application ends browser audio delivery; these are not operating-system push notifications.

## 16. Use a phone or monitoring display

![Mobile dashboard with stacked panels](../assets/screenshots/dashboard-mobile.png)

Mobile keeps the saved desktop coordinates but presents panels in one column. Wide tables scroll inside their containers. Perform precise drag/resize on desktop, then verify the mobile result. Panel editing has separate Data & preview and Appearance tabs.

![Kiosk dashboard with its own toolbar and transparent footer](../assets/screenshots/dashboard-kiosk.png)

For a display, open a saved dashboard, verify variables/range/refresh, then choose **Kiosk mode**. Kiosk hides the main shell and editing menus but retains the dashboard toolbar, selectors, time controls, refresh, footer, and **Exit kiosk**. It still requires sign-in. Escape closes an active overlay first, or exits kiosk when no overlay is open.

A Viewer account is suitable when the display only needs read access. A browser refresh token renews automatically, but connectivity, account revocation, browser policies, power management, and system availability still matter. Keep an operating procedure for checking timestamps and reconnecting; an open browser is not proof of uninterrupted monitoring. See [Daily monitoring and handover](daily-monitoring.md).

## 17. Troubleshoot by symptom

| Symptom | First checks | Next step |
| --- | --- | --- |
| Dashboard missing | Clear search/folder; inspect full library | Check installation and whether it was removed |
| Create/edit unavailable | Check role and configured source | Ask Admin for the correct role/connection |
| No data | Range, variables, sensor filters, measurement/field | Inspect raw results and known sample times |
| Query error | Language, syntax, source access, range/result size | Admin tests source; provide sanitized error |
| Value looks scaled incorrectly | Stored unit, formatting, aggregation | Compare raw rows with sensor documentation |
| Chart colors do not match expectations | Fixed/palette/threshold mode; field override | Verify absolute versus percentage thresholds |
| Preview correct but change disappeared | Panel applied? Parent dashboard saved? | Reapply and save; reopen to confirm |
| Rule never fires | Enabled/mute/pending, query, field, comparison | Preview; inspect evaluation history |
| Email/Telegram missing | Rule transition and hook selection/recipients | Inspect delivery errors; Admin checks hook |
| No sound | Pop-ups on, browser interaction, tab/device volume | Test sound and browser audio permissions |
| Session ended | Sign-out/revocation/account change/cookies | Sign in again; contact Admin if blocked |
| Image absent in snapshot | Linked-image availability/CORS | Upload the image or use an accessible source |

Do not interpret missing readings or delivery failures as a Normal structural condition. The [troubleshooting guide](troubleshooting.md) provides the longer sequence for each symptom.

## 18. Before handover or requesting support

Record the dashboard/rule name, sensor selection, time range and zone, observed timestamp, exact error, and steps to reproduce. Include a screenshot only after checking it for personal data, private source details, query secrets, or security credentials. State whether the issue concerns source data, display formatting, a configured rule, or delivery.

Before handing a dashboard to another user, reopen it after saving, test relevant variables and narrow layouts, inspect raw values/units, and confirm its alerts separately. Use the [daily checklist](daily-monitoring.md) and [worked examples](examples.md) to repeat the process consistently.

## 19. Review user activity as an administrator

Open **Settings → Activity log** to inspect login outcomes and successful saved create/update/delete changes. Search by user, action or resource; filter by area and success/failure; use pagination and **Activity details** for time, actor snapshot, method, route template, resource ID and response status. History is read-only in the application and available only to Admins. It records activity after the feature is installed, not actions from before installation. See [Activity log](activity-log.md) for field-level before/after details, redaction, exclusions and reliability limits.

## Detailed references

- [Overview and dashboard library](overview-and-library.md)
- [Dashboards, rows, settings, versions, and kiosk](dashboards.md)
- [Panels, visualizations, mappings, and inspector](panels-and-queries.md)
- [Dashboard design and sensor maps](dashboard-design.md)
- [Variables](variables.md), [JSON import/export](json-import.md)
- [Alerts](alerts.md), [Notifications](notifications.md)
- [Users and roles](users-and-roles.md), [Authentication and Profile](authentication.md)
- [InfluxDB sources](../settings/data-sources.md), [Alert Hooks](../settings/alert-hooks.md)
- [Troubleshooting](troubleshooting.md), [Glossary](glossary.md)

Automatic refresh advances eligible relative-range charts using a rolling cache: new readings replace the moving tail and old readings leave the selected range. The previous complete chart remains visible during refresh. Query text and authored aggregation stay unchanged. Manual Refresh reloads the full result; fixed From/To ranges remain fixed. See [query behavior](../reference/query-behavior.md#rolling-relative-windows) for supported queries and historical corrections.
