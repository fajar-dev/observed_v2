# Exact query protocol and snapshot contracts

This is the implementation reference for query transport, storage, Workers and rolling refresh. For operator controls use [realtime monitoring](../guides/realtime-monitoring.md); for eligibility and authored query behavior use [query behavior](query-behavior.md). Source measurements remain in InfluxDB.

## Data layers and negotiated modes

| Mode | Accept / response strategy | Original rows |
| --- | --- | --- |
| JSON compatibility/internal | HTTP JSON places `rows/columns/duration/truncated` under the standard success `data`; internal service values remain unwrapped | Bounded by JSON/internal safeguards |
| Raw stream compatibility | `application/vnd.observed.query.v1+protobuf` | Browser retains encoded original blocks under its memory budget |
| Application overview | `application/vnd.observed.query.overview.v1+protobuf` | Server private snapshots; browser receives bounded replacement drawings and original reductions |

Do not describe raw-browser block retention as the main application overview behavior. The UI negotiates the overview path. Alerts, previews, diagnostics and variable discovery use the appropriate bounded internal path, not a sampled chart as an evaluation input.

An exact returned row can already be an aggregate authored by the user. The application preserves that query's value; it cannot reconstruct acquisition samples the query discarded.

## Upstream processing

`InfluxClient` resolves authored variables/time macros, then reads Flux CSV or chunked InfluxQL JSON incrementally. It does not inject a coarser aggregation, remove filters, or retry with a different resolution. Internal interval context preserves the full selected range's `v.windowPeriod`/`$__interval` value during rolling boundary reads.

Streaming uses a 120-second upstream deadline and bounded record/batch parsing rather than the old 32 MiB total-response prefix. Current safeguards include 512 KiB records and batches that flush at approximately 1,024 rows or 256 KiB. These are processing safeguards, not an unlimited-resource promise. The exact file and browser budgets still apply.

Disconnect cancellation propagates from the HTTP adapter to source reads. Redirects are rejected. Provider errors expose only sanitized details. Never log raw SQL/Flux or connection secrets to diagnose a stream.

## Protobuf framing

The schema is [query-stream.proto](../../shared/transport/query-stream.proto); the shared codec is [query-stream.ts](../../shared/transport/query-stream.ts).

Each Frame has an unsigned varint32 byte-length prefix followed by one protobuf message. HTTP/network chunks can split anywhere inside a prefix or frame, or contain multiple frames. `QueryFrameReader` handles those boundaries and enforces the 4 MiB frame guard.

| Frame field | Meaning |
| --- | --- |
| `version` | Protocol version; currently 1 |
| `columns` | Row cell order for this frame |
| `dictionary` | Frame-local strings referenced by zero-based indices |
| `rows` | Cells aligned with columns |
| `complete` | Positive terminal completion indication |
| `duration_ms`, `from`, `to` | Duration and UTC time-range metadata |
| `error`, `status` | Terminal failure indication/details |
| `row_count` | Original row count, not simply drawing rows |
| `overview_json` | Overview metadata, original reductions and snapshot reference |
| `replace` | Rows replace the current overview drawing rather than append to it |

Cell variants distinguish double, dictionary string, boolean, absent and null. String index zero and numeric/boolean zero/false are valid values. An empty/unset cell represents null; the explicit absent variant preserves a missing property. Unsafe integer values remain strings and timestamp strings retain source precision. Do not round them by converting every cell through JavaScript Number or Date formatting.

Gzip is negotiated at HTTP level with `Vary: Accept, Accept-Encoding`. The stream uses no-store/no-transform and disables proxy buffering where supported. Gzip flushes progressive snapshots; a reverse proxy can still delay them if its buffering policy is wrong.

## Completion and failure

The browser decoder validates framing, errors, completion and original row counts. An overview's completion flag must agree with the enclosing frame. A raw terminal record does not masquerade as an extra data batch. Extra data after completion, malformed bytes, mismatched counts or missing completion is failure.

A source error before the first frame can return a normal HTTP error. After headers are committed, the adapter sends a terminal error frame if the client remains connected. Consumers must therefore validate the stream, not infer success from HTTP 200 or connection EOF.

Cancellation removes pending/active work as appropriate and deletes incomplete server snapshots. A partially received drawing can be shown as loading, but must not be accepted as a successful complete result after failure.

## Overview metadata and geometry

An overview includes original `rowCount`, `complete`, per-series original-value summaries and, only when completed, `snapshotId`. Summaries retain counts, sums, means, extrema, latest numeric/non-null values and timing metadata needed to combine blocks. Display reducers use these originals, not a mean of already sampled drawing points.

The server overview builder starts with a 512-bucket drawing budget and reduces per-series allocation as series count grows, with a bounded minimum. First/min/max/last are actual timestamp/value pairs. Equal extrema use a consistent earliest-time choice. The drawing is bounded and may omit intermediate acquisition detail; the original result remains separate.

Cached block summaries are lossless for a current drawing bucket only when all block timestamps fit inside that bucket. If a block crosses the current grid, original cached rows are decoded. Moving-boundary fragments also retain originals. Repeated auto-refresh must not repeatedly compress a previously compressed curve.

