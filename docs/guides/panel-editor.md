# Customize a panel step by step

This guide explains which settings to use, why a control may be hidden, and how panel defaults, query overrides and marker overrides work together. Admins and Editors can save configuration; Viewers can read dashboards and use the inspector. Screenshots use synthetic readings and example sensor names. Example limits demonstrate the controls; use limits approved for your own sensors and structures.

For type-specific walkthroughs and screenshots, use the [separate panel guides](panels/index.md).

## Start with the data

1. Open a dashboard and choose **Edit dashboard**.
2. Add a panel or choose **Panel actions → Edit**.
3. Set a descriptive title and choose the visualization before styling it.
4. Select the InfluxDB source, then use the builder or Flux/InfluxQL editor to select readings.
5. Choose **Run queries** and check the preview. Use **Query inspector → Data** to verify source values.
6. Choose the physical unit and precision. Formatting does not convert readings: a value stored in g must not simply be relabeled as Gal.
7. Configure series colors, threshold presentation and any overrides relevant to this visualization.
8. Choose **Apply panel**, then **Save dashboard**. Apply changes the draft; Save persists it.

One query can return several sensor series. Several queries can return the same `_value` field for different sensors. Controls follow the visualization and returned data rather than assuming one query means one sensor. Relevant controls remain available before results arrive; existing enabled options remain available to turn off.

## Choose the right visualization

| Visualization | Threshold behavior | Other useful controls |
| --- | --- | --- |
| Time series | Reference lines; optionally colored segments or both | Query colors, interpolation, stroke, sample points, axes, legend |
| Area chart | Reference lines; optionally colored line/fill bands or both | Fill opacity, solid/fading fill, stroke and axes |
| Bar chart | Color bars by their own readings; optional reference lines or both | Bar width, corner radius, value labels, axes |
| Metric | Color the calculated numeric value; optional background or sparkline | Calculation, text mode, layout, unit, precision |
| Gauge | Color the calculated gauge track/fill and value | Engineering Min/Max, gauge style and thickness |
| Bar gauge | Color each calculated reading's track | Calculation, range, solid/gradient/segmented appearance |
| Table | Color numeric text/background or cell gauges | Default/column display mode, labels, width, alignment and unit |
| Sensor map | Color each bound marker using inherited or marker-specific rules | Image/OSM background, bindings, positions, shape and labels |
| Text / Image | No numeric threshold behavior | Content, alignment, image fit and card appearance |

A plain Image panel cannot evaluate a sensor. Use **Sensor map → Image or plan** to place live sensor markers over a photo or drawing. Geographic and image-backed sensor maps share the same threshold behavior.

## Name queries without duplicate labels

Each non-table query has one **Series label** input above its editor. For separate acceleration queries, enter `ACC X`, `ACC Y` and `ACC Z`. Names do not change source fields or query text.

For one query returning several sensors, use a template:

| Label | Example | Use |
| --- | --- | --- |
| `${__field.labels.channel}` | `ACC-4Y-JALUR-B` | A channel tag identifies the sensor |
| `Deck · ${__field.labels.channel}` | `Deck · ACC-4Y-JALUR-B` | Add location context |
| `${__field.name}` | `strain` | Separate fields identify quantities |
| `$measurement · $tag_channel` | `bridge · ACC-4Y-JALUR-B` | Combine measurement and tag |

Leave the label empty for automatic names. Query labels override older imported field/global labels. Field settings has no duplicate chart-label input. Tables use **Field settings → Column label** instead; query labels do not rename table columns.

Duplicating a query copies its label, color and threshold configuration independently. Editing the duplicate does not change the original. Removing/omitting a query reindexes all these settings together. Original query identity survives partial failures, Worker rendering and table selection.

## Understand the appearance levels

| Location | Controls | Does not change |
| --- | --- | --- |
| Global Light/Dark/System | Browser application appearance | Saved dashboard design |
| Dashboard Appearance | Canvas, default cards, default chart palette | Explicit panel/query/marker choices |
| Panel Card and background | One card's surface | Numeric status or series identity colors |
| Panel Colors and thresholds | Series identity, threshold scopes and display | Source query or notification rules |

The panel sidebar has one color configuration location. Changing a palette never recolors threshold rules. A style preset may change its own presentation choices; review these settings afterward.

## Series identity colors versus threshold limits

These answer different questions:

- **Series colors:** which sensor/query am I looking at?
- **Thresholds:** where are its limits, or what color should its current value have?

On time-series/area/bar panels, choose **Series colors → Palette** or **Fixed color** independently of **Threshold display**. A chart can therefore keep different query colors while displaying reference lines. Selecting colored segments deliberately replaces the curve's identity color with status colors where rules match.

