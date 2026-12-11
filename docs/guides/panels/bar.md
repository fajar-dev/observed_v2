# Bar-chart panels

Compare discrete numeric readings or categories. Bars are usually easier to read for a bounded set of samples than for dense high-frequency acquisition history.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Bar-chart panels: example result](../../assets/screenshots/panels/bar-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Bar chart** and run a query returning the values you want to compare.
2. Check whether the returned categories/timestamps and sensor fields are meaningful for a bar view.
3. Set units, precision and identity colors. Adjust maximum bar width and corner radius.
4. Enable value labels only when the panel has enough room.
5. Choose threshold bar colors, reference limits, both or Off, and select query/field overrides where necessary.

![Bar-chart panels: editor controls](../../assets/screenshots/panels/bar-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Maximum bar width (%) | Caps each bar within its category slot. Empty means automatic width; it does not filter rows. |
| Bar corner radius | Rounds drawn corners without changing values. |
| Show values above bars | Displays formatted readings; overlapping labels can be hidden for readability. |
| Threshold display | Color bars by their own value, draw reference lines, combine them or hide thresholds. |
| Query / field scope | Use query limits for shared _value fields; field limits apply to that field across queries. |
| Stacking / axes | Stack only comparable quantities; choose bounds and axis visibility deliberately. |
| No line controls | Interpolation, line stroke and sample-point size do not apply to bars. |

## Worked example

Compare the most recent strain readings for a small sensor group. Use a maximum width such as 60% for spacing, show labels when readable, and configure approved warning/danger rules. A time-series panel is preferable for continuous 100 Hz history.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Too many narrow bars | Narrow the authored query/window or choose a time-series visualization. |
| Labels disappear | There may not be enough space; enlarge the panel or disable labels. |
| Bars share one color | Review fixed identity mode, query/field colors and whether value coloring is enabled. |
| Wrong boundary color | Verify strict/inclusive operators and the last matching rule. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
