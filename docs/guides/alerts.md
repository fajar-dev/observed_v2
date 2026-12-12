# Sensor monitoring alerts

Alert rules monitor a metric against a condition and notify you when it fires or recovers.

## Browse records

Use **List view** or **Grid view** beside the search and state filter. Both display the same server-paged rules, conditions, delivery method and evaluation status, with the same permitted actions. Switching views does not evaluate a rule or change its configuration.

## Create an alert rule

![Alert editor showing query preview, comparison, threshold, and evaluation settings](../assets/screenshots/alert-editor.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

Admins and Editors can create rules when a data source is available. Admins and Editors can also change or delete any existing rule.

1. Open **Alerts → New alert rule**.
2. Enter a clear name and choose the data source and metric to monitor.
3. Preview the results and select the value to evaluate.
4. Choose how to summarize the results, such as the latest value or average.
5. Set the comparison and threshold.
6. Choose how often to check and how long the condition must remain true before firing.
7. Choose In-app only, Email, Telegram, or both. Select a matching hook for each external method, then save.

**Query**, **Alert condition**, **Rule settings**, **Evaluation**, and **Notifications** use collapsible accordion groups. They start open so the required settings are visible; collapse groups while focusing on another part of the rule. Fields remain mounted, and failed form validation reopens the groups so errors can be corrected.

In-app notifications work automatically for users who can view the rule. External Email/Telegram delivery is optional.

## Choose a useful condition

Use a threshold appropriate to your metric and its units. For example, a percentage stored from 0 to 1 needs a different threshold from a percentage stored from 0 to 100. The alert name does not convert values.

Keep the data selection focused so unrelated measurements are not combined. Preview the query before enabling the rule. Previewing does not send notifications.

## Understand alert states

| State | Meaning |
| --- | --- |
| Normal | The condition is not met |
| Pending | The condition is met but is still within the waiting period |
| Firing | The condition has remained true long enough to trigger |
| No data | No usable values are available |
| Error | The data could not be evaluated |
| Paused | Automatic evaluation is disabled for this rule |

A recovery notification follows a firing alert when the value returns to normal. Missing data or an evaluation error does not count as recovery. A first normal evaluation does not produce a recovery notification.

## Manage a rule

Use the action menu to edit, pause, mute, or remove a rule, depending on your access. Pause stops automatic checks. Mute allows checks to continue while temporarily suppressing new notifications.

**Evaluate now** checks the rule immediately and may send notifications if it is enabled and unmuted. Changing its metric or condition starts a fresh evaluation of the updated rule.

Alerts continue running while the application is running, even when no dashboard is open. To test delivery, use controlled test data rather than changing live measurements.

## Condition fields explained

| Field | Purpose |
| --- | --- |
| Data source and query | Select the readings the rule checks |
| Query time range | Determine how much recent data each evaluation reads |
| Value field | Identify the numeric field to evaluate |
| Calculation | Reduce the selected results to the latest, mean, minimum, or maximum value |
| Comparison | Greater than, greater than or equal to, less than, or less than or equal to |
| Threshold | The numeric boundary in the query's scale |
| Evaluate every | Schedule interval, from 30 seconds to one day |
| Pending period | How long a true condition must persist; zero allows immediate firing |
| Severity | A label such as warning, critical, or info; not a second comparison |
| Summary | Useful context and what the recipient should check |
| Enable scheduled evaluation | Turn automatic evaluation on or off for this rule |

Use the value field deliberately when the result has several numeric fields. Choose a calculation appropriate to the query: an average can hide short peaks, while a maximum can highlight a spike. The query's time range is separate from the evaluation interval and pending period.

## Example: sustained high reading

Suppose the query returns a percentage on a 0–100 scale. Set **Greater than** `80`, evaluate every `60` seconds, and set a pending period of `300` seconds. A reading exactly equal to `80` is not greater than `80`; use **Greater than or equal to** if the boundary should count.

The first true evaluation starts Pending. Later evaluations must continue meeting the condition before Firing. Checks happen on the schedule, so the observed firing time is not an exact stopwatch deadline. Returning to normal ends the pending condition. Errors and missing data require investigation rather than being treated as healthy readings.

Use a short, identifiable rule name and a summary that explains where to investigate. Put the comparison in the actual condition; writing “above 80” in the name does not configure the rule.

Panel color thresholds and notification rules are separate. The panel editor can contain several ordered color rules; an alert evaluates its own condition and schedule. For color examples and operator boundaries, see [Customize a panel step by step](panel-editor.md).

## Preview before saving

Choose **Preview condition** to inspect the query result and evaluated value. Confirm the source, time range, selected field, calculation, comparison, and threshold. A preview does not save a rule or send notifications. Preview again after changing the query or condition.

If the preview reports an error or No data, fix the selection before enabling the rule. A truncated query result is not safe for alert decisions: narrow or aggregate the query.

## Pause, mute, and evaluate now

| Action | Evaluation | Delivery |
| --- | --- | --- |
| Pause | Stops scheduled checks for the rule | No new scheduled transitions while paused |
| Mute | Continues checking the rule | Suppresses notification delivery during the mute period |
| Evaluate now | Runs a manual check | Can produce real notifications when enabled and unmuted |
| Preview condition | Runs an editor preview | Never notifies |

Use pause for a rule that should temporarily stop running. Use mute when the condition is still useful but delivery should be quiet. Review the mute deadline before assuming notifications are broken. Manual evaluation is an operational action, not a harmless email preview.

## Read evaluation history

Open the rule's history from its action menu. Compare the state, evaluated value, time, and any error message. A delivery error means the metric check and external transport need separate attention: in-app state can still be saved when Email or Telegram fails.

A recovery follows an earlier firing transition when the condition becomes normal. Repeated Firing evaluations are not new incidents, and a rule that starts Normal does not generate a recovery event. Changing a query or condition resets evaluation of the updated rule; do not use edits to simulate real incidents on production rules.

## Delivery and access

All signed-in users receive in-app firing/recovery events automatically. Choose **In-app only**, **Email**, **Telegram**, or **Email + Telegram** in the rule's Notifications section. Select one matching hook for each external method. Administrators configure recipients in **Settings → Alert Hooks**, with up to 50 email addresses per Email hook or 50 chat IDs per Telegram hook. Rules no longer contain recipient fields. External recipients do not need an Observed account.

For a delivery test, use a dedicated test rule, controlled test readings, and an approved recipient. Preview first, then test a firing and a return to normal. See [Alert Hooks](../settings/alert-hooks.md) and the [complete example](examples.md#test-an-alert-with-controlled-readings).

## Alert when readings stop arriving

Choose **Alert type → No data** to monitor missing or stale readings instead of a numeric threshold.

1. Select the source and a query for one metric or one clearly defined stream.
2. Use time-range macros in the query: `v.timeRangeStart` (and preferably `v.timeRangeStop`) in Flux, or `$timeFilter` in InfluxQL. The query builder uses these conventions. Fixed time windows cannot reliably follow the configured duration and are rejected for this alert type.
3. Set **No data for (seconds)**, between 30 seconds and 30 days. For example, `300` means five minutes.
4. Optionally select a **Timestamp field** and **Reading field**. Auto recognizes `_time`, `time`, or `timestamp`, and numeric readings. Return original sample times with `Z` or an explicit offset.
5. Preview the condition, choose the evaluation interval, and save. Use a zero pending period to fire on the first check confirming the configured absence.

Each check queries the configured duration ending at the current server time. No readings, null-only readings, or a latest valid sample at least that old meets the condition. A fresh valid sample clears it. An additional pending period delays firing further. Checks run on the evaluation schedule, so notification time can be later than the exact duration boundary.

Example Flux query, with the bucket and field adjusted to your source:

```flux
from(bucket: v.defaultBucket)
  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)
  |> filter(fn: (r) => r._measurement == "readings" and r._field == "value")
  |> filter(fn: (r) => r.sensor == "sensor-01")
  |> last()
```

Use original samples rather than window means, `fill(usePrevious: true)`, or generated heartbeat values. A combined query has recent data when any selected reading is recent; create separate rules for individual sensors when each must be monitored.

Query failures, invalid/future timestamps, and truncated results produce **Error**, not Firing or recovery. They need a separate investigation. No-data rules reuse the same role capabilities, pause/mute behavior, in-app notifications, optional Email/Telegram, and firing/recovery deduplication as threshold rules. Their notifications show **Data age** and **No data for** rather than comparing the reading's numeric value. If no sample exists in the check window, the last reading is unknown; Observed does not invent a timestamp.


Alert Hooks are managed under **Settings → Alert Hooks**. Alert-rule settings select existing Email/Telegram hooks without a separate management shortcut.


## SHMS interpretation

Use rules to track the sensor conditions and data-availability windows defined by your monitoring plan. Confirm the sensor identity, units, aggregation, and timestamps before enabling a rule. Firing and recovery describe this rule's condition; they are not independent assessments of structural safety. Missing data identifies an absence of readings in the query window, not its physical cause.

## Deleted alert rules

![Deleted alert-rules collection with demonstration data](../assets/screenshots/alert-rules-deleted.png)

*Demonstration data only. Restore and permanent removal are available to Admins and Editors through the action menu.*

Use the **Active / Deleted** filter to switch the server-paged collection. Active rules include both enabled and paused rules; Deleted is a separate lifecycle state. Search and list/grid views work in both collections.

- **Move to Deleted** retains the rule configuration and its last stored evaluation history. It excludes the rule from scheduling, active counts and normal detail reads. Deleted rules cannot be edited, evaluated, paused/resumed or muted through the regular actions.
- **Restore** returns the configuration to Active in **Paused** state. Previous evaluation runtime, pending duration, firing episode and delivery receipts are cleared. Review its condition and notification targets, then explicitly resume evaluation. A newly firing condition can create a new notification episode after resuming.
- **Delete permanently** is offered only in Deleted. It removes the rule configuration irreversibly. Existing in-app notification and Activity Log history remains; the operation does not send a recovery message.

Admins and Editors have these actions. Viewers can browse deleted metadata without changing it. Lifecycle commands use the same evaluation lock as edits and evaluations: if an evaluation is in progress, wait and retry the command. Once deletion succeeds, no subsequent evaluation starts for that rule. An evaluation already in progress may finish before deletion can acquire the lock.

Deleted rules retain their data-source, folder and Alert Hook references. Restore and edit the rule, or permanently remove it, before deleting those dependencies. Neither form of deletion removes InfluxDB measurements or retracts already delivered Email/Telegram messages.