### Dashboard and panel palettes

Leave **Use a palette for this panel only** off to inherit **Dashboard settings → Appearance → Default chart palette**. Turn it on to choose a palette for this panel. Turning it off restores inheritance without changing limits.

Palette priority is **sensor field override → query color → panel palette → dashboard palette → application fallback**. Use **Automatic** to remove a particular override. An automatic color picker does not claim that every series from a multi-sensor query has the same color.

For queries all returning `_value`, set **Color for query A/B/…**. An advanced `_value` field color would affect every query with that field. If one query returns several channels, leave its query color Automatic to allow separate palette colors. Query colors are inactive in Fixed identity-color mode.

![Palette inheritance and per-query colors in the panel editor](../assets/screenshots/panel-palette-inheritance.png)

## Choose a threshold scope

Use **Threshold settings for** when the panel has multiple queries or a saved query override:

1. **Panel defaults** configures shared limits.
2. Select **Query A/B/…** to inspect a particular query.
3. Leave **Use default thresholds** on to follow the panel.
4. Turn it off to set independent limits and, for charts, a threshold display for that query.
5. Optional formatting overrides can supply a unit, decimal precision and numeric calculation. Leave them inherited when the source field/panel already defines them correctly.

For example, query A can display reference limits, query B can color its bars/segments, and query C can turn its threshold display off. Limits are not automatically copied across unrelated sensors. Choose the target query before changing rules.

Returning to inherited thresholds removes that local override from the draft. Later panel-default changes then apply again. Query-specific limits remain independent while their override is enabled.

## Configure time-series and area limits

Choose **Threshold display**:

| Choice | Result |
| --- | --- |
| Off | No limits or status-colored segments |
| Reference lines | Horizontal limit lines; curve colors remain sensor/query identity colors |
| Color line and area segments | Curve/fill colors follow matching numeric ranges |
| Lines and value colors | Both references and numeric coloring |

Time series and areas use reference lines when older threshold-color configurations are opened; the old conditions remain intact. You can explicitly choose colored segments to retain that presentation. Choose a line style and toggle threshold labels in the panel defaults. A query-specific reference label includes its query letter; duplicate common boundaries are drawn once on the applicable axis.

Percentage thresholds are converted through the selected range before placing their lines. Right-axis series place their limits on their own axis. Limits outside explicit/automatic visible Min/Max may be outside the plot; widen the range deliberately if you need to display them. The application does not silently alter queries, aggregations or chart bounds to force a line into view.

A shared `_value` field is not independently assignable to two axes merely by changing query labels. Right-axis assignment remains field-based. Separate incompatible physical quantities into different panels or return distinct fields with the appropriate axis assignment.

## Create threshold rules with operators

Choose an operator, boundary and color for each rule:

| Operator | Meaning | At exactly 80 |
| --- | --- | --- |
| `> 80` | Greater than | Does not match |
| `≥ 80` | Greater than or equal | Matches |
| `< 80` | Less than | Does not match |
| `≤ 80` | Less than or equal | Matches |

Base color is used where no rule matches. Rules run top to bottom; **the last matching rule wins**. Move rules with the arrow buttons and review **Resulting color ranges**. Duplicate comparison/value pairs are rejected, but different operators may share a boundary. An incomplete numeric input can remain in the draft without breaking the preview; Apply still rejects invalid configuration.

For increasing load, use a green base, `≥ 60` yellow, then `≥ 80` red. Values below 60 are green, 60 through values below 80 are yellow, and 80 or above are red. Put red below the broader yellow rule. For signed excursions, a green base with `< -10` blue and `> 10` red leaves -10 through 10 green, including the boundaries.

**Absolute** compares source values. **Percentage of range** compares the position between Min/Max. With Min 100 and Max 200, `> 60%` means greater than 160 in source units. A ratio defaults to a 0–1 range; other units default to 0–100 unless overridden. Set explicit ranges for engineering values.

![Explicit threshold operators, priority actions and resulting color ranges](../assets/screenshots/panel-threshold-operators.png)

Existing starting bounds remain inclusive `≥` rules. The editor orders legacy bounds before presenting explicit operators; subsequent shown priority is preserved. Thresholds do not send notifications: configure [alerts](alerts.md) independently.

## Give every sensor-map marker its own limits

