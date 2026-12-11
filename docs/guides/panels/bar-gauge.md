# Bar-gauge panels

Compare calculated sensor values using horizontal tracks. A bar gauge summarizes each series; it is different from a bar chart of individual categories/timestamps.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Bar-gauge panels: example result](../../assets/screenshots/panels/bar-gauge-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Bar gauge** and confirm the returned series identities.
2. Set Calculation, unit, precision and Min/Max.
3. Choose Solid, Gradient or Segments for the track.
4. Configure numeric thresholds and any query/field range overrides.
5. Allow enough panel height for every sensor label and track.

![Bar-gauge panels: editor controls](../../assets/screenshots/panels/bar-gauge-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Calculation / range | Determine the numeric summary and normalized track length. |
| Track style | Solid, Gradient or Segments; this is a track presentation, not a source aggregation. |
| Numeric coloring | Fixed or operator-driven status colors apply to each calculated track. |
| Local overrides | Query/field settings can change limits, unit, precision, calculation and range independently. |
| No time axes | Line interpolation, time-axis legends and bar-chart widths are not bar-gauge controls. |

## Worked example

Compare calculated strain across a small group with a common approved range, or apply per-query ranges when the sensors differ. Keep units visible; equal track lengths in different ranges do not mean equal physical values.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Tracks have equal length but different values | Check per-series ranges and units. |
| Rows are clipped | Increase height or reduce the number of displayed sensors. |
| Expected a time history | Use a time-series or bar chart instead. |
| One track changes color unexpectedly | Inspect its reducer, local rules and mappings. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
