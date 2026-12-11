# OpenStreetMap sensor-map panels

Place sensor markers using verified latitude/longitude over OpenStreetMap. Geographic placement and threshold/color settings are independent.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![OpenStreetMap sensor-map panels: example result](../../assets/screenshots/panels/sensor-map-openstreetmap-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Sensor map → OpenStreetMap** and query the required sensor series.
2. Add markers and bind each series. Set latitude/longitude or place/drag the marker on the map.
3. Choose an initial center/zoom, fit to markers when useful, and verify the actual installation coordinates.
4. Configure shared or marker-specific thresholds exactly as on image plans.
5. Save and verify the map on the network used by the monitoring workstation.

![OpenStreetMap sensor-map panels: editor controls](../../assets/screenshots/panels/sensor-map-openstreetmap-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Coordinates | Latitude -85 to 85 and longitude -180 to 180, supplied together. Verify positions rather than inferring them from an image. |
| Viewport | Saved center/zoom, marker fitting and map controls affect presentation only. |
| Tiles / attribution | Default OSM tiles require network access. Custom approved tile URLs retain the required attribution and placeholders. |
| Marker thresholds | Independent limits, unit, precision and calculation with marker > field > query > panel priority. |
| Mode switching | Threshold settings stay with markers when switching between image and geographic backgrounds. |
| Image coordinates | Image percentages and geographic coordinates are separate; changing backgrounds does not survey a plan. |

## Worked example

For sensors on several structures, store verified coordinates and use labels that include the structure/sensor identity. A marker can use independent limits even when neighboring markers inherit shared defaults. Screenshot tiles are mocked; the example is not a surveyed installation map.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Blank map | Check tile connectivity, browser/proxy policy and any custom provider URL. |
| Marker on another continent | Check latitude/longitude order, signs and coordinate units. |
| Color differs from an image map | Review the same binding and override scopes; both modes share one rule evaluator. |
| Map works locally only | The on-prem client network must be able to reach its configured tile provider. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