1. Select **Sensor map**, choose an image plan or OpenStreetMap, run the query and bind each marker to its **Sensor series**.
2. Open the marker accordion and find **Marker thresholds**.
3. Leave **Use default thresholds** on to follow that sensor's query override, or panel defaults when the query has none.
4. Turn it off for independent marker rules. Choose fixed/threshold coloring, base color, comparison operators and their priority.
5. Open **Unit, precision and calculation overrides** when this marker needs a different unit, display precision or reducer. Configure Min/Max for percentages.
6. Apply and save. Position, shape and series binding remain unchanged.

Example: a strain marker can turn red at `≥ 200 µε`, while a temperature marker turns red at `≥ 40 °C` in the same plan. Even two markers bound to the same series can have different limits. Unit labels do not convert readings; select the correct source series and scale before configuring limits.

Threshold priority is **marker override → field override → query override → panel defaults**. Formatting starts with the source field/panel and can be replaced by explicit local overrides. A missing series displays a muted dash rather than a fabricated reading. A source null, value mapping or no-data alert is a separate concern; threshold coloring does not imply sensor availability or structural certification.

## Give a field or table column its own limits

Open **Field settings**, select the field, and expand its **Field thresholds** section. Turn **Use default thresholds** off for independent rules. A field override applies to that returned field across queries, so it is more specific than query-level defaults. A marker override remains more specific still.

Use the existing field unit, precision and range controls; they are not duplicated inside the threshold editor. Metrics/gauges can also override that field's calculation. Tables compare cells directly and do not offer a reducer. On charts, select that field's reference lines, colored segments/bars, both or Off. Choose per-query rules instead when several queries share `_value` but need different limits.

## Metrics, gauges, bar gauges and tables

For a **Metric**, thresholds normally color its calculated numeric value. Text/layout controls can instead show a background or hide color deliberately. Set Calculation first: Latest non-null skips missing readings, while Average summarizes the requested window. A query override can use a different calculation without changing source query text. Sparkline choices appear when history is available, or an existing sparkline needs turning off.

For **Gauge/Bar gauge**, the calculated value controls the track/fill color. Set engineering Min/Max, style and thickness. Query-specific ranges affect that query's gauge. A clipped track does not mean the stored value was changed; verify the number and inspector.

For **Bar chart**, choose Color bars by value, reference lines, both or Off. The maximum width and optional value labels affect drawing only. There is no line interpolation or sample-point control on a bar chart.

For **Table**, choose Colored text, Colored background or a cell gauge before configuring numeric colors. Rules compare each cell in the selected query; no meaningless chart-summary calculation selector is shown. Column settings retain labels, unit, precision, width, alignment and cell display. Tables scroll through returned rows; inspector pagination remains separate.

Value mappings use first-matching priority and can override numeric-widget display colors. Review **Value labels** if a value does not follow its expected threshold color. Graph shapes/reference limits remain numerical even when a tooltip formats a mapped text label.

## Other chart customization

- Show sample points to reveal drawing samples; their size control appears when enabled. Dense history is easier to read with points off.
- Stroke, width and interpolation apply to line/area charts. Smooth/step options are drawing choices, not new measurements.
- Solid/fading area fill and opacity control identity-colored areas. Numeric color bands supply their own fill colors.
- Maximum bar width limits a bar within its category slot. Overlapping value labels are hidden.
- Stacking is available for multiple returned series, unknown results or existing stacking that needs disabling. Use comparable quantities and units. Colored line/area bands follow cumulative height; tooltips retain each series' own reading.
- Hiding axes also hides irrelevant grid/title controls. Min/Max still control the drawing scale.
- Tooltip comparison controls are hidden for one returned series because nearest/all show the same reading.
- Without returned fields, run the query before editing field overrides. Controls remain disabled rather than presenting misleading empty choices.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Dashboard palette changes do nothing | Panel palette, query/field colors, fixed identity mode or deliberately colored threshold segments |
| All ACC queries share one color | Shared `_value` field color, fixed mode or a deliberately shared query override |
| A marker uses the wrong limit | Series binding, marker override, query override, unit and calculation |
| A high value uses warning instead of danger | Last matching rule wins; place the narrower danger condition lower |
| A boundary keeps its old color | Strict `>`/`<` versus inclusive `≥`/`≤` |
| A line is absent | Its query display is Off, threshold out of visible range, empty query result or wrong axis assignment |
| A label affects several channels | Use a tag template or separate labeled queries |
| A percentage boundary is unexpected | Local Min/Max, field range, unit scale and inherited settings |
| A control disappears | Selected visualization, series count, history or display settings changed |
| A marker changes after panel rules change | It is inheriting defaults; enable a marker override to keep independent limits |
| Closing the editor did not save | Apply panel, then save dashboard |

Help tooltips supplement visible labels. On mobile, switch between Data & preview and Appearance; the save sequence and inheritance rules remain the same.