## Snapshot storage

[DiskQueryResultStore](../../server/features/queries/infrastructure/disk-query-result-store.ts) implements the [QueryResultStore port](../../server/domain/query-result-store.ts). Limits are centralized in [query-limits.ts](../../shared/config/query-limits.ts).

| Budget | Current value |
| --- | --- |
| Logical data per result | 256 MiB |
| Physical temporary data per process | 1 GiB |
| Active/completed snapshot entries | 64 |
| Completed result TTL | Five minutes |
| Expiry sweep interval | One minute; lookup still checks expiry |
| Rolling identity metadata | Up to 128 entries |

Files use a private unique directory with mode 0700 and file mode 0600. Result IDs are unpredictable UUIDs; every result read also checks the authenticated owner. This is artifact ownership, not a dashboard/source ACL.

A completed snapshot has a valid terminal count and TTL. It may be evicted sooner under pressure. Incomplete files are discarded on failure/cancellation; graceful shutdown removes owned storage. An abrupt termination may leave orphan directories for an operator's private temporary-storage cleanup policy.

Rolling successors share immutable interior blocks through reference counts. Retiring an older logical snapshot must not close a physical file still referenced by its successor or an active reader. Logical-per-result quotas and physical-per-process accounting are distinct.

Storage is temporary and process-local. It is not a durable query archive, a distributed cache or a Redis deployment. Provision writable temporary storage and account for tmpfs RAM separately if the container uses it.

## Rolling request and fallback

The application sends optional `previousResultId` on automatic refresh. The server checks the owner, source configuration version, exact query, variables, relative range, advancing bounds and reconciliation age before reuse.

For eligible stateless queries:

1. Compute the new full range and keep its interval macro context.
2. Read a partial leading aggregate window when necessary.
3. Retain exact interior rows/blocks inside the new window.
4. Re-read a trailing overlap of at least 30 seconds or two authored aggregate windows.
5. Replace overlapping rows rather than appending duplicates, and prune expired data.
6. Publish a new completed snapshot/drawing after all parts succeed.

Flux default aggregate timestamps mark window ends; InfluxQL group timestamps mark starts and its expanded bound includes stop. The pure planner and source-part reader preserve these different boundary rules. Custom/stateful pipelines, unsupported offsets, incompatible/expired cache or overlapping boundaries fall back to full evaluation. Provider failures must not silently trigger a different full query and hide the error.

The first refresh after ten minutes from initial evaluation performs reconciliation. Manual Refresh omits the reference and evaluates fully. Absolute From/To requests remain fixed. The terminal overview's `rolling` metadata describes `mode`, optional `fetchedFrom` and `rebased`; it is not persisted panel configuration.

## Workers, scheduling and view state

- Browser query scheduling: four active requests and up to 128 queued.
- Server display-stream admission: four active source executions and up to 64 waiting; retained-cache bypass still uses admission.
- Small completed raw-stream RAM cache: two-second expiry and a 32 MiB estimated retention budget, independent of snapshot storage and the JSON display cache.
- Decoding: one acknowledged network chunk at a time per active decoding Worker, avoiding an unbounded message mailbox. Unsupported Worker construction falls back to the incremental decoder.
- Chart preparation: a shared two-Worker pool; each owner retains its newest pending job. Coordinates use transferable Float64 buffers. Disposal removes work and releases the fleet when unused.
- Raw compatibility input: 256 MiB encoded browser budget per query. The overview decoder also has a cumulative encoded-input guard, but receives bounded drawings rather than every original row.

Completed charts remain visible during refresh. A timer skips a busy panel. Source/query/range/variable changes cancel superseded work; result indices remain attached to original queries after partial failures. Manual/automatic refresh preserve active zoom and load detail from the newest completed snapshot.

## Inspector, viewport and export

`GET /api/queries/results/:id` supports original-value pages up to 100 rows, paired ordered `from/to` viewport bounds, or `format=csv` export. It never queries InfluxDB again. An expired/other-owner result returns 410. Stats can use overview reductions without loading raw rows; Data/JSON loads only the selected page. CSV streams original values from the captured result, though a browser download can still materialize the export blob in RAM.

Resource-list pagination defaults to ten; stored query rows use a separate 100-row presentation boundary. Do not change one to imitate the other accidentally. UI formatting/units can differ from raw inspector precision without changing the original numeric value.

## Change and verification requirements

Keep producer, shared codec/schema, HTTP headers, decoder, raw/overview modes, Worker messages, storage lifecycle and OpenAPI/docs in agreement. A protocol change needs malformed/split-frame tests, exact value/null/absence tests, late failure/cancellation checks and browser rendering evidence. Rolling changes additionally compare selected rows and packed Worker coordinates with full evaluation at identical bounds over representative ranges and waveforms.

Current tests model synthetic data and isolated sources. They are not proof that a particular production InfluxDB can return every 100 Hz channel for a month inside the deadline/storage budget.

Dashboard table panels use continuous virtual scrolling, with no page buttons. Only the visible row window and neighboring stored-result pages are retained/rendered; scrolling reads the completed snapshot without rerunning InfluxDB. Query inspector retains explicit Data/JSON page controls for investigation.
