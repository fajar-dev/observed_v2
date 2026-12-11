# Metric panels

Highlight one calculated value per returned series. A metric summarizes the query result window; its value is not necessarily a newly received reading.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Metric panels: example result](../../assets/screenshots/panels/metric-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Metric** and run the source query. Name separate query series clearly.
2. Select Calculation before choosing limits: Latest value, Latest non-null, Average, Min, Max, Total or Count.
3. Set unit and precision. Verify a known reading in Query inspector.
4. Choose metric layout, text mode and color display. The normal threshold target is the numeric value.
5. Configure panel/query/field rules. Enable a sparkline only when the result contains history.

![Metric panels: editor controls](../../assets/screenshots/panels/metric-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Calculation | Determines which returned value is colored. Latest non-null skips missing readings; Average can hide short peaks. |
| Metric layout | Centered, left or inline arrangement for the label and value. |
| Text mode | Auto, Value, Name, Value and name or None. Explicit query labels appear in Auto. |
| Color display | Value, Background or None. None with no sparkline hides unused color configuration. |
| Sparkline | Optional small history behind the metric. A latest-only query cannot produce a trend. |
| Scopes | Each query/field can have its own thresholds, fixed color, formatting and reducer. Field rules are more specific. |
| Value mappings | Mapped text/color can replace the numeric display; mappings use their own first-match priority. |

## Worked example

For a peak-acceleration metric, use Maximum over the intended window and the unit stored by the source. A separate temperature query can use Latest non-null with its own limits and unit. Query colors from a time-series palette are not the metric status-color control.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Value is not the latest | Check Calculation, returned time order and query window. |
| No label | Check text mode and Series label. |
| Unexpected color | Check query/field overrides, mappings and the chosen calculation. |
| No sparkline | The query may return one reading or no usable history. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
