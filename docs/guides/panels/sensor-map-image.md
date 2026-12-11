# Image-plan sensor-map panels

Place live sensor readings over a photo, bridge schematic or floor plan. Thresholds color markers, not the underlying picture.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Image-plan sensor-map panels: example result](../../assets/screenshots/panels/sensor-map-image-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Sensor map**, then Map background → Image or plan. Upload a supported plan or enter its direct HTTP/HTTPS image URL.
2. Query the sensors, run the preview and verify their series names.
3. Add each marker, bind Sensor series, set a readable marker label and choose its shape.
4. Use Place on image or horizontal/vertical percentages to position it.
5. Open Marker thresholds. Follow defaults or configure independent limits and optional unit/precision/calculation overrides.

![Image-plan sensor-map panels: editor controls](../../assets/screenshots/panels/sensor-map-image-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Image source / alternative text | The plan must be available to dashboard viewers. Alternative text explains its purpose. |
| Position (%) | Coordinates are relative to the displayed image. They are not surveyed geographic coordinates. |
| Shape / labels | Circle, square, diamond or triangle; show labels or rely on hover/focus details. |
| Inheritance | Marker rules override field rules, which override query rules, then panel defaults. |
| Marker overrides | Each marker can have its own base/fixed color, comparisons, priority, percentage range and numeric formatting. |
| Shared source | Even two markers bound to the same series can use different limits. |
| Missing series | Displays a muted dash, never a fabricated zero or recovery state. |

## Worked example

Keep a strain marker and a temperature marker on one plan. Bind their actual source series, then configure separate approved limits, such as illustrative >= 200 µε and >= 40 °C. A unit label alone never converts a source reading.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Marker has the wrong color | Check binding, reducer, marker override, field rules, query rules and panel defaults in that order. |
| Marker moved after replacing the plan | A differently cropped/rotated image needs reviewed coordinates. |
| Color changed after default edits | That marker is inheriting; enable a local override for independent limits. |
| No marker on the photo | Check image loading, marker position and source-series selection. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
