# Panels and visualizations

For progressive charts, rolling refresh, exact raw values, zoom and lazy inspector pages, see [realtime monitoring and inspection](realtime-monitoring.md).

Panels display the information within a dashboard. Each panel has its own data selection and appearance settings.

## Add or edit a panel

![Panel editor with query preview, InfluxDB query text and visualization-specific options](../assets/screenshots/panel-editor.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

1. Open a dashboard and choose **Edit dashboard**.
2. Add a panel, or choose **Edit** from an existing panel's menu.
3. Select an InfluxDB source and choose the measurement, numeric field, and sensor/tag filters. Use the Flux or InfluxQL builder, or enter a query.
4. Preview the result and check the selected time range.
5. Choose a visualization in the header. Set the title and unit; expand only the appearance groups you need. On mobile, switch between **Data & preview** and **Appearance**.
6. Apply the panel, then **Save** the dashboard.

You can combine multiple queries in a panel when you need to compare related metrics. Name each query’s series with **Series label** in the query form. Use **Field settings → Column label** for table columns. If the dashboard has a data source variable, you can select it from the source list. Applying a panel updates the draft; saving the dashboard makes the change permanent.

## Choose a visualization

| Visualization | Typical use |
| --- | --- |
| Time series / Area | Changes over time |
| Bar chart | Comparing values |
| Metric | A single summary value |
| Gauge / Bar gauge | A value within a chosen range |
| Table | Detailed results |
| Text | Notes and context |
| Image | Photos, diagrams, and plans |
| Sensor map | Live readings positioned on OpenStreetMap or a structure photo/plan |

Use clear titles and units that match the data. Adjust colors, legends, decimals, and thresholds to make values easier to read. Display thresholds affect panel appearance; create an alert rule separately if you also want notifications.

Bar and area charts include zero in their automatic range. Set Min/Max to focus on a narrower range; drawing remains inside the plot. Dense bar charts reduce time labels to keep them readable.

Give charts enough space for labels and legends. Wide tables scroll within their panels. For a large number of series, filter the data or increase the panel size.

Time-series and area outlines use a thin 1 px default. Adjust **Graph and axes → Line width** in quarter-pixel steps. When samples are crowded together, outlines become thinner automatically to reduce overlap; saved width settings and original samples remain unchanged. Small nonzero axis readings receive extra decimal precision so they do not all appear as `0` or `-0`. Metric values, tables, and tooltips keep their configured decimals.

## Start with a style

![Panel style gallery with demonstration previews](../assets/screenshots/panel-styles.png)

*Example gallery using demonstration data. Select the image to open it at full size.*

**Browse styles** is shown directly in the Add/Edit panel sidebar. Select a preset there while keeping the query and preview visible; no additional dialog opens. On mobile, open the editor's **Appearance** tab. The gallery includes 38 starting points across time series, areas, columns, metrics, gauges, bar gauges, tables, text, images and sensor maps. Only presets for the visualization selected in the editor header are shown; no separate style filter is needed. Selecting a preset changes the visualization and presentation; queries, source bindings, sensor units, calculations, threshold values and panel positions stay intact. Inactive appearance settings are removed when the panel is applied.

Expand **Card and background** to choose a default, flat, soft, outlined, elevated, glass, accent, filled or gradient card. Customize background, text, accent and border colors, background opacity, corners, shadow, padding and title size/alignment. Hide the title in view mode for a photo or heading panel; its actions remain available outside kiosk. **Use inherited appearance** clears card overrides.

**Color palettes** offers 12 coordinated palettes. Selecting a panel palette replaces its base/threshold colors and field color overrides, while preserving threshold values, field labels and units. Individual colors can then be adjusted under **Colors and thresholds** or **Field settings**. Dashboard palettes supply defaults for charts without a panel palette; explicit fixed colors and threshold colors continue to apply.

Visualization controls adapt to the selected type:

- Time series and areas: grid/axes visibility, sample points, solid/dashed/dotted strokes, interpolation, line width and area opacity.
- Columns: rounded corners, grid/axes visibility and stacking.
- Metrics: centered, left-aligned or inline layouts, value/background color and optional sparkline.
- Gauges: arc, ring, segmented ring or instrument dial, with three thicknesses.
- Bar gauges: solid, gradient or segmented bars.
- Tables: striped rows, cell sizing, threshold colors and reading bars.
- Text: size and alignment; images: fit or cover.

Apply the panel, then save the dashboard. Preview changes do not change the underlying measurements or create alert rules.

## Sensor maps

Choose **Sensor map**, select an InfluxDB source and run a query returning the sensors to display. **Map background** offers **OpenStreetMap** or **Image or plan**. New empty maps start with OpenStreetMap; existing image plans keep their percentage coordinates. For a plan, upload a structure photo/plan or use an image URL. Choose **Add sensor marker**, bind its **Sensor series**, then click the image in the preview to position it. **Place on image** repositions an existing marker. Percentage coordinates allow precise adjustments and remain attached to the image when the panel is resized or letterboxed.

Each marker has a label and circle, square, diamond or triangle shape. It displays the chosen calculation with the field's unit, decimals, value mappings and threshold colors. Toggle **Show marker labels** for a compact view; hovering/focusing a marker still reveals its reading. Missing series display a dash instead of a fabricated reading. Up to 50 markers can be configured per panel. The series selector includes all sensors returned by the query; the 50-marker limit does not hide later sensor series. The image remains fully visible; sensor maps do not crop the plan. Image mode uses percentages rather than geographic coordinates. Neither mode creates a 3D structural model.

### OpenStreetMap

Set the initial latitude, longitude and zoom, or pan/zoom the preview and choose **Use current map view**. Add a sensor marker and click the map, or enter both **Latitude** and **Longitude**. Dragging a marker in the editor updates its coordinates; viewing a saved dashboard does not move markers. **Fit sensor markers** changes the current view without saving it. Zoom buttons and touch gestures work; mouse-wheel zoom is disabled so scrolling a dashboard does not unexpectedly zoom a map.

Markers require verified coordinates before applying an OpenStreetMap panel; the editor never invents coordinates from sensor names or image percentages. Up to 50 markers retain live calculations, mappings and threshold colors. Coordinates and viewport remain in dashboard JSON, revisions and native imports. See the [geographic example](../examples/geographic-dashboard.json).

**Tile server** can point to a browser-accessible OSM-derived tile endpoint using `{z}`, `{x}` and `{y}`. Leave it blank for the standard OpenStreetMap endpoint. Additional provider credit is plain text; OpenStreetMap attribution remains visible. Standard public tiles require internet access and have no service guarantee; for an isolated installation, provide a reachable tile server containing the required map data. Do not put credentials in a tile URL or bulk-download public OSM tiles. See the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/). Snapshot export of custom tiles also requires the provider to permit browser CORS access.

