# Customize a panel step by step

This guide explains which settings to use, why a control may be hidden, and how dashboard colors, chart palettes, query colors and threshold rules work together. It applies to Admins and Editors. Viewers can read dashboards and use the inspector, but cannot save panel configuration.

The screenshots below use synthetic strain readings and example sensor names.

## Start with the data

1. Open the dashboard and choose **Edit dashboard**.
2. Add a panel or use its **Panel actions → Edit** menu.
3. Give the panel a short title describing the quantity or location, such as `North deck acceleration`.
4. Choose a visualization before choosing its appearance. The editor shows the controls supported by that visualization.
5. Select the InfluxDB source. Use the query builder or the Flux/InfluxQL code editor to select the sensor readings.
6. Choose **Run queries**. Check the preview and, when necessary, **Query inspector → Data** for the original returned values.
7. Set the physical unit and precision. A unit formats a value; it does not convert a measurement. For example, a reading stored in g must not simply be relabeled as Gal.
8. Customize the appearance, choose **Apply panel**, then **Save dashboard**. Applying changes the dashboard draft; saving persists it.

A query is not necessarily a sensor. One query can return many channels; several queries can return the same field name for different channels. The editor uses the returned series to decide whether comparison controls are useful. Before results arrive, it keeps relevant controls available rather than assuming that one query means one series. Options already enabled remain available so you can turn them off.

## Choose the right visualization

| Visualization | Suitable use | Controls to start with | What does not apply |
| --- | --- | --- | --- |
| Time series | Compare sensor values over time | Line interpolation, stroke, points, axes, legend, palette or thresholds | Area fill and bar width |
| Area chart | Show the magnitude and shape of a signal | Fill opacity, solid/fading fill, stroke, axes and legend | Bar width; fading fill is not used in threshold mode |
| Bar chart | Compare discrete readings/categories | Maximum bar width, corner radius, values above bars, axes | Point size and line interpolation |
| Metric | Emphasize a calculated current value | Calculation, text/layout, value/background color, optional sparkline | Axes and chart palettes |
| Gauge | Show a value against an engineering range | Calculation, Min/Max, gauge style, thickness and thresholds | Chart palette and stacking |
| Bar gauge | Compare calculated readings against a range | Calculation, Min/Max, solid/gradient/segmented track | Time axes and stacking |
| Table | Read returned columns and exact rows | Header, row density, alignment and per-column overrides | Query series labels, line/area options |
| Sensor map | Locate readings on a map or structural plan | Map/image, sensor bindings, marker label/position, calculation and colors | Time axes and chart palettes |
| Text | Explain structural context or operating instructions | Content, size, alignment and card appearance | Queries, units and numeric colors |
| Image | Display a structural photo or drawing | Source/upload, description, image fit and card appearance | Queries and thresholds |

