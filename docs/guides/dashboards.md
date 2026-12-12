# Dashboards, layouts, rows, and kiosk

See [realtime monitoring and inspection](realtime-monitoring.md) for saved Default refresh versus the current toolbar selection, rolling relative ranges and manual refresh.

## Reading a dashboard

![Saved dashboard with a trend panel, summary metric, and time controls](../assets/screenshots/dashboard.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

The toolbar shows the title/description, time range, manual refresh, and refresh interval. Variables appear in the dashboard content below the toolbar. Time ranges can be relative or absolute; absolute ranges need valid start/end times and have no fixed calendar-span limit. Supported sensor queries adapt their display interval automatically; narrow the range for finer detail.

Use panel menu → **Query inspector** to examine query results. **Check panel data** in the dashboard menu diagnoses variables and panels, distinguishing ready data, empty results, errors, and missing configuration.

Dashboard row headers show their title and expand/collapse control without a panel count. The dashboard library and recent dashboard links show folder labels without panel-count suffixes.

## Editing

Creating/importing dashboards and adding new panels requires a configured data source. If none is configured, the source-dependent controls are disabled and a message explains the next step. A configured source still needs a working connection. Existing dashboards can still be read and edited, including settings, rows, and panel removal.

1. Choose **Edit dashboard** as an Admin or Editor.
2. Use **Add → Add panel** for a visualization or **Add → Add row** for a panel group.
3. On desktop, drag a panel by its header and resize it using the grid handle. Your layout is saved with the dashboard.
4. Use the panel menu to edit, duplicate, remove, or **Move to row**. In view mode the panel menu provides **Edit** to users as an Admin or Editor and **Query inspector** to every signed-in user. **Move to row** (when rows exist), **Duplicate**, and **Remove** appear only while editing the dashboard. Confirm **Remove** to update the draft, then **Save** the dashboard to persist removal. Cancel leaves the panel unchanged. Removing a panel does not delete the dashboard.
5. Use **Compact layout** in the edit menu to reduce layout gaps.
6. Choose **Save** to persist changes or **Discard** to abandon the draft.

Changes to panels, rows, filters, time settings, and appearance remain in the draft until you save.

On mobile, panels are presented in one column for readability. This presentation must not replace desktop coordinates. Use desktop for precise drag/resize, then verify charts with many series and wide tables on both viewport sizes.

## Collapsible rows

Rows group panels and collapse through their headings. In edit mode, row menus provide editing, ordering, and removal controls. Choose **Edit row → Row width** to use full width, half, a third, a quarter, or a complementary width. Set two consecutive rows to **Half width** to place them side by side on desktop. Rows keep their own panel layouts and collapse independently. On smaller screens, rows stack at full width without changing their saved desktop layout. Move panels between rows or to **No row**. Removing a row keeps its panels in the dashboard.

Collapsing a row in view mode is temporary. Saving row configuration in edit mode determines its initial state on future visits.

## Settings and versions

**Dashboard settings** contains **General**, **Appearance**, **Variables**, **Versions**, and **Advanced** tabs. General controls the name, short description, and folder. [Variables](variables.md) are covered separately.

If another user saves changes while you are editing, review the latest version before saving again. Keep a copy of your changes so you can reapply them.

Versions contains previous snapshots, up to 100. Restoring a snapshot loads it into the draft; review and Save it. New dashboards have no previous snapshot until an update occurs. JSON changes are also applied to the draft before saving.

## Refresh

Options are **Off**, **Auto**, **5s**, **10s**, **30s**, **1m**, **5m**, **15m**, **30m**, **1h**, **2h**, and **1d**. Valid saved custom values such as 15 seconds may also appear for existing dashboards.

Auto chooses a refresh interval based on the selected time range. The panel timer pauses while the browser tab is hidden or the dashboard is being edited. Server alert evaluation is independent of dashboard refresh.

## Kiosk

![Kiosk dashboard retaining its own toolbar, variables area, and footer](../assets/screenshots/dashboard-kiosk.png)

Choose **Kiosk mode** or open a saved dashboard with `?kiosk=1`. The global sidebar/header are hidden, but the dashboard toolbar, variables, time range, refresh, and **Exit kiosk** remain available. Edit controls and action menus are hidden. Escape closes an active overlay first, or exits kiosk when no overlay is open. Kiosk still requires authentication; it is not a public link.

Dashboard times and absolute range inputs use the application time zone configured by the administrator, defaulting to UTC. The time range picker displays the active zone.

## A practical layout workflow

1. Enter edit mode and organize panels into related groups.
2. Add a row for each group, then use **Move to row** on panel menus to place panels in it.
3. Give related charts similar heights so axes and legends have room.
4. Drag panel headers on desktop to arrange them; use a resize handle to change dimensions.
5. If two groups belong beside each other, set both row widths to **Half width**.
6. Collapse and expand each row to check the grouping. Inspect the page at a narrower width.
7. Save, leave edit mode, and reopen the dashboard to confirm the saved result.

A row's width controls how much dashboard space the group occupies. A panel's width controls its space inside that group. Making a row narrower can leave less space for chart labels even when the panel's own width has not changed. Use fewer columns for panels with long legends or wide tables.

## Panel actions and visibility

In normal viewing mode, hover a panel to reveal its three-dot menu; keyboard focus also makes the controls available. Touch layouts keep the actions reachable. In edit mode the editing actions remain available. Kiosk hides these menus.

**Query inspector** helps readers understand a chart. **Edit**, **Duplicate**, **Move to row**, and **Remove** change configuration only when the relevant editing access and mode allow them. Removing a panel affects the draft first. Save the dashboard to keep it removed, or Discard to recover the saved version.

## Choose a time range carefully

Use a relative range, such as the last hour, for a live view. Use an absolute start and end to revisit an event. Edit the date/time segments directly, or use each field's calendar button to open the application date/time picker. Choose a day and select Hour, Minute, and Second in 24-hour format, then choose **Done**. Choosing a different day preserves the time, and direct keyboard editing remains available. The application time zone is displayed in the picker; it is controlled by the installation, not by changing the browser's device zone. Changing the dashboard range does not change an alert rule's query range.

![Application date and time picker with calendar and hour, minute, and second selectors](../assets/screenshots/time-range-picker.png)

*Example screen using demonstration data. Select the image to open it at full size.*

A short range can hide older readings. A very long range can make charts dense or reach query limits. If the source samples slowly, allow enough time to include several readings. A manual refresh repeats the query; it does not create or repair source data.

## Recover a previous layout

1. Open **Dashboard settings → Versions**.
2. Review the available snapshots and choose the one you need.
3. Restore it into the draft.
4. Check its panels, variables, source references, and default time range.
5. Save to make the restored draft the current dashboard.

Restoring is a configuration operation. It does not roll back metric readings, alert evaluations, or notification history. If the source has been removed or renamed, review the restored queries and mappings before relying on them.

## Shared editing

Avoid editing the same dashboard in several tabs or with several people at once. A revision conflict means someone saved a newer version. Keep a copy of your intended changes, reload the current dashboard, and reapply them. Export JSON before a large reorganization if you need a portable copy.

## Mobile presentation

![Mobile dashboard with full-width toolbar controls and stacked panels](../assets/screenshots/dashboard-mobile.png)

*The same saved dashboard on a narrow screen. Its desktop coordinates are preserved. Select the image to open it at full size.*

## Present a dashboard on a display

Set a suitable time range and refresh interval, then enter kiosk. Keep the display signed in using a Viewer account when editing is unnecessary. Kiosk changes presentation; it does not bypass sign-in or grant public access. Use **Exit kiosk** in its toolbar to return to the normal application.

## Save a visual snapshot

Open **Dashboard actions → Save as → PNG** or **SVG** to download the current dashboard view. For one panel, open its three-dot menu and choose **Save as**. This is available to readers as well as editors; it does not change the saved dashboard or run new metric queries. There is no row export action.

A snapshot freezes the displayed values, colors, units, legends, tables, current variables, and layout. The dashboard image includes its title and time controls, without the global application header/sidebar or editing actions. Collapsed rows stay collapsed; expand them before exporting if you want their panels included. Scrollable tables and legends preserve the currently visible portion. Mobile exports use the mobile layout. Draft changes appear as currently rendered, even before saving.

PNG is a raster image. SVG is a self-contained browser-renderable snapshot containing embedded HTML, fonts, and images; it is not a live dashboard or a chart-only vector/data export. Some document editors do not support SVG `foreignObject`; use PNG in those applications. Filenames include the capture time. Neither format updates when readings change. Use JSON export to reuse configuration or CSV from the inspector for query values.

Wait for queries to finish before exporting. Very large dashboards may exceed browser image limits; export individual panels or reduce the layout. Uploaded images are included. Linked images must permit browser cross-origin access to be embedded; if one cannot be included, the export reports an error instead of silently omitting it. Review snapshots before sharing because they contain the values and labels visible to your account.


## Organizing SHMS dashboards

Use recognizable structure and sensor names in dashboard titles and descriptions. Group related displacement, strain, vibration, tilt, or temperature panels in rows, and use filters supported by your stored sensor tags. Keep measurement units visible and use the query inspector to check the source readings and timestamps. Folders organize dashboards; they do not create separate structure records or access boundaries.

The transparent content footer remains inside the dashboard canvas in normal and kiosk modes, showing the configured company and the AMTI credit against the dashboard background.


## Dashboard settings

![Dashboard settings with structural context and a default time range](../assets/screenshots/dashboard-settings.png)

**General** contains the dashboard name, structural context, an existing folder when available, and the default relative time range. The default applies when opening without a time-range override; the toolbar still controls the current viewing range and refresh interval.

**Variables** groups each shared sensor/structure selector into an accordion. New variables use Manual values, InfluxDB query, or Data source. Data-source selectors allow one connection; query selectors use a configured Influx source. Existing imported variable types remain readable.

**Versions** is available after the dashboard has been created. Restoring a version changes the draft and retains the current revision guard; review and save it. **Advanced** contains the JSON code editor, export, and the existing delete confirmation. Apply JSON to the draft before saving; the Advanced tab does not show a misleading Save action for unapplied JSON text.

## Dashboard appearance

![Dashboard theme choices in the Appearance settings tab](../assets/screenshots/dashboard-appearance.png)

Open **Dashboard settings → Appearance** while editing. Choose one of 12 themes: Follow app, Paper, Ocean, Midnight, Graphite, Frost, Forest, Sand, Indigo, Sunrise, Mint or Blueprint. Themes combine a background, chart palette and default panel cards. Customize background/text/accent colors, dots/grid/blueprint patterns, and an uploaded or linked background image with adjustable opacity. Upload limits match image panels.

**Default chart palette** supplies colors only to charts in Palette mode that follow dashboard defaults. Local palettes, query/field overrides, fixed colors and threshold rules remain independent. Change a panel’s palette only in its **Colors and thresholds** group; see the [panel customization guide](panel-editor.md).

**Default panel appearance** controls cards across the dashboard. Individual panel overrides take precedence. Switching themes retains panel-specific choices; **Reset dashboard design** returns dashboard defaults to Follow app. Theme changes are part of the draft until the dashboard is saved. They also apply in kiosk and are included in native JSON export/import, image snapshots and dashboard revisions. They do not change the application's global Appearance preference.

Overview lists up to four dashboards in the order you last opened them successfully. Visit history is saved for your account in this browser and survives reloads and sign-in. New tabs share the history; other accounts have separate lists. Deleted dashboards are skipped. The list is filled to four entries with the newest-created unvisited dashboards, without duplicates. Without visit history, all entries use creation order. Clearing browser storage clears this history; it does not change dashboard data.

Automatic refresh advances eligible relative-range charts using a rolling cache: new readings replace the moving tail and old readings leave the selected range. The previous complete chart remains visible during refresh. Query text and authored aggregation stay unchanged. Manual Refresh reloads the full result; fixed From/To ranges remain fixed. See [query behavior](../reference/query-behavior.md#rolling-relative-windows) for supported queries and historical corrections.


Deleting a saved dashboard from Settings moves it to **Deleted** in the dashboard library. It can be restored with its panels and versions, or permanently removed from that list. Permanent removal is unavailable for an active dashboard. See [Deleted dashboards](overview-and-library.md#deleted-dashboards). Removing an individual panel remains a draft edit and is unrelated to dashboard soft deletion.
