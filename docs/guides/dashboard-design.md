# Dashboard design and sensor maps

Use this guide to make a monitoring dashboard readable, consistent, and easy to navigate. Admins and Editors can change saved dashboard designs. Viewers see the result and can save visual snapshots. Start with a query whose sensor identity, scale, and timestamps you have already checked.

## Plan the information before styling

Write down what the reader must answer: the current reading, a recent trend, a comparison, or a sensor's position. Use a Metric for a summary, Time series for changes, a Table for exact rows, and a Sensor map for geographic locations or positions on an image. Keep different engineering quantities identifiable with explicit labels and units.

For example, a useful layout can contain a structure image with markers, two trend panels, and a row of summary metrics. Do not add extra panels solely to fill empty space. A compact display still needs readable legends and enough chart height.

## Choose a dashboard theme

![Appearance settings for the dashboard canvas](../assets/screenshots/dashboard-appearance.png)

1. Open the saved dashboard and choose **Edit dashboard**.
2. Open **Dashboard actions → Dashboard settings → Appearance**.
3. Select a theme: Follow app, Paper, Ocean, Midnight, Graphite, Frost, Forest, Sand, Indigo, Sunrise, Mint, or Blueprint.
4. Review the canvas, chart colors, and default card appearance together.
5. Customize only the defaults that need to differ.
6. Close settings, inspect the whole dashboard, then save it.

Selecting a theme starts a fresh set of dashboard design defaults. Individual panel overrides remain independent. Check the result after changing a theme rather than assuming earlier dashboard-level customization will be retained.

Global **Appearance → Light/Dark/System** is a browser preference for the application. The dashboard's saved theme applies to its own canvas and defaults. They are separate settings.

## Customize the canvas and default cards

| Setting | Use | Check after changing it |
| --- | --- | --- |
| Background / text / accent colors | Coordinate the canvas and labels | Text, dropdowns, empty states, and links remain legible |
| Background pattern | Add dots, grid, or blueprint context | Pattern does not compete with charts |
| Background image | Show a structure or project context | Subject remains identifiable behind panels |
| Image opacity | Reduce or increase image prominence | Trend lines and values remain clear |
| Default panel appearance | Give inherited panels matching cards | Explicit panel overrides may look different |
| Reset dashboard design | Return dashboard defaults to Follow app | Review panel overrides separately |

Uploaded background images use the same size/type limits as image panels. URLs depend on the host remaining reachable. An uploaded image is retained in dashboard configuration; a linked image keeps its URL. Check exported configurations before sharing embedded photographs or private site information.

The content footer is transparent and follows the canvas, including in kiosk. Do not use a background image to carry the only copy of essential sensor labels.

## Start a panel from a preset

![Visualization-specific preset gallery inside the editor](../assets/screenshots/panel-styles.png)

1. Edit a panel or add a new one.
2. Select its visualization in the header.
3. Use **Browse styles** in the same sidebar. The gallery only shows presets for this visualization.
4. Select a preset and inspect the real-data preview.
5. Adjust its options where needed.
6. **Apply panel**, then save the parent dashboard.

There are 38 starting presets across the supported visualizations, not 38 unrelated chart engines. A preset changes presentation rather than the source query, unit, calculation, threshold boundaries, or panel position. If you change visualization, review the available groups again; controls that do not apply are not kept as active settings when applying the panel.

On a phone, use the editor's **Appearance** tab for the gallery and styling controls.

## Configure a panel card

Expand **Card and background**. The card styles include Default, Flat, Soft, Outlined, Elevated, Glass, Accent, Filled, and Gradient.

| Control | Practical effect |
| --- | --- |
| Background and opacity | Solid or transparent card surface |
| Text color | Panel-level text default |
| Accent color | Card emphasis, depending on its style |
| Border color | Edge separation from the canvas |
| Corners and shadow | Shape and depth of the card |
| Padding | Available internal breathing room |
| Title size/alignment | Hierarchy and placement of the panel title |
| Hide title in view mode | Useful for a photo or heading; retain descriptive configuration |
| Use inherited appearance | Clear card overrides and use dashboard defaults |

Glass depends on what is behind the card. Verify it on the actual canvas, not only on a blank editor preview. Too little contrast can hide axes or a No data message. Increase panel size rather than removing useful labels to make a dense chart fit.

## Choose colors deliberately

The 12 palettes provide coordinated series colors. **Dashboard settings → Appearance → Default chart palette** supplies defaults to charts in Palette mode. **Panel editor → Colors and thresholds** is the only local color editor: follow the dashboard or turn on **Use a palette for this panel only**. The style/card sidebar no longer contains a second palette selector. Selecting a palette does not recolor base/threshold rules or reset query/field colors.

Palette priority is sensor field override, query override, panel palette, dashboard palette, then the application fallback. Query colors are useful when several queries return the same field. Sensor field overrides affect that field across queries; use Automatic to remove one. Fixed identity colors do not follow dashboard palettes. Reference threshold lines are independent of series identity colors; selecting colored segments deliberately uses numeric status colors instead. Numeric widgets without Palette mode clear imported field colors when changing mode.

Use operators `>`, `≥`, `<` and `≤` for threshold color rules. The last matching rule wins, with base color for unmatched values. Move rules to control priority and check **Resulting color ranges**. Absolute thresholds compare source values; percentage thresholds use Min/Max. Time series show reference lines, with colored segments/both optional; bars color their readings and numeric widgets color their calculated values. Query, field and marker overrides narrow the panel defaults. See [Customize a panel step by step](panel-editor.md) for examples, all type-specific controls and inheritance troubleshooting.

