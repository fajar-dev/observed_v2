# Settings: InfluxDB

Only Administrators can add, edit, test, or delete connections. Every signed-in user can read source metadata and run queries. There are no per-source permissions.

## Browse records

Use **List view** or **Grid view** beside the search field. Both show the current server page and retain connection details and permitted edit, test and remove actions.

## Add a connection

![Settings page showing a connected data source and its action menu](../assets/screenshots/settings.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

1. Open **Settings → Data sources → Add data source**.
2. Enter a name identifying the data source or environment.
3. Enter the InfluxDB base URL, such as `http://192.168.10.20:8086`. Do not append `/api/v2/query`, URL credentials, parameters, or fragments.
4. Select the correct query language and supply the matching bucket/database and credentials.
5. Save, then use **Test connection** in the source list.

| Field | Flux | InfluxQL |
| --- | --- | --- |
| URL | Server providing `/api/v2/query` | Server providing `/query` |
| Organization | Required | May be empty |
| Bucket/database | Default bucket | Default database |
| Username | Not needed for Flux tokens | Set for Basic authentication |
| Credential | Token with bucket read access | Token, or password when a username is provided |

Observed cannot enable Flux on servers that do not provide it. If the InfluxDB deployment requires DBRP mapping for InfluxQL, configure that mapping on the InfluxDB server.

## Edit and delete

The API never returns saved credentials. In the edit form, leaving the credential blank preserves it; use the remove-credential control to clear it. Do not copy placeholder text as a new credential. Secrets are encrypted in PostgreSQL.

A source referenced by a dashboard or alert cannot be deleted until those references are removed or reassigned. Review source-variable selections before deleting a source as well.

## Connecting locally

Use the InfluxDB address reachable from the local Bun process, such as `http://127.0.0.1:8086` for a server on the same computer. For LAN sources, check the listener interface, firewall, and network reachability.

## Query limits

JSON/internal InfluxDB queries default to a 30-second timeout, 32 MiB response limit and 50,000 rows, reporting `truncated` at the row cap. Normal chart overviews instead stream progressively and retain exact rows in private, bounded temporary snapshots with a separate deadline/storage policy. See [query capacity settings](environment.md#query-capacity) to adjust these bounded limits. Filter measurements, fields, and instances; shorten time ranges and aggregate on the server. Alert evaluation rejects truncated results instead of deciding from partial data.

Use InfluxDB credentials with minimum read privileges. The InfluxQL read-only check is an additional defense; upstream credentials remain the main privilege boundary, including for Flux. See [panel queries](../guides/panels-and-queries.md) for examples.

## Before sharing the source

Check a known measurement with a short time range after the connection test. Give the source a name that users can distinguish in selectors. Confirm that its read permissions cover the measurements users need, without using a database administrator credential just to make discovery work.

All signed-in users can query this connection. Role capabilities control changes to saved monitoring resources; they do not partition source data. Use an appropriate deployment boundary if different groups must not query the same data.

## Common setup mistakes

| Symptom | Check |
| --- | --- |
| Connection refused | Address, port, listener interface, and connectivity from the application host |
| Unauthorized | Token/password, organization, bucket/database permissions, and the selected language |
| Connection works but no measurements appear | Time range, bucket/database selection, source contents, and metadata query access |
| Editing removed access | Leave a saved credential blank to preserve it; only replace it when you intend to change it |
| Delete is blocked | Reassign dashboards, variables, and alert rules that still reference the source |

A connection test does not create measurements, fix a query, or validate every panel. Continue with [panels and queries](../guides/panels-and-queries.md) after configuration.