## Image panels

Choose **Image** in the visualization selector. Image panels display saved content and do not run queries.

- Choose **Image URL** and paste a direct HTTP or HTTPS image link.
- Choose **Upload image** to select or drop a PNG, JPEG, WebP, or GIF file (up to 512 KB and 16 million pixels). Uploaded images are saved with the dashboard and included in its JSON export. Use a URL for larger images.
- Add **Alternative text** to describe the image.
- **Fit inside panel** shows the whole image. **Fill panel** fills the available space and may crop its edges. Resize the panel to change the viewing area.

Apply the panel and save the dashboard. A linked image must remain available to the people viewing the dashboard; if it cannot load, the panel shows a clear replacement message. Uploaded images remain available without the original file. Dashboard access also controls access to the embedded image in its configuration/export. Keep private credentials out of image URLs.

## Color thresholds

For complete type-specific steps and screenshots, choose the relevant [panel guide](panels/index.md).

See [Customize a panel step by step](panel-editor.md) for a complete workflow and examples.

Threshold presentation depends on the visualization. Metrics color their calculated values, gauges color their fill/track, tables color cells, and sensor maps color markers. Time-series and area charts use **Threshold display → Reference lines** by default when threshold settings are enabled; colored segments or both remain optional. Bar charts can color readings, show limit lines or combine them. **Series colors** independently selects palette/fixed sensor identity colors.

Use **Threshold settings for** to choose shared panel rules or a query override. In Field settings, **Field thresholds** can override a field/column. Each sensor-map marker has **Marker thresholds**. Leave **Use default thresholds** enabled to inherit; disabling it supplies independent rules. Priority is marker, then field, then query, then panel. Queries sharing `_value` can therefore use different limits without assigning one field rule to all of them.