See [sensor maps and image layouts](dashboard-design.md#visualization-specific-choices) for geographic/image placement and [panel types](panels-and-queries.md) for the remaining renderer behavior.

## Name queries without duplicate labels

Each non-table query has one **Series label** input directly above its editor. For separate X/Y/Z acceleration queries, enter `ACC X`, `ACC Y`, and `ACC Z`. This changes their displayed names, not their query text, source fields or stored measurements.

For one query returning several sensors, use a template instead of assigning the same plain name to every sensor:

| Label | Example result | When to use it |
| --- | --- | --- |
| `${__field.labels.channel}` | `ACC-4Y-JALUR-B` | The channel tag already identifies the sensor |
| `Deck · ${__field.labels.channel}` | `Deck · ACC-4Y-JALUR-B` | Add a location before the channel |
| `${__field.name}` | `strain` | A separate field identifies each quantity |
| `$measurement · $tag_channel` | `bridge · ACC-4Y-JALUR-B` | Combine measurement and a tag |

Leave the input empty for automatic names. An explicit query label takes precedence over older imported field/global names. Field settings does not provide a second chart-label input. For a Table, use **Field settings → Column label** instead; query labels do not rename table columns.

Duplicating a query copies its label and query color. Removing a query keeps the remaining settings attached to their original queries. Blank queries are excluded when applied, with labels/colors reindexed together. Inspector results keep their original field names.

## Understand the three appearance levels

| Location | Purpose | What it does not change |
| --- | --- | --- |
| Global Appearance: Light/Dark/System | Browser preference for the application | Saved dashboard design |
| Dashboard settings → Appearance | Canvas, default cards and **Default chart palette** | Explicit panel palettes, fixed colors or threshold rules |
| Panel editor | One panel's card and visualization | Other panels or dashboard defaults |

**Card and background** changes the panel surface, not the sensor colors. **Colors and thresholds** is the single place for chart color mode, palette inheritance, query colors and sensor color overrides. The style sidebar has no second palette editor.

Changing a palette does not recolor threshold rules. Choosing a style preset can apply its own presentation choices; inspect **Colors and thresholds** afterward, especially if a preset specifies a local palette. Dashboard theme changes do not erase explicit panel choices.

![Palette inheritance and per-query colors in the panel editor](../assets/screenshots/panel-palette-inheritance.png)

## Choose one color strategy

### Palette: distinguish sensors

Use **Palette** for comparisons where each series should keep a recognizable identity.

1. Open **Colors and thresholds → Color mode → Palette**.
2. Leave **Use a palette for this panel only** off to follow the dashboard's default chart palette.
3. Turn it on only when this panel needs a different coordinated palette. Select a palette there; it applies only to this panel.
4. For multiple queries, set **Color for query A/B/…** to give each query a fixed identity in Palette mode. All series from that query share the selected query color.
5. Use **Advanced: sensor field colors** only when a returned field needs its own override. Field overrides apply to that field across queries. They are not per-channel overrides when several channels use the same field.

In Palette mode, priority is **sensor field override → query override → panel palette → dashboard palette → application fallback**. **Automatic** removes only the chosen override. Turn the panel-only palette off to restore dashboard inheritance; existing query/sensor overrides remain explicit until reset.

For ACC X/Y/Z queries all returning `_value`, use query colors rather than assigning one `_value` field color. A field override would color all three. If one query returns several channels, leave query color Automatic to use the palette separately for those series.

### Fixed color: one visual identity

Use **Fixed color** when the panel should use a single selected series color. Query palette overrides are inactive in this mode. Chart palette overrides remain saved but are inactive in Fixed/Threshold modes. For numeric widgets without Palette mode, changing mode clears imported fixed field colors so the chosen mode can take effect. This does not change query labels, units or threshold conditions.

### By thresholds: color depends on a condition

Use **By thresholds** when color expresses the reading's relationship to an engineering limit. Thresholds are display rules; they do not send notifications. Configure [alert rules](alerts.md) separately.

For a line/area chart, colors change along the drawn value axis as the curve enters a matching range. A bar uses its own reading. A metric or gauge uses the selected calculation. Stacked line/area colors follow cumulative height; the tooltip continues to show each series' own value.

Custom value-mapping colors can override a metric/table display color. Review **Value labels** if a numeric widget does not follow its threshold color; mappings use their own first-matching priority.

A metric set to **Color display → None** with no sparkline has no color controls because no numeric color is drawn. Tables expose colors only when the default or a column uses colored text, colored background or a cell gauge. Mapping colors are unavailable when that visualization would ignore them.

## Create threshold rules with operators

Choose a base color and add a comparison, value and color for each rule:

| Operator | Meaning | At exactly 80 |
| --- | --- | --- |
| `> 80` | Strictly greater than 80 | Does not match |
| `≥ 80` | Greater than or equal to 80 | Matches |
| `< 80` | Strictly less than 80 | Does not match |
| `≤ 80` | Less than or equal to 80 | Matches |

The base color is used when no rule matches. Rules run from top to bottom; **the last matching rule wins**. Use the up/down buttons to set priority. The **Resulting color ranges** preview shows the disjoint ranges produced by all rules, including exact boundary values when needed. Duplicate comparison/value pairs are rejected. Different operators may share a value.

![Explicit threshold operators, priority actions and resulting color ranges](../assets/screenshots/panel-threshold-operators.png)

### Example: increasing load

Set the base to green. Add `≥ 60` yellow, then `≥ 80` red. The result is green below 60, yellow from 60 up to but excluding 80, and red at 80 and above. Keep the red rule below the yellow one; reversing them would let yellow override red for values at or above 80.

### Example: both negative and positive excursions

Set the base to green. Add `< -10` blue and `> 10` red. Values from -10 through 10 remain green, including the boundaries. Change to `≤ -10` and `≥ 10` if the limits themselves should also change color. Signed readings are compared as returned; thresholds do not silently apply an absolute-value function.

### Absolute values versus percentages

**Absolute** compares the source value. **Percentage of range** compares its position between Min and Max. With Min 100 and Max 200, `> 60%` means strictly greater than 160 in source units. A value exactly 160 keeps the previous matching/base color. Set an explicit range to avoid confusing sensor units with percentages. A ratio unit defaults to a 0–1 range; other units default to 0–100 unless overridden.

Existing dashboards with starting-value thresholds continue to work as inclusive `≥` conditions, ordered by their numeric boundary until edited. Opening the editor represents those ordered starting values as explicit `≥` rules, preserving their colors. The shown order then controls priority, including after values are edited.

## Customize line, area and bar charts

- **Show sample points** reveals original drawing samples; **Sample point size** appears when points are enabled. Dense history is easier to read with points off.
- **Stroke style**, **Line width** and **Line interpolation** apply to line/area charts. Smooth curves are visual interpolation, not additional measurements. A step is useful when readings hold their value until the next sample.
- **Area fill style** offers solid or fading fill in Fixed/Palette modes. **Fill opacity** sets its strength. Threshold mode uses the threshold bands for the area rather than a separate fading color.
- **Maximum bar width (%)** limits a bar within its category slot. Leave it empty for automatic width. **Show values above bars** adds formatted readings; overlapping labels are hidden to preserve readability.
- **Stacking** is useful only for compatible quantities with the same units. It appears when multiple series are returned, results are not known yet, or existing stacking needs to be turned off. One query returning several channels can therefore expose stacking.
- **Show axes** controls axis visibility. Grid and axis-title controls disappear when axes are hidden. Min/Max remain useful for controlling the drawing scale.
- **Right axis fields** is available when several fields can be separated, or an existing assignment needs editing. Different query labels do not make a shared `_value` field independently assignable to axes.
- **Tooltip mode** is shown when several series can be compared. With one returned series, nearest/all produce the same reading, so the redundant selector is hidden.

## Customize metrics, gauges and tables

For metrics/gauges, start with **Calculation**, **Unit**, and **Decimals**. Latest non-null skips missing readings; Average summarizes the returned window. A custom query label is visible in a metric's automatic text mode. Text mode Value/None can deliberately hide it.

A sparkline requires history. A query that returns only one latest reading cannot produce a trend; the editor hides an unused sparkline choice after such results arrive, while keeping an already configured sparkline available to turn off.

For gauges, choose a style and set Min/Max to the engineering range. A clipped gauge track is not evidence that the underlying reading was changed; verify the number and inspector. Metric/gauge threshold coloring uses the same operator/priority rules as charts.

For tables, customize the default appearance first, then select a column in **Field settings** for its label, unit, precision, alignment, width, cell display or value mappings. Numeric colors compare each cell; no series-summary Calculation control is shown. The table scrolls through returned results; it does not add dashboard panel pagination.

No returned fields yet means there is nothing to customize. Run the query first; field selectors stay disabled until results are available. Inspect the actual `_field`/column names before creating overrides.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Dashboard palette changes do nothing | Panel-only palette, query/field overrides, and whether the chart uses Fixed/Threshold mode |
| All ACC queries have the same color | A shared field color override or intentionally fixed color mode |
| A high reading has the warning rather than danger color | Last matching rule wins; place the danger rule below the broader warning rule |
| A boundary reading keeps its color | Check strict `>`/`<` versus inclusive `≥`/`≤` |
| A hidden option was available before | Visualization, returned series count, axes, history, text/color or table-cell mode changed |
| A custom label changes every channel's name | Use a channel-tag template or split the sensors into separately labeled queries |
| A percentage threshold looks wrong | Explicit Min/Max, unit scale and field-level range overrides |
| A custom option returns after switching back | The draft retains choices while exploring; Apply removes options unsupported by the selected visualization |
| The dashboard looks unchanged after closing the editor | Apply the panel, then save the dashboard |

Use the small help buttons beside form labels for focused explanations. Labels remain visible; tooltips supplement them rather than replacing them. On mobile, switch between **Data & preview** and **Appearance**, then apply/save in the same order.
