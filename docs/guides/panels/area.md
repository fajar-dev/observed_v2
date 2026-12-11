# Area-chart panels

Emphasize the magnitude and shape of a sensor signal while retaining its time relationship. Filled regions are presentation, not integrated displacement, energy or engineering calculations.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Area-chart panels: example result](../../assets/screenshots/panels/area-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Area chart**, verify the source query and readable series labels.
2. Set the physical unit and inspect the original readings, including negative values.
3. Choose series colors, stroke/interpolation and Fill opacity.
4. Use Solid or Fade to transparent for identity-colored areas. Choose reference thresholds independently.
5. If selecting colored threshold segments, review the resulting value bands. Avoid stacking unrelated sensors or units.

![Area-chart panels: editor controls](../../assets/screenshots/panels/area-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Fill opacity | Controls the strength of the area fill; reduce it to keep several overlapping signals readable. |
| Area fill style | Solid or Fade to transparent for ordinary series colors. Status bands supply their own colors when segment coloring is enabled. |
| Stroke / points | Line width, stroke, interpolation and optional sample points remain available. |
| Reference thresholds | Keep identity fills and draw limit lines, or choose segments/both for numeric status bands. |
| Stacking | Adds values, rather than merely overlapping areas. Use compatible units; signed stacks retain sign. |
| Axes / legend | Use the same axis, range, legend and tooltip controls as time series. |

## Worked example

Use one area for north-deck strain and another for south-deck strain with low opacity. Keep reference lines for approved limits. Select Both only when colored bands help the monitoring decision; a filled chart is not a safety certificate.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Fill hides another series | Lower opacity, use thinner outlines or separate panels. |
| Threshold fill has horizontal colors | Status bands follow the value axis; this is different from a fading identity fill. |
| Stacked values are larger | Stacking is a sum. Turn it off when comparing independent readings. |
| Fade seems ignored | Colored threshold segments intentionally use numeric band colors. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