Pick an operator (`>`, `≥`, `<`, `≤`), boundary and color. The last matching rule wins for numeric coloring; base color applies when no rule matches. Reference lines show the configured numeric limits and operator labels without changing source readings. Move rules to change priority and review **Resulting color ranges**. For example, a green base with `≥ 60` yellow above `≥ 80` red gives red at 80 and above.

Absolute mode uses source values. Percentage mode uses the configured Min/Max range, including scoped overrides. Stacked line/area color bands follow cumulative height; reference limits belong to the selected axis. Tooltips retain original readings. Numeric-widget value mappings can override threshold display colors; alert notification conditions remain independent.

## Value mappings

Use **Value labels → Add mapping** to show a label instead of a reading:

- **Value** matches one number, status text, or boolean. For example, show `Offline` for `0`.
- **Range** matches numbers between From and To, including both limits. Leave a limit empty for an open-ended range.
- **Null** labels a missing value in the returned results, such as `Unavailable`.

Set the display text and optionally enable **Custom color**. The first matching rule wins; use the arrows to change the order. Unmatched readings keep their usual formatting. Leaving display text untouched keeps the original value; clearing an existing label hides its text.

Mappings change the display, not the original readings or alert conditions. Metric values use the mapping color unless their color display is disabled. For tables, select **Colored text** or **Colored background** to show mapping colors. Graph shapes and gauge fill continue to use their normal colors and numeric values. Long gauge labels appear below the gauge so they remain readable.

In **Field settings**, select a field and enable **Override value mappings** to give it its own rules. An empty override disables panel mappings for that field; turn the override off to inherit them again. **Reset field** restores inherited settings.

A null reading is different from an empty result: an empty query still shows **No data**. With **Latest value**, a returned null remains missing; **Latest non-null value** skips missing readings (including when imported from Grafana); other numeric calculations ignore missing readings.

## Customize the display

- **Metric display** controls the value/name, background color, and sparkline.
- **Legend and tooltip** controls placement, summary values, and which series a tooltip shows.
- **Graph and axes** controls line style, stacking, and axis labels.
- **Table display** controls headers, spacing, alignment, and colored cells.
- **Field settings** lets you hide, rename, reorder, or format individual fields, and assign chart fields to the right axis. Choose **Reset field** to remove its custom settings.
- Drag and resize panels directly in the dashboard. The panel form preserves the existing position and size and has no separate layout fields.

Preview updates as you change appearance settings. Apply the panel and save the dashboard to keep your changes. Closing without applying leaves the original panel unchanged.

## Inspect results

Open the panel menu and choose **Query inspector** to review the query, results, and summary information. Use **Download CSV** when you need a copy of the displayed results.

If a panel is empty, check its time range, filters, source, and data selection. If the results are incomplete, use a shorter time range or summarize the data. Ask an administrator to check the connection if queries continue to fail.

Advanced query authors can use the [query reference](../reference/query-behavior.md).

## Query builder and query text

The query area lets you work with the language configured on the selected source. In the builder, choose a measurement, value field, aggregation, and any device/tag filters offered by the source. Switch to the code view when you need to inspect or write the generated query. The available measurements and fields come from your source; Observed does not invent them.

Code view uses a syntax-highlighted editor for the selected Flux or InfluxQL source, with line numbers and undo/redo. Use **Run queries**, Ctrl+Enter, or Cmd+Enter to refresh the preview. If a selection list is empty, refresh the source metadata and check the connection. Changing the display title does not change which measurement is queried. Set **Series label** directly inside each query for a readable name. Leave it empty for automatic sensor names. For one query returning several sensors, use a tag template such as `${__field.labels.channel}`; `${__field.name}`, `$measurement`, `$col`, `$tag_channel` and `[[tag_channel]]` are also supported. Labels change the presentation, never the query or stored source fields. A query label takes precedence over imported field/display labels; existing labels remain the fallback when no query label is set. Field settings retains **Column label** for tables, without a second chart label input. Duplicating a query copies its label; removing one keeps the other queries’ labels aligned. Help buttons explain label priority, threshold boundaries, color modes, calculation and decimal precision on hover or keyboard focus.

