# Gauge panels

Show a calculated sensor value against an explicit engineering range. The fill/track color follows numeric threshold rules, rather than time-series line or palette behavior.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Gauge panels: example result](../../assets/screenshots/panels/gauge-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Gauge**, query the intended sensors and select a calculation.
2. Set the physical unit, precision and meaningful Min/Max.
3. Choose Arc, Ring, Segmented or Dial and a thickness.
4. Configure shared thresholds or choose a specific query/field for independent rules and ranges.
5. Review values below/above the range and missing data before saving.

![Gauge panels: editor controls](../../assets/screenshots/panels/gauge-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Min / Max | Define gauge geometry. A clipped track does not mean the stored number was altered. |
| Calculation | Latest/non-null, average, extrema, total or count over the returned data. |
| Gauge style | Arc, Ring, Segmented or Dial, with thin/normal/bold thickness. |
| Thresholds | Color the calculated gauge fill/track and numeric value using ordered operator rules. |
| Query / field overrides | Different sensors can use different ranges, calculations, precision and physical units. |
| Mappings | Mapped labels/colors may explain statuses. They do not change the numeric geometry. |

## Worked example

Use a tilt gauge with a range from -1 to 1 degree only when that matches the monitoring design. Apply approved signed lower/upper rules. Another gauge series can use a different range through its query override.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Track stops at an edge | The value is outside the configured range; inspect the displayed number. |
| Gauge is misleading | Check unit scale, reducer and engineering Min/Max. |
| Multiple gauges have identical limits | Select each query/field override rather than editing only panel defaults. |
| Color disagrees with a line chart | Compare the gauge calculation with the chart’s individual readings and scopes. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
