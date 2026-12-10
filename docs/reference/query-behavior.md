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

The server provides `v.defaultBucket`, `v.timeRangeStart`, `v.timeRangeStop`, and `v.windowPeriod`. Only authored variables and time macros are interpolated. Fixed windows such as `every: 500ms`, aggregation functions, filters and explicit limits are never rewritten or automatically retried with a coarser interval. Choosing `v.windowPeriod` or `$__interval` in the query explicitly opts into the existing range-derived macro (approximately 300 windows, minimum one second). Flux imports precede option declarations; the client inserts the prelude after imports.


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

## Exact streaming execution

The normal chart application requests `POST /api/queries` with `Accept: application/vnd.observed.query.overview.v1+protobuf`. The raw compatibility contract uses `application/vnd.observed.query.v1+protobuf`. Both preserve the authored query; their storage and display responsibilities differ. See the [protocol reference](query-protocol.md) for frame fields, budgets and snapshot lifecycle. The request body and saved query text retain their existing query/range/variables fields; there are no automatic-resolution parameters. Flux is parsed incrementally from annotated CSV with CSV Parse streams. InfluxQL requests use `chunked=true&chunk_size=1024`, preserving the SELECT text after normal time/variable interpolation. No LAST function, aggregate window, LIMIT or hidden coarser retry is introduced.

The backend reads with backpressure and sends small protobuf messages as rows become available. The stream has no total row or byte prefix cap: the former 32 MiB whole-string response limit does not apply to this path. It retains a 120-second total upstream deadline, a 512 KiB individual-record guard, at most 1,024 distinct columns, at most 1,024 rows and an estimated 256 KiB of cell/key content per batch. Transport frames cannot exceed 4 MiB. InfluxQL chunks cannot exceed 4 MiB. These safeguards fail clearly instead of modifying queries or returning a successful prefix. Proxies must permit streaming and disable response buffering; `X-Accel-Buffering: no` is sent for compatible proxies. An upstream engine may still impose its own execution limits.

The versioned wire schema is [query-stream.proto](../../shared/transport/query-stream.proto). Each Frame is prefixed with its unsigned varint32 byte length. Cells preserve double values, exact timestamp strings, unsafe integer strings, booleans, null and absent fields. Repeated strings use a per-frame dictionary. A complete terminal frame reports duration, UTC time range and total row count. The browser requires a matching count and complete frame before accepting results. A late error frame, invalid message, timeout, cancellation or interrupted connection discards the incomplete query. Successful queries in a multi-query panel retain their own query identities if another query fails.

Accepted gzip is applied as a streaming transform. Authentication and automatic session renewal still use the shared application API before reading the stream. Aborting, navigating away or signing out cancels client reads, queued work, decoding Workers and active upstream reads. The stream uses `Cache-Control: no-store, no-transform` and `Vary: Accept, Accept-Encoding`.

## RAM caching and capacity

A browser scheduler permits four active requests with at most 128 queued. The streaming server permits four active executions and at most 64 waiting executions per process. Cancelled waiters leave the queue. Its two-second LRU cache retains only fully completed small results under a 32 MiB estimated retained-data budget; oversized, failed, interrupted and cancelled streams are not cached. Cache entries expire lazily and source changes invalidate active generations. Concurrent uncached streams execute independently with backpressure rather than sharing an unbounded broadcast buffer.

JSON compatibility remains available when the protobuf Accept header is absent. That separate path uses configurable row/byte/time guards: defaults are 50,000 rows, 32 MiB and 30 seconds. JSON responses report `truncated` and `rowLimit`; alerts reject truncated readings. The JSON display coordinator has a separate 32 MiB two-second cache and bounded single-flight queue. Alert evaluations, previews, diagnostics and variable discovery use uncached bounded queries. No Redis or SQL migration is required. Caches are process-local, shared only under the existing all-signed-in-users source-access policy, and disappear on restart.

## Browser processing and chart drawing