Keep labels and values available alongside color. Panel thresholds are display settings, not notifying rules. See [color thresholds and value mappings](panels-and-queries.md#color-thresholds) and configure [alerts](alerts.md) separately.

## Visualization-specific choices

| Type | Available design direction | Avoid |
| --- | --- | --- |
| Time series / Area | Line interpolation, width/dash, points, fill opacity, axes, grid | Smoothing that encourages readers to infer unmeasured detail |
| Columns | Rounded columns, stacking, axes/grid | Stacking unrelated units |
| Metric | Centered, left, or inline; value/background color; sparkline | A summary without an identifiable calculation |
| Gauge | Arc, ring, segmented ring, dial; thickness | Ranges chosen only to make the value look favorable |
| Bar gauge | Solid, gradient, segmented | Different automatic ranges presented as direct comparisons |
| Table | Stripes, cell sizing, colored text/background, reading bars | Too many narrow columns with unreadable labels |
| Text / Image | Text alignment/size; image fit or cover | Cropping important plan edges |
| Sensor map | Shapes, labels, bound readings, geographic or image coordinates | Treating a picture as a surveyed geographic model |

## Add a sensor map step by step

![Sensor map editor with a fictional plan and a bound sensor marker](../assets/screenshots/sensor-map-editor.png)

Sensor maps show returned readings over OpenStreetMap or an uploaded photo, schematic or plan. Choose **Map background** first. Geographic maps use verified latitude/longitude; image plans retain percentage coordinates. Neither mode creates a three-dimensional structural model. See [OpenStreetMap controls](panels-and-queries.md#openstreetmap) for geographic setup.

1. Add a panel and select **Sensor map**.
2. Choose the InfluxDB source and query the sensors needed for this plan.
3. Run the query; verify that the series labels identify the intended sensors.
4. Choose **Image or plan** under **Map background**, then upload the plan or enter its direct HTTP/HTTPS image URL.
5. Add useful alternative text.
6. Choose **Add sensor marker**.
7. Give it a recognizable **Marker label** and choose its **Sensor series**.
8. Click the corresponding position on the preview image.
9. Review the displayed reading and unit against the query result.
10. Repeat for other sensors, apply the panel, and save the dashboard.

The next section explains precise placement. For a worked example using actual field selection steps, follow [Build a trend dashboard](examples.md#build-a-trend-dashboard), then use its query as the starting point for your map.

## Place and maintain markers

| Control | Meaning |
| --- | --- |
| Marker label | The human-readable label for this image position |
| Sensor series | The exact returned series providing its reading |
| Horizontal position (%) | Percentage from the left of the image |
| Vertical position (%) | Percentage from the top of the image |
| Marker shape | Circle, square, diamond, or triangle |
| Place on image | Select the marker for repositioning by clicking the preview |
| Remove marker | Remove this marker from the panel draft |
| Show marker labels | Show compact labels or rely on hover/focus details |

The top-left is 0%, 0%; the bottom-right is 100%, 100%. These positions follow the image through resizing and letterboxing. They are not physical distance or geographic coordinates. Sensor maps keep the image fully visible rather than cropping it.

You can configure up to 50 markers per panel. Series selection includes all sensors returned by the query, including sensors after its first 50 series. A missing series displays a dash rather than a fabricated number. Check the query, time range, and binding when this happens.

Markers inherit the bound field/query/panel formatting, calculation and threshold rules. Open **Marker thresholds** in a marker accordion and turn **Use default thresholds** off for its own limits, unit, precision or reducer. Marker overrides take precedence over field, query and panel defaults; a strain limit and a temperature limit can coexist in one map. Re-enabling inheritance removes that marker's local configuration from the draft. If a sensor is renamed in the source, review its binding; a label change alone does not bind a different series. If you replace the plan with a differently cropped or rotated image, reposition and verify every marker.

## Compare image choices

| Choice | Advantages | Responsibilities |
| --- | --- | --- |
| Upload PNG/JPEG/WebP/GIF | Travels with the dashboard and JSON export | Up to 512 KB and 16 million pixels; review before sharing |
| Direct image URL | Can use a larger externally hosted asset | Keep host available; no credentials in URL; browser embedding may need CORS |
| Image panel Fit inside panel | Keeps the complete photograph/plan | Empty bands may remain if aspect ratios differ |
| Image panel Fill panel | Uses all available card space | Edges may be cropped |
| Sensor map | Fits the complete plan and attaches readings | Verify every series and position |

## Validate before saving and handover

1. Check at least one raw result for each quantity and sensor group.
2. Confirm that displayed units and calculations match the intended interpretation.
3. Verify labels and threshold meaning against the monitoring plan.
4. Use the actual dashboard size, not just a large editor preview.
5. Check light/dark application appearance where Follow app is used.
6. Review mobile stacking and wide table scrolling.
7. Confirm that empty/error states remain legible against the chosen background.
8. For maps, verify image fit, marker positions, and missing-series behavior.
9. Apply panels, save the dashboard, leave edit mode, and reopen it.
10. If a report needs an image, wait for rendering and save a PNG/SVG snapshot.

Use [dashboard versions](dashboards.md#settings-and-versions) or an exported JSON copy before a large redesign. Restoring a version loads a draft; save after reviewing it. See [Troubleshooting](troubleshooting.md) if appearance and raw data disagree.
