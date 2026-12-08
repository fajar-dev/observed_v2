# Import and export dashboards

Use JSON files to reuse or move dashboard configurations.

## Import a dashboard

![Dashboard import dialog with JSON upload, pasted configuration, and default source](../assets/screenshots/json-import.png)

*Example screen using demonstration data. Select the image to open it at full size.*

1. Open **Dashboards → New dashboard → Import JSON**.
2. Choose **Upload** to drop or browse for a dashboard JSON file (maximum 2 MB), or **Paste** to edit its contents in the JSON code editor. The tabs share the current JSON content; switching tabs does not discard it. The editor provides syntax highlighting, line numbers, bracket matching, and undo/redo.
3. Choose a default data source for references that do not exist in this installation, then preview the dashboard. Existing local connections are retained.
4. Review **Variable sources** and **Panel sources**. Choose a local source or a source variable for each connection. Run **Test dashboard queries** and fix reported issues.
5. Create the dashboard and review its values, units, legends, tables, and layout.

![Paste tab with the JSON code editor](../assets/screenshots/json-import-paste.png)

Observed accepts its own dashboard files and supported parts of classic Grafana dashboard files. Some features may need manual adjustment. Importing by a catalog ID or URL is not supported.

You need a configured data source before importing. A dashboard file does not include connection credentials, and connections may need to be reassigned when moving between installations.

Preview does not run metric queries or save a dashboard. Query checks run when you test the dashboard or import it. Invalid mappings and failed queries identify the panel or variable that needs attention. Empty results are shown separately from query failures.

Source variables control the panels and query variables linked to them. You can choose a fixed source for a query variable when it should use a different connection. Changing a mapping or query clears the previous check result so it cannot be mistaken for a check of the new settings.

Image panels, their fit/alternative text settings, and uploaded images are retained in Observed JSON exports. Linked images keep their original URLs.

Value mappings are kept in Observed JSON exports. Supported Grafana files also bring across exact-value, range, and null mappings, including rules for individual fields. Review import warnings for unsupported rules such as regular expressions. See [value mappings](panels-and-queries.md#value-mappings) for display settings.

## Check the result

Review the imported dashboard before relying on it. A successful import does not guarantee that every panel matches the original or returns data.

For empty panels, check the source, time range, filters, and queries. Use **Check panel data** or **Query inspector** to investigate. Unsupported visualizations or query features may need to be rebuilt.

## Export or edit a configuration

Choose **Export JSON** from the dashboard menu to download its configuration. **Dashboard settings → Advanced** lets you edit the draft directly; save the dashboard after applying your changes.

Keep passwords and connection secrets out of queries and exported files. People who can view a dashboard may be able to read its queries.

## Understand source mapping

A source reference in a JSON file identifies a connection from the original installation. It does not contain the credentials needed to connect here. Choose a local source with compatible measurements and query language.

| Mapping | What it controls |
| --- | --- |
| Default data source | Fallback for unresolved references in the imported configuration |
| Panel source | The connection, or source variable, used by an individual panel |
| Query-variable source | Where the variable loads its available values |
| Data source variable | The connection choice followed by panels or variables bound to it |

If all panels use the same source, a default may be enough, but still review the individual mappings. For several sources, map each reference deliberately. Do not assume a source with a similar name contains the same data.

## Safe import workflow

1. Keep the original file unchanged so you can retry.
2. Select the correct local sources before testing.
3. Read warnings and distinguish unsupported settings from invalid queries.
4. Test with a time range that contains known data.
5. Resolve failed panel and variable checks, or understand why an empty result is expected.
6. Create the dashboard and inspect each visualization, especially units, calculations, thresholds, mappings, and table fields.
7. Save any manual adjustments and export an Observed copy for future use.

A successful query check proves that the tested configuration returned a response at that time. It does not guarantee all future variable choices or ranges will work. Changing a mapping invalidates the earlier check.

## Import problem checklist

| Problem | Next step |
| --- | --- |
| Invalid JSON | Check commas, quotes, and that the file contains the full configuration rather than a screenshot or partial snippet |
| Select an existing data source | Choose a connection that exists here; review panel and variable mappings |
| Variable has no choices | Test the variable query and its source before testing dependent panels |
| Query fails after mapping | Confirm the source language, measurement names, permissions, and filters |
| Query succeeds but is empty | Use a range containing readings and review selected variables |
| Visualization differs | Review supported imported options and rebuild unsupported settings manually |
| Uploaded image is unavailable | Confirm the original configuration includes the embedded image; a local file path is not an uploaded image |

## Export responsibilities

Exported JSON is configuration, not an access-controlled backup of the whole installation. It does not transfer users, Alert Hooks, or the historical metric database. It may include query text, labels, image URLs, and uploaded image content. Review it before sharing. On another installation, import and remap its sources, then verify its dashboard using each required role.
