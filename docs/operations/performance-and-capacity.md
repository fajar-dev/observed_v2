# Sensor-query performance and capacity

Streaming, Protobuf, Workers and rolling cache reduce specific costs. They do not make an arbitrary sensor query free. Size the installation for the source density, selected channels, query semantics, simultaneous panels/users, exact storage and target monitor hardware.

## Start with row counts

For one continuously sampled 100 Hz channel before authored aggregation:

| Range | Approximate original samples |
| --- | --- |
| One hour | 360,000 |
| Six hours | 2,160,000 |
| One day | 8,640,000 |
| Seven days | 60,480,000 |
| Thirty days | 259,200,000 |

Multiply by channels and returned fields as appropriate. A query producing one value every 500 ms has a different result rate: two per second, or approximately 5,184,000 values over 30 days before gaps/grouping. The actual number depends on filters, missing data, windows and table layout.

Exact with respect to a 500 ms mean query does not mean all original 100 Hz acquisition values are returned. The application does not secretly change that mean into hourly values to fit a display.

## Costs to measure separately

| Stage | Useful measurement | What an optimization can change |
| --- | --- | --- |
| InfluxDB execution | Query start to first source byte and total execution | Source design, explicit authored filters/aggregation, indexes/retention strategy |
| Network transfer | Bytes, compressed ratio, throughput and first-byte buffering | Encoding, compression, locality and proxy settings |
| Server parsing/storage | CPU, RSS, temporary bytes, blocks and IO latency | Incremental parsing, bounded batches, block reuse and storage medium |
| Browser decoding | Main-thread responsiveness, Worker time and encoded budget | Worker handshakes and binary representation |
| Chart preparation | Coordinate count, allocation and queue age | Coalescing, transferable buffers and peak-preserving sampling |
| Rendering | Frame time, tooltip/zoom latency, resize cost | Canvas, bounded geometry, stable instance and device pixel ratio |
| Refresh | New source interval, overlap, total latency and stale duration | Rolling reuse and skipped busy ticks |
| Inspection/export | Rows/pages requested and export memory | Lazy loading, server pages and narrowed investigations |

If first source data takes 20 seconds, changing JSON to Protobuf cannot remove those 20 seconds. If the backend is fast but the tab freezes, investigate preparation/rendering or eager inspection rather than changing the source query blindly.

## Current application strategy

The application requests overview Protobuf. The server retains exact original blocks in private temporary files and sends bounded progressive drawings with original reductions. The first graph appears after enough source data reaches the application; no transport can draw before the source produces data.

A decoding Worker processes acknowledged chunks. A shared chart Worker pool prepares transferable numeric geometry. Canvas renders a bounded overview while inspector Data/JSON, table pages, viewport detail and CSV access the completed stored result only when requested.

Raw Protobuf and JSON compatibility paths remain available but have different retention/guard behavior. Do not use their memory profile to describe the main overview path. See [protocol budgets](../reference/query-protocol.md#snapshot-storage).

## Rolling refresh and its limits

Automatic relative windows retain their immutable interior, fetch overlapping tails and repair partial aggregate boundaries. Old readings leave the selected window. Query functions and explicit intervals remain unchanged. Both refresh modes use consistent drawing samples for the same result/window, and active zoom reads the newest snapshot.

Late writes/corrections inside the overlap are picked up by boundary reads. Older corrections require reconciliation or Manual Refresh. The first refresh after ten minutes from the initial evaluation reconciles fully; a long refresh interval, busy query or network delay can postpone its visible result. This is periodic querying, not a continuously pushed InfluxDB feed.

A fixed absolute window does not advance. Stateful/custom queries may need full evaluation every time to preserve meaning. An expired, evicted or restarted process cache also needs a new initial evaluation. Keep the complete prior chart visible while refresh is pending and identify stale data after failure.

Default refresh is Off for new dashboards. A five-second timer does not guarantee a new frame every five seconds when a query itself takes longer; busy ticks are intentionally skipped instead of cancelled or multiplied.

## Resource budgets

The current exact snapshot policy is 256 MiB logical data per result, 1 GiB physical temporary storage per process, 64 snapshot entries and a five-minute completed-result TTL. Block references can keep an ancestor physical file alive while successors use its data. Expired logical entries and physical files are therefore different accounting concerns.

The server source queue permits four active display reads and 64 waiting; cached-result bypass still uses admission. Browser scheduling permits four active requests and 128 queued. Chart preparation uses two Workers and coalesces pending work per owner. Small completed RAM caches have independent budgets/expiry. These constants are not new environment knobs.

JSON/internal queries default to 50,000 rows, 32 MiB and 30 seconds, with bounded environment overrides. The streaming source deadline remains 120 seconds, with bounded records/frames. Raising JSON guards does not raise snapshot storage or browser budgets. There is no fixed maximum number of calendar days in the time picker, but resource/deadline constraints can still fail a large request explicitly.

## RAM, disk and container planning

Measure at least:

- Application baseline RSS plus active parsers, drawing summaries, retained small caches and Worker/client concurrency.
- Original encoded result sizes, overlap/boundary rewrites, retained ancestors and simultaneous snapshots.
- Temporary filesystem capacity, ownership, IO latency and cleanup after graceful/abrupt shutdown.
- PostgreSQL pool and transaction pressure separately from external InfluxDB load.
- Browser memory, resolution/pixel ratio, visible panels and export behavior on the actual monitor.

A tmpfs-backed temporary directory consumes host/container RAM even though the application calls it disk storage. A 1 GiB physical storage budget does not mean a container with 1 GiB total memory can safely hold it plus the application. A small container temporary mount can fail before a process-level quota is reached.

Do not promise a universal RAM limit from encoded-byte budgets: strings, object overhead, buffers, charts, downloads and concurrent work add memory. CSV is streamed server-side but the browser may build a download blob; huge exports can still exhaust a tab.

## Multi-process deployments

Snapshot IDs refer to one process's temporary store. Replicas do not share those files or in-memory identities. Route query execution and subsequent result/viewport/export reads to the same live process, or accept explicit expiry/re-execution behavior. Do not assume a shared PostgreSQL connection makes query caches distributed.

Alert evaluation uses PostgreSQL rule locks, but that is not a complete high-availability certification. Verify scheduler behavior, provider retries, proxy routing, session renewal and replica termination under your deployment conditions before advertising HA guarantees.

## A representative load exercise

1. Use isolated synthetic sources with the same sampling/grouping/field shape as the intended installation.
2. Record the exact query and bounds; include waveforms with peaks, flat values, gaps, nulls and multiple channels.
3. Measure a cold initial query, warm short refreshes, manual reload, reconciliation and cache expiry.
4. Open inspector, zoom, page to the end, export and resize while other panels refresh.
5. Disconnect/reconnect the network, revoke a session and stop a source mid-stream. Incomplete data must not become a successful result.
6. Monitor RSS, temporary bytes/files, queue sizes, CPU, source first-byte/total latency and browser errors over time.
7. Run a sustained 24/7 exercise on representative hardware and record growth/failure/recovery, not just the fastest successful screenshot.

Use the results to choose an explicit source/query design and display refresh policy. If an aggregation change is needed, make it a visible authoring decision. Redis is a separate operational/design change; adding it alone does not remove source scanning or make drawing unbounded raw samples practical.
