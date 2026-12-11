# Realtime monitoring, refresh and query inspection

Use this guide to keep a sensor dashboard visible, choose useful time windows and investigate exact query values. You need an existing dashboard and a configured InfluxDB source containing the desired measurements. Every signed-in role can view monitoring data and query configured sources; editing the dashboard requires Editor or Admin access.

![Synthetic monitoring dashboard](../assets/screenshots/dashboard.png)

The screenshot uses demonstration data. A displayed value or cleared alert is not an independent assessment that a structure is safe.

## Choose the time range first

Open **Time range** on the dashboard toolbar. Relative choices run from Last 5 minutes through Last 30 days. An absolute From/To selection uses the installation's configured time zone and must have a start before its end. The picker does not impose a fixed calendar-day maximum, but large queries can still exceed execution/storage capacity.

![Date and time range controls using synthetic values](../assets/screenshots/time-range-picker.png)

- A relative range moves forward when refreshed: Last 6 hours means the six hours ending at that refresh's execution time.
- An absolute range remains fixed. Refresh reads those same requested bounds rather than turning it into a moving range.
- Different users' browser time zones do not redefine the configured application time zone.
- The query can contain its own explicit aggregation/filters/limits. The toolbar does not remove or secretly coarsen them.

Choose a short enough interval to inspect vibration detail and a longer interval to review trends. If your authored query averages every 500 ms, the displayed result contains those aggregates, not all original 100 Hz acquisition samples.

## Set automatic refresh deliberately

Use **Auto refresh** on the toolbar for the current viewing session. Off stops timer-driven refresh. A fixed interval requests updates at that cadence when the panel is not busy. Auto chooses an interval from the selected time span; it does not always mean five seconds.

The dashboard's **Default refresh** is a saved setting, separate from the current toolbar selection. New dashboards default to Off. Change and save the default only when you want future dashboard openings to inherit it. Choosing an interval while viewing does not by itself mark the dashboard dirty or persist a new default.

If a query takes longer than the refresh interval, busy ticks are skipped. The application does not repeatedly cancel the initial load to start it over every five seconds. A slow first load still depends on how quickly InfluxDB can produce the requested data.

## What happens during refresh

The initial result can appear progressively. While it is incomplete, the panel identifies that state; incomplete results are not accepted as a successful query after a failure.

For eligible relative-range queries, subsequent automatic updates use rolling cache: new/overlapping readings are refreshed, readings outside the selected range are removed, and the unchanged interior is reused. The complete graph stays visible until its replacement is ready. Query text, aggregation function and explicit interval are preserved.

Manual **Refresh panels** reloads the full selected query window. Both refresh modes preserve an active zoom and use consistent drawing samples when evaluated at identical bounds against unchanged source data. A relative window advances between real requests, so two requests made at different times need not contain exactly the same rows.

Some queries need full evaluation to stay correct. Old/expired cache, a server restart, changed source/query/variables or reconciliation can also require a full read. The previous complete graph remains visible during that work. A failed refresh reports that the previous result is still being shown; do not interpret an unchanged old curve as a confirmed new reading.

Late corrections outside the incremental overlap are picked up by reconciliation or Manual Refresh. A timer-driven update is polling, not a guarantee that every source insert is pushed instantly to the browser.

## Read the chart and investigate detail

1. Move the pointer within the plot to see the configured single/multi-series tooltip. Values use the panel's unit/precision settings and actual sample timestamps.
2. On a keyboard/pointer device, use **Shift + mouse wheel** to inspect a narrower time interval.
3. Use **Reset zoom** to return to the full selected dashboard range.
4. Reduce the overall time range if you need to investigate a high-frequency waveform. A broad overview intentionally draws selected original points rather than every sample.

Zoom detail reads the completed captured result. It does not change the stored query or run a new InfluxDB query merely because you scrolled. If the temporary result has expired, rerun the panel before continuing the investigation.

## Open Query inspector

Open a panel's actions and choose **Query inspector**. The same inspector is available from query editing where applicable.

![Query inspector with synthetic readings](../assets/screenshots/query-inspector.png)

| Tab | Use |
| --- | --- |
| Stats | Completion/count/duration and other returned query metadata without eagerly downloading every original row |
| Query | Inspect the authored query text associated with the panel |
| Data | Read original returned values in bounded pages |
| JSON | Inspect the selected page and its metadata rather than stringify the whole dataset |

With several queries, use the Data/JSON selector to choose the original Query A/B/C result. If Query A fails and Query B succeeds, Query B keeps its identity. Selection remains attached to that query when another query recovers.

Data/JSON fetch rows only when opened, and stored pages contain at most 100 rows. Resource lists elsewhere default to ten rows; these query pages serve a different inspection purpose. Changing a stored page does not rerun the source query.

## Understand precision and totals

Panel formatting can intentionally show a rounded number, mapped label or engineering unit. Raw inspector values preserve the returned precision, including very small readings. Null/missing data is not automatically zero.

The number of points drawn is not the original row count. Legend/metric reductions use original returned values; a sampled visual overview must not be used to recalculate a different mean by eye. A threshold color is based on the panel/rule configuration and does not establish an engineering limit by itself.

If a query returns several numeric fields, confirm the intended field and query selection. A unit label must match the source convention; changing `g` to another suffix does not convert acceleration data automatically.

## Export the right thing

| Export | Captures | Does not replace |
| --- | --- | --- |
| Dashboard JSON | Definition, configuration and portable layout | Measurement archive |
| Query CSV | Original rows of the selected completed query result | A new source query or acquisition backup |
| PNG/SVG snapshot | Frozen visible dashboard/panel state | Original numerical dataset |

CSV export reads a temporary completed result. An expired cache must be queried again first. Very large downloads can still consume substantial browser memory; narrow the query before exporting on a constrained monitor. PNG is more portable than SVG in editors that do not support embedded HTML rendering.

## Long-running monitor checklist

- Use an account whose role matches the intended access; there is no separate display-session identity.
- Select a deliberate time range and refresh interval, and confirm the source is producing current timestamps.
- Keep the device clock/network/browser healthy and verify session renewal on the installed topology.
- Leave the application able to receive notification events if monitoring alerts are required.
- Interact once to permit browser audio and use **Test sound** if audible pop-ups are required. Check device volume and the per-account Alert pop-ups preference.
- Watch for stale-result warnings, source failures and unavailable snapshot messages.
- Test the actual monitor resolution and hardware over the intended operating duration.

See [daily monitoring](daily-monitoring.md) for handover and [troubleshooting](troubleshooting.md) for user recovery. Administrators should use [capacity planning](../operations/performance-and-capacity.md) and [on-premises operations](../operations/on-premises.md) for resource/proxy diagnosis.

Dashboard table panels use continuous virtual scrolling, with no page buttons. Only the visible row window and neighboring stored-result pages are retained/rendered; scrolling reads the completed snapshot without rerunning InfluxDB. Query inspector retains explicit Data/JSON page controls for investigation.