When adding multiple queries, keep their time range and units compatible if they share an axis. A query can fail while another returns data. Read the error for the failed query rather than assuming every series came from the same result.

## Standard options reference

| Option | How to use it |
| --- | --- |
| Unit | Format the stored value using an appropriate unit; verify any scaling expected by that unit |
| Min / Max | Leave automatic for a data-derived range, or set explicit limits for consistent charts/gauges |
| Decimals | Control displayed precision; this does not change stored readings |
| Calculation | Select the summary for a Metric, Gauge, or Bar gauge; chart thresholds use plotted values; legend summaries have their own calculations |
| Series label / Column label | Name a query in its query form; name table columns in Field settings |

**Latest value** keeps the final returned value, including a null. **Latest non-null value** skips missing values. Mean, minimum, maximum, sum, and count serve different purposes; choose the calculation that answers the question you are asking. The latest returned reading is not necessarily a reading taken now.

Do not use a unit label as a substitute for checking scale. For example, a ratio of `0.8` and a percentage of `80` represent the same proportion but require the matching percentage format and thresholds.

## Legends, tooltips, and axes

- Turn the legend on when readers need to identify several series. Place it below the chart for narrow panels, or on the right when there is sufficient width.
- A table-style legend can include calculations. Select only the summaries readers need so labels remain readable.
- **Nearest series** keeps tooltips focused; **All series** helps compare values at the same position.
- Choose linear, smooth, or stepped lines to suit the measurement. Smoothing changes the drawing, not the source values.
- Axis labels should include enough context to distinguish different quantities. Assign a field to the right axis when the second scale is genuinely useful.
- Stacking combines the visual height of series. Use it only when adding those series is meaningful; do not stack unrelated units.

For a precise reading, use the tooltip or inspector instead of estimating from a line's position. If labels overlap, enlarge the panel or reduce the number of visible series.

## Metric, gauge, and table choices

A Metric can show the value, its name, both, or neither. Its color can affect the value or background, and an optional area sparkline provides recent context. Sparkline positions retain the elapsed time between returned sensor samples; this does not assert continuous data availability between samples. Use a Gauge when the minimum and maximum are meaningful; an automatic maximum can make different panels difficult to compare.

A Table can keep or hide its header, change cell spacing and alignment, and use ordinary text, colored text, colored backgrounds, or gauges in cells. On mobile, scroll inside a wide table rather than expecting its columns to disappear. Display formatting does not replace raw query values in the source.

## Field settings step by step

1. Run the query so fields are available.
2. Open **Field settings** and select the field to customize.
3. Rename, hide, reorder, or change its unit and supported display options.
4. For a chart field, choose its axis when needed.
5. Add field-specific value mappings only when they should differ from the panel defaults.
6. Review the preview. Use **Reset field** to return to inherited settings.
7. Apply the panel and save the dashboard.

Hiding a field changes presentation. It does not remove that field from the source or create an access restriction. Readers with dashboard access can inspect query configuration and results.

## Worked threshold and mapping example

For a numeric reading where higher values need attention, use a green base, yellow at `60`, and red at `80`. With absolute thresholds, `59` is green, `60` is yellow, and `80` is red. Use `≥ 60` yellow above `≥ 80` red; the last matching rule wins. Existing starting-value thresholds retain their inclusive `≥` behavior. To monitor `> 80` with notifications, create an alert using that comparison separately.

For a status field, map `0` to **Offline** in red and `1` to **Online** in green. Put narrow exception ranges before broad ranges because the first match wins. A Null mapping applies to returned missing values; it does not replace a completely empty query result. Review both a known normal value and a known exceptional value before saving.

## Text panels and images

Use a Text panel for short instructions, context, or a legend that is not a metric. Text and Image panels are content panels rather than live metric queries. Avoid adding credentials, personal data, or private URLs to saved content.

For Image panels, use descriptive alternative text and test both a desktop and a narrow layout. Use **Fit inside panel** for plans whose edges must remain visible. Use **Fill panel** only when cropping is acceptable. An external URL depends on its host remaining reachable; an uploaded image travels with the dashboard export.

## Read the query inspector

