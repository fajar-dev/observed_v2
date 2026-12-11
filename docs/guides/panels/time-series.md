# Time-series panels

Compare sensor response over time, such as acceleration, strain, inclination or displacement. Use separate panels or distinct fields/axes for incompatible physical quantities.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Time-series panels: example result](../../assets/screenshots/panels/time-series-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Select **Time series**, choose the source, and run a query returning time and numeric readings.
2. Give each query a Series label. For multiple channels in one query, use a channel-tag template.
3. Set units/precision to match the stored scale, then configure Graph and axes.
4. Choose Series colors for identity. Set Threshold display to Reference lines, colored segments, both or Off.
5. Use Threshold settings for to target a query, or Field settings for a returned field. Check the tooltip/inspector before applying.

![Time-series panels: editor controls](../../assets/screenshots/panels/time-series-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Series colors | Palette or Fixed color. Query colors identify individual queries; advanced field colors apply across queries sharing that field. |
| Reference lines | Show numeric boundaries on the series axis. Query/field scopes can use different limits, line styles and label visibility. |
| Colored segments | Optional status coloring along the value axis, independent of palette selection. Both also draws reference limits. |
| Line interpolation | Linear, Smooth, Step before or Step after. This changes drawing, never source readings. |
| Stroke / width | Solid, dashed or dotted strokes, with an explicit width. Dense drawings can use thinner strokes. |
| Sample points / size | Show drawing samples and choose their size. Turn points off for dense histories. |
| Axes / grid / bounds | Control visibility and Min/Max. Limits outside visible bounds may not appear; widen the range deliberately. |
| Right axis fields | Assign returned fields to the other axis. Query labels do not turn a shared _value field into separate axis fields. |
| Stacking | Adds compatible series at equal timestamps. Colored bands on a stack follow cumulative height. |
| Legend / tooltip | Placement, list/table, calculations and nearest/all series. Redundant comparison controls hide for one series. |

## Worked example

For ACC X and ACC Y queries, keep blue/green identity colors. Give query X reference limits at > 0.02 g and query Y at > 0.04 g only if those are the approved example scales. Distinct rules do not change the source query or time range.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No line | Check field types, time bounds, hidden fields, query failures and source availability. |
| Limit missing | Check target query/field, Threshold display, axis assignment and visible Min/Max. |
| Curve appears smoothed | Choose Linear and inspect original values; interpolation does not create measurements. |
| Same color everywhere | Check fixed mode, a shared field color or deliberately selected status coloring. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