On the raw protobuf compatibility path, each active stream uses a decoding Web Worker and acknowledges one network chunk at a time, bounding the Worker mailbox. Blocked Worker construction falls back to the same incremental decoder. Exact protobuf blocks are retained under a 256 MiB encoded-input budget per query; original row objects are materialized one batch at a time for indexed access. Exceeding that budget is an explicit error, never silent truncation. This is not a guarantee of unlimited browser memory: concurrent panels, copies during Worker transport, exports and chart libraries need additional RAM.

The shared chart-preparation pool has at most two Workers, coalesces each panel to its latest pending request and returns transferable Float64 coordinates. Streamed results are decoded one batch at a time while original numeric reductions are accumulated. Geometry retains first/minimum/maximum/last actual samples per one of 1,024 screen buckets, including for streamed bars and stacks. Original timestamp and value pairs are retained; no hourly averaging occurs. Independent series can select different times, so drawn stacks are a visual overview, not an exact sample-by-sample stacked waveform. Non-streamed small compatibility responses retain their existing geometry behavior.

Line/area charts support Shift + mouse-wheel zoom. The normal overview path fetches detail from the completed server snapshot; raw compatibility prepares it from browser-retained exact blocks. Neither reruns or rewrites the upstream query. Legend reductions remain over the complete returned result. A Reset zoom control restores the full range. Sensor peaks survive overview sampling, but points between drawn samples may be omitted; use a shorter range for waveform inspection.

The raw Data table provides pages of up to 100 rows so opening millions of results does not create millions of table models. While the snapshot remains available, every returned row is accessible. The JSON inspector shows the selected page and reports preview/total counts; it does not stringify the entire dataset automatically. CSV export uses original values and may need substantial memory for very large files. Narrow the query before exporting if the target device cannot hold that output.

Canvas rendering retains field formatting, colors, interpolation, dual axes, plot-wide tooltips and legends. Tooltips retain zero, omit missing values and use actual sample timestamps. There is no fixed maximum calendar span, but upstream query cost, transfer time and browser memory still depend on source density. Streaming and Protobuf reduce buffering/serialization overhead; they do not reduce the number of rows scanned by InfluxDB. Representative target-hardware load and 24/7 soak tests remain necessary.


## Progressive display and lazy inspection

The application now negotiates `application/vnd.observed.query.overview.v1+protobuf`. The Flux/InfluxQL query remains unchanged. A bounded server-side accumulator emits replacement overview frames approximately every 500 ms while reading the original result. Each frame carries `overview_json` (original row count, per-series original-value reductions, completion state) and `replace=true`. Drawing retains actual first/minimum/maximum/last samples per bucket; no averaging or query rewriting is introduced. Streaming gzip flushes snapshots so the first view can appear before the upstream query completes. The UI labels in-progress results and discards them on failure or cancellation. Full-result reductions remain distinct from drawing samples.

Original protobuf batches are written to private temporary files (directory mode 0700, file mode 0600). The process keeps a bounded block index and the existing small-result RAM cache; no Redis or SQL migration is added. Each result is limited to 256 MiB encoded data, the temporary store to 1 GiB and 64 active/completed entries. Completed results expire after five minutes and can be evicted earlier under pressure. Incomplete/cancelled files are removed. Startup creates a unique temporary directory lazily, periodic expiry cleanup runs without keeping the process alive, and graceful shutdown removes owned files. A writable container temporary directory is required; provision its storage and memory budget explicitly if using tmpfs. An ungraceful process kill may leave an orphan directory for host temporary-file cleanup.

Only completed results expose a snapshot ID. `GET /api/queries/results/:id?page=1&limit=100` loads original rows when inspector Data/JSON opens, with page limits up to 100. The same route accepts paired UTC `from`/`to` for viewport geometry and `format=csv` for a streaming original-value export. These requests read the captured result, never query InfluxDB again. Every request authenticates and checks snapshot ownership. Expired, evicted, restarted or other-account snapshots return 410 with a request to rerun the query. Table panels load raw result pages when their completed snapshot becomes available. JSON displays only the selected page. Exports may still consume browser memory when downloading a large file.