![Query inspector with raw returned data and CSV download](../assets/screenshots/query-inspector.png)

Open **Query inspector** to check the returned fields and rows, query details, duration, and truncation information. Compare the raw result with the formatted panel value. Download CSV when you need a local copy of the displayed result; it is not a full database export.

If the panel shows **No data**, start with the range and filters. If it shows an error, read the source/query message. A truncated result means only part of the response is available: narrow the range, filter more precisely, or aggregate before interpreting it. See [troubleshooting](troubleshooting.md).

## Large results

Charts adapt the number of drawn points to the panel width while retaining peaks. They do not replace the received data used for calculations. Zoom into a shorter time range for individual sample detail. Large tables let you scroll through all returned rows, loading visible rows into the interface as needed. If a result is partial, the panel says so; Query inspector shows the active row limit. An administrator can adjust [query capacity](../settings/environment.md#query-capacity) for larger installations.


## Sensor measurement context

For SHMS panels, include the sensor or sensor group in the title and choose a display unit that matches the stored quantity. For example, choose **Displacement (mm)** for a field stored in millimetres. Display formatting does not calibrate sensors or convert the source measurement. Use explicit structure/sensor filters and verify their results before comparing series.


## SHMS units and focused appearance groups

The unit selector offers displacement (mm), distance (m), strain (µε), acceleration (g, Gal, or m/s²), vibration velocity (mm/s), frequency (Hz), temperature (°C), inclination (°), force (kN), stress (MPa), percentage, and ratio. Choose **Custom unit** for another physical unit. Physical unit labels do not convert readings: convert upstream when the stored scale differs. Percentage and ratio formats intentionally have different scales.

**Value format** starts open. Graph/axes and legend groups appear only for Time series, Area, and Bar charts. Metric, Gauge, and Bar gauge expose their calculation; Table exposes column/cell settings. Text and Image expose only their content settings. Unsupported settings are omitted when applying the panel. Changing between query visualizations reuses the preview results.

All series-color controls live in **Colors and thresholds**. With **Palette**, choose a color for each returned sensor field or restore Automatic. **Series colors** and **Threshold display** are independent on axis charts. Numeric widgets choose fixed or threshold coloring. Query/field/marker overrides provide narrower limits without duplicating source labels. For tables, color settings appear when colored cells or cell gauges are enabled. Field settings handles labels, units, precision, visibility, and relevant column/axis overrides rather than duplicating color controls. Flux sensor fields come from `_field`; time and query metadata are not offered as sensor fields. Table settings still expose the actual returned columns.

Pie is no longer a supported visualization. Native/Grafana JSON imports convert Pie to Bar with a warning. Previously saved local Pie panels and revision snapshots were converted before the clean database baseline was adopted. Panel identifiers, queries, options, and grid coordinates are preserved.

Query inspector uses raw source values in its Data tab. It preserves small decimals and large integer strings without applying panel decimal settings, units, value mappings or renamed fields. JSON retains the underlying results. CSV retains numeric readings and exact integer strings, quotes embedded commas/quotes, and prefixes formula-like text cells and column names with an apostrophe for spreadsheet safety. Inspector actions use the same label in panel menus and the editor; settings and inspector drawers use title-only headers consistent with other form overlays.


## Large query results

Your explicit query interval and aggregation are preserved. The application streams results and simplifies only chart drawing while retaining original values. Shift + scroll zooms line/area charts into retained detail; Reset zoom restores the range. Inspector Data provides all rows through pages, and JSON shows a bounded preview. See [query behavior](../reference/query-behavior.md#exact-streaming-execution) for capacity and completeness guarantees.

Automatic refresh advances eligible relative-range charts using a rolling cache: new readings replace the moving tail and old readings leave the selected range. The previous complete chart remains visible during refresh. Query text and authored aggregation stay unchanged. Manual Refresh reloads the full result; fixed From/To ranges remain fixed. See [query behavior](../reference/query-behavior.md#rolling-relative-windows) for supported queries and historical corrections.

Dashboard table panels use continuous virtual scrolling, with no page buttons. Only the visible row window and neighboring stored-result pages are retained/rendered; scrolling reads the completed snapshot without rerunning InfluxDB. Query inspector retains explicit Data/JSON page controls for investigation.
