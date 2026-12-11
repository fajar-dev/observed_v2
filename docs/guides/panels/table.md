# Table panels

Read returned columns and exact values in a scrollable panel. Table color rules evaluate each numeric cell, not a series reducer.

[Panel guide index](index.md) · [Shared query, color and threshold rules](../panel-editor.md)

## Example

![Table panels: example result](../../assets/screenshots/panels/table-result.png)

Screenshots use synthetic readings and example structures. Engineering limits must come from your monitoring plan.

## Configure the panel

1. Choose **Table**, run the query and select the result query when several are available.
2. Set default row density, header visibility, striping, alignment and cell display.
3. Select a field under Field settings to change that column’s label, unit, precision, width or cell display.
4. Choose Colored text, Colored background or a cell gauge before using numeric colors.
5. Open Field thresholds for independent column limits, or choose a query scope for all its relevant cells.

![Table panels: editor controls](../../assets/screenshots/panels/table-editor.png)

## Controls and their meaning

| Control | Behavior |
| --- | --- |
| Default cell display | Auto, colored text, colored background or gauge. Plain cells do not need color controls. |
| Column overrides | Label, unit, decimals, width, alignment and cell display are selected by returned column name. |
| Field thresholds | Override a column’s limits; unit/precision/range stay in the existing field controls without duplicate inputs. |
| Query thresholds | Useful when separate queries share a field name but require different defaults. |
| Mappings / visibility | Map status values, hide fields or choose ordering. Mappings do not alter original values. |
| Scrolling / inspector | The dashboard table scrolls through results; explicit raw inspector pages remain separate. |
| No reducer | A table colors each cell. No misleading summary-calculation selector is shown. |

## Worked example

For temperature and strain columns, use each column’s correct unit and field thresholds. If different queries both return value, choose query-level defaults instead of one shared value-field override that would affect both.

## Limits, scope and source fidelity

Use the narrowest relevant scope: marker (sensor maps), field/column, query, then panel defaults. A field override affects that field across queries; use a query override when unrelated sensors share `_value`. Leave Use default thresholds enabled to inherit. Disabling it makes an independent configuration; enabling it again removes that local override from the draft.

Rules use >, ≥, < or ≤. The last matching rule wins for numeric colors; unmatched values use the base color. Percentage rules use the applicable Min/Max. Reference lines show the selected boundaries on the proper axis. Value mappings have separate first-match display priority. These are presentation rules, not notification rules or source-query rewrites. [Operator examples](../panel-editor.md#create-threshold-rules-with-operators) explain exact boundaries and [Alerts](../alerts.md) explains notifications.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Column remains plain | Check its own cell mode as well as the panel default. |
| All value columns share limits | A field override applies across queries; use query scopes for different source meanings. |
| Precision differs from inspector | Panel decimals format the display; inspector retains source values. |
| No dashboard pagination buttons | Continuous scrolling is intentional; inspector pagination is a different feature. |

## Before saving

Choose Apply panel, then Save dashboard. Reopen the panel to check persistence. Verify labels/units, a known normal and exceptional reading where applicable, missing-data behavior, desktop/mobile bounds and contrast. Changing appearance must not alter the authored source query or original inspector values.