Auto-refresh ticks skip panels with a query in flight; they no longer cancel and restart a long query every few seconds. Editing the query, source, variables or time range still cancels superseded work. Dashboard Settings contains Default refresh, with Off for new dashboards. The toolbar uses a separate view-only refresh selection; changing it does not alter the saved dashboard or mark it dirty. Existing explicitly saved refresh intervals are retained.

The earlier raw-stream and JSON compatibility contracts above remain available for API callers. The application overview path supersedes their full-browser-data retention strategy. Progressive rendering improves time to first graph; it does not remove InfluxDB scan time before the first data batch.

## Rolling relative windows

Automatic dashboard refresh links each completed overview snapshot to the next request using `previousResultId`. This applies to every relative range (5 minutes through 30 days), including fixed refresh intervals and Auto. Initial loading remains progressive. During subsequent refreshes the complete chart stays visible until the replacement is ready. A failed refresh keeps the last complete result and reports that it is stale; it never presents a partial result as complete. Manual Refresh requests a full reload. Changing the source, query, variables or range starts a new result.

For eligible stateless Flux pipelines and basic InfluxQL selections, the server retains immutable exact interior blocks, fetches a tail overlap of at least 30 seconds or two authored aggregate windows, and removes readings outside the advancing window. An aggregate's partial first window is fetched separately. Replaced boundary blocks are discarded rather than appended twice. Flux end timestamps and InfluxQL start timestamps use their respective boundary inclusion rules. Cached block summaries preserve exact counts, sums, means, extrema and latest values. A summary is reused for drawing only when the entire block fits in one current drawing bucket; blocks crossing drawing buckets read their original cached rows. Moving-boundary fragments also use original rows. This preserves the same first/minimum/maximum/last timestamp-value pairs as a full evaluation of the same time window, instead of repeatedly thinning cached curves. Equal extrema consistently select the earliest timestamp. Drawing geometry remains sampled; inspecting a narrower viewport reads the retained original rows.

The stored query text, aggregation function and explicit interval are not rewritten. Only the execution's time macro bounds advance/narrow for boundary reads. `v.windowPeriod` and `$__interval` keep the interval calculated from the full selected range, including during a narrow fetch. Absolute From/To ranges stay fixed and are evaluated as authored. Stateful transforms such as derivative, moving average, cumulative sum, custom window offsets, range-dependent expressions, and unrecognized pipelines conservatively use full evaluation while keeping the existing chart visible.

Rolling snapshots are scoped to the authenticated account, source configuration, exact query, selected variables and relative range. Expired, evicted or incompatible snapshots automatically bootstrap again. The first refresh after ten minutes since the initial evaluation performs a full reconciliation to pick up older backfills or corrections outside the overlap; manual Refresh picks these up immediately. This is polling at the selected interval, not a push subscription to InfluxDB. A busy query skips timer ticks instead of being cancelled or overlapped.

Exact snapshots remain private temporary disk files with a five-minute lifetime, up to 64 active snapshots, 256 MiB of logical data per result and 1 GiB of physical storage per process. Interior blocks are shared with reference counting; retiring a snapshot cannot remove blocks still used by its successor. Up to 128 rolling identities are kept in RAM. Quotas still fail explicitly and never silently drop sensor values. No Redis or persistent database changes are required; a server restart starts with an empty cache.

Manual and automatic refresh both preserve an active chart zoom. A completed replacement snapshot reloads that viewport from the new cached result without querying InfluxDB again. Reset zoom or changing query inputs restores the full selected range.

Every display-stream source read enters the same admission queue, including initial overviews and rolling boundary reads with an explicit interval context. Bypassing the small-result cache never bypasses concurrency or queue limits. Rolling fallback handles only expired cached results or unsupported incremental rows; provider failures are reported without silently rerunning the full query. Display and stored-result requests reject incomplete or reversed From/To pairs before execution. Table and inspector selectors preserve original Query A/B/C identities across partial failure and recovery, and share the same cancellable lazy paging behavior.
