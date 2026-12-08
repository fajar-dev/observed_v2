# Dashboard variables

Variables are reusable dashboard filters. They let you switch between structures, sensors, measurement types, or data sources without creating a separate dashboard for each choice.

## Add a variable

![Manual sensor variable with its name, label, values, and default selection](../assets/screenshots/dashboard-variables.png)

1. Open **Dashboard settings → Variables**.
2. Choose a short, unique name and a clear label.
3. Expand its accordion and choose Manual values, InfluxDB query, or Data source. Imported configurations can retain additional variable types.
4. Set a default choice. Allow multiple selections or an All option when appropriate.
5. Use the variable in the relevant panel queries and save the dashboard.

For example, a Sensor variable could offer Sensor-01, Sensor-02, and Sensor-03. Selecting another sensor updates panels that use that variable.

## Use dashboard filters

Variable controls appear below the dashboard toolbar. Choose a value, then review the panels with the selected time range. Not every variable allows multiple selections.

If a list is empty, check the source and any other filters it depends on. If a panel does not change, check that its query uses the variable.

Dashboard variables do not automatically apply to alert rules. Configure an alert's data selection separately.

For query syntax and supported formats, see the [query reference](../reference/query-behavior.md).

## Choose the variable type

| Type | Suitable use |
| --- | --- |
| Custom | A fixed list of choices such as sensor names |
| Constant | A fixed value shared by queries |
| Query | Choices loaded from the selected data source |
| Data source | Switch compatible panels between available connections |
| Text box | Let a reader type a value |
| Interval | Offer time-bucket choices used by queries |

A label is what readers see. The name is what queries reference, so keep it short and stable. Names must be unique within a dashboard. Renaming a variable requires updating the queries that use it.

## Configure defaults and visibility

Set the current/default value to a valid choice. Enable multiple selection only when the receiving query supports several values. Enable **All** when the query is written to handle that choice. Hiding a variable removes its control from the dashboard; it does not make its value secret.

Data source variables select one connection at a time. They are useful when the same query works against several similarly structured sources. Switching to a source with different measurement names will not rewrite the query automatically.

## Connect variables to queries

1. Add the variable in dashboard settings.
2. Reference it in the panel query using the supported variable syntax, such as `$sensor` or `${sensor}`.
3. For a source variable, select that variable in the panel's source selector.
4. Run the panel with at least two different choices.
5. Test multiple selection and All separately if they are enabled.
6. Save the dashboard after the configuration is correct.

Interpolation depends on query language and variable format. A raw comma-separated string is not interchangeable with a regular expression or quoted list. Use the [query reference](../reference/query-behavior.md) when writing these queries.

## Dependent query variables

A query variable can use another variable's selection to load a narrower set of choices. Configure the upstream choice first, then inspect the downstream choices after changing it. Avoid circular dependencies. If a dependent variable has no choices, check the upstream selection, source, query, and current time range.

During import, review both the variable's own source and any data source variable it follows. A correct panel source does not automatically repair an unrelated variable query. See [JSON import](json-import.md).
