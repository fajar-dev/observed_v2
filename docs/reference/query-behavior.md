# Query language and variable behavior

This reference describes implementation details for developers and advanced query authors. For everyday use, start with [panels](../guides/panels-and-queries.md) and [variables](../guides/variables.md).

## Query code editor

Query code mode uses the same shared CodeMirror component as dashboard JSON import and Advanced settings. It automatically selects Flux or InfluxQL highlighting from the selected data source, while JSON inputs retain their JSON language support. Changing a source/language reconfigures highlighting without replacing the document or its editing history.

The editor provides line numbers, bracket matching, undo/redo, wrapping, and a bounded scroll area. Ctrl+Enter or Cmd+Enter runs the current query or alert preview. Query builder behavior, metadata discovery, source bindings, server validation, and query execution remain unchanged. Highlighting assists editing; it does not validate query semantics or contact InfluxDB.

Flux lexical rules follow the [Flux specification](https://docs.influxdata.com/flux/v0/spec/lexical-elements/). InfluxQL uses a configured CodeMirror SQL dialect with [InfluxQL keywords and quoting rules](https://docs.influxdata.com/influxdb/v1/query_language/spec/), including source identifiers, functions, and time macros. Colors use the application's semantic tokens in light and dark modes.

## Flux example

```flux
from(bucket: v.defaultBucket)
  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)
  |> filter(fn: (r) => r._measurement == "structural_sensors")
  |> filter(fn: (r) => r._field == "displacement_mm" and r.instance == "sensor-02")
  |> aggregateWindow(every: v.windowPeriod, fn: mean, createEmpty: false)
```

The server provides `v.defaultBucket`, `v.timeRangeStart`, `v.timeRangeStop`, and `v.windowPeriod`. The aggregation window is derived from the requested range for approximately 300 intervals, with a one-second minimum. Flux imports must precede option declarations; the client inserts its prelude after imports.

## InfluxQL example

```sql
SELECT mean("displacement_mm") AS "displacement_mm"
FROM "structural_sensors"
WHERE $timeFilter AND "instance" = 'sensor-02'
GROUP BY time($__interval), "instance" fill(null)
```

The server substitutes `$timeFilter` and `$__interval`. Metadata queries such as `SHOW MEASUREMENTS LIMIT 100` help with discovery. InfluxQL is checked for read-only operations; use read-only upstream credentials as well.

## Variable syntax and resolution

## Examples

Create `instance` with values `sensor-01`, `sensor-02`, and `sensor-03`. Use it in Flux:

```flux
|> filter(fn: (r) => r.instance == "$instance")
```

Supported Flux equality selectors become `contains` membership expressions for multiple values. For regex selection:

```flux
|> filter(fn: (r) => r.instance =~ /^${instance:regex}$/)
```

String/regex interpolation escapes values for their context. `${name:json}` produces JSON; `${name:pipe}` joins values with `|`; `${name:raw}` removes quoting only for one validated numeric/duration/boolean value. Do not use raw interpolation to inject arbitrary query fragments.

## Resolution

Query variables may depend on other variables. The resolver handles dependencies first and reports cycles or unresolved values. Query results become unique string choices, up to 500 values; common columns such as `_value`, `value`, `name`, and `host` are preferred over time columns. Inspect resolver output when choices are unexpected.

Include All expands actual choices rather than inserting a raw SQL wildcard. Selections use `var-<name>` URL parameters alongside time state. Panels using a source variable store its name in `dataSourceVariable`; the selected value must be a valid source ID.

Supported time macros include `$__interval`, `$__interval_ms`, `$__from`, `$__to`, `$__range`, `$__range_s`, `$__range_ms`, `${__from:date:iso}`, and `${__to:date:iso}`. Unknown macros do not imply full Grafana support. Alert rules do not automatically resolve dashboard variables; use self-contained alert queries or explicit values through the query contract.

## Partial failures and upstream errors

Panel queries run independently. When one fails, successful results retain their original query identity and display names; they are not reassigned to the failed query. Superseded or cancelled batches cannot replace newer results. Query builder tag selections reset when the measurement changes.

An interrupted upstream body or malformed InfluxDB response is reported as a gateway failure with a useful connection or configuration message. Raw transport internals are not included in the application-owned message. Response-size limits, timeouts, and read-only query checks remain enforced.

## Query capacity and rendering

The default per-query limits are 50,000 rows, 32 MiB of upstream response data, and 30 seconds. Environment settings can raise these to 250,000 rows, 128 MiB, and 120 seconds; see [query capacity](../configuration/environment.md#query-capacity). Results include the active `rowLimit`; `truncated` means only part of the result was returned. Limits apply across all returned series, rather than separately per series. A byte-limit or timeout failure is an error, not a successful partial response. Alerts reject truncated data.

Line and unstacked area charts reduce drawing work to screen resolution with first/minimum/maximum/last samples per time bucket. This is a rendering optimization: the received rows, metric calculations, legends, inspector data, and table remain original. Sample times and peak values are retained; detail between plotted points can be omitted. Zoom into a shorter time range to inspect individual samples. Bars and stacked charts retain their original geometry without this reduction. Large tables use virtual scrolling rather than stopping at the first 500 rows.


Flux time-window options are inserted after leading package and import declarations. Aliases, comments and imports at the end of a file remain valid. The application does not reorder package imports; see the [Flux package specification](https://docs.influxdata.com/flux/v0/spec/packages/).
