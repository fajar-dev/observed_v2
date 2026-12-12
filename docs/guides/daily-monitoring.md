# Daily monitoring and handover

For detailed refresh, stale-result, zoom, precision and export behavior, see [realtime monitoring and inspection](realtime-monitoring.md).

Use this workflow to operate an existing monitoring dashboard, investigate a change, and hand work to another person. Any signed-in role can read monitoring content. Editing dashboards/rules requires Admin or Editor; connection and account administration requires Admin.

This is an application operating procedure, not a structural engineering response plan. Follow your organization's engineering thresholds, escalation responsibilities, and incident procedures when interpreting sensor conditions.

## Start-of-shift checklist

1. Sign in with your own enabled account and confirm the correct installation.
2. Open the intended dashboard from **Recent dashboards** or the library.
3. Confirm the structure name, sensor variables, source selection, range, and application time zone.
4. Refresh and inspect the latest returned timestamp, rather than relying on an existing line or number.
5. Check important panels for errors, No data, missing series, or truncated results.
6. Open **Alerts** and review Firing, Pending, No data, Error, paused rules, and mute deadlines.
7. Open the notification bell and compare event times with the current rule states.
8. If pop-ups/sound are expected, check your Profile preference and **Test sound** after interacting with the browser.
9. Record unresolved issues in your team's handover process.

![Overview and Recent dashboards used to return to monitoring work](../assets/screenshots/overview.png)

Overview resource counts describe configuration; Firing alerts counts the latest stored firing evaluations of enabled rules. They do not prove that sources are reachable, that readings are fresh, or that every sensor is Normal.

## Set up a continuously visible display

![Kiosk presentation retaining time and refresh controls](../assets/screenshots/dashboard-kiosk.png)

1. Use a Viewer account if the display does not need editing access.
2. Select a dashboard suitable for the screen and verify that its saved configuration is correct.
3. Set the variables and time range for the intended structure/sensors.
4. Choose the appropriate refresh interval and run a manual refresh.
5. Verify timestamps and expected values in representative panels.
6. Enter **Kiosk mode**.
7. Keep **Exit kiosk**, time controls, and variables reachable for operators.
8. Arrange browser/device power and network settings through your normal IT process.
9. Recheck the display after a network interruption, browser restart, or account change.

Kiosk hides the application shell; it is not a public link or a separate display session. Token renewal is automatic without an absolute session deadline, but explicit revocation, sign-out, cookies, browser policy, network, and server availability still affect access. Sign in again if requested instead of assuming kiosk bypasses authentication.

The tab refresh timer pauses when the browser considers the tab hidden. Keep the monitoring tab visible. Server alert evaluation does not depend on that tab being visible or open.

## Confirm whether a reading is current

1. Identify the panel's source, selected sensor, unit, and calculation.
2. Review the time range and any variable selections.
3. Open **Query inspector → Data**.
4. Compare returned timestamps with current application time and your expected sampling interval.
5. Distinguish the latest received reading from a mean or maximum over a window.
6. If the result is stale or empty, investigate the source/query rather than interpreting a retained display as a new measurement.

![Inspector Data tab for checking timestamps and raw readings](../assets/screenshots/query-inspector.png)

A successful query can return historical readings. A short fixed query window can also ignore the dashboard controls. For an absence-monitoring rule, use a moving time-window query and original timestamps as described in [No data alerts](alerts.md#alert-when-readings-stop-arriving).

## Investigate a firing notification

1. Record the alert name, event time, source, summary, displayed value/age, and condition.
2. Open the alert list to find its current state; an inbox event is historical.
3. Review evaluation history, including errors and the preceding transition.
4. Open the relevant dashboard and reproduce the sensor selection and time range around the event.
5. Inspect raw readings, timestamps, units, and calculation.
6. Follow your organization's escalation procedure with the verified information.
7. If a change is authorized, distinguish a display adjustment from a rule-condition change and save the appropriate resource.

Do not edit a live threshold simply to clear a Firing label. Recovery means the configured rule returned to normal after firing; it does not independently certify structural safety. For threshold rules, missing readings and query errors are not recovery.

## Investigate missing notifications

| Layer | Checks |
| --- | --- |
| Rule | Enabled, unmuted, true condition, pending period completed, no query error |
| Shared inbox | Signed in, correct installation, event history loaded, event actually produced |
| Pop-up and sound | Profile preference, user interaction, device/tab volume, browser audio permission |
| Email | Selected hook, recipient list, SMTP verification, delivery history, spam/downstream handling |
| Telegram | Selected hook, destination chat IDs, bot membership/posting access, delivery history |

**Preview condition** does not notify. **Evaluate now** can notify. Do not run delivery tests against real destinations without the appropriate operational authorization. Use a dedicated test rule and approved destinations for a controlled test.

## Plan a maintenance period

An Admin or Editor can pause a rule to stop scheduled checks, or mute it to retain evaluations without delivery during a defined period. Record the reason, affected rule names, expected end, and person responsible for restoring service in your team's process.

Before maintenance ends:

1. Restore sources and confirm fresh timestamps.
2. Review the query and last evaluation rather than assuming connectivity implies data.
3. Resume paused rules or review mute deadlines as appropriate.
4. Confirm that intended delivery hooks remain selected.
5. Watch the next evaluation and document unresolved errors.

Changing an Alert Hook's recipients affects all rules using it. Changing a source can affect panels, variables, and rules. Check those references before treating either change as local to one dashboard.

## Capture useful evidence

Choose the format matching the task:

| Format | Use | Does not include |
| --- | --- | --- |
| Panel/dashboard PNG | A visible state for a report or handover | Automatically updating readings |
| Panel/dashboard SVG | Self-contained rendered view for compatible viewers | A universal chart-only vector model |
| Query inspector CSV | Returned rows for further examination | The full source database |
| Dashboard JSON | Reusable dashboard configuration | Users, hook credentials, or all metric history |

Wait for the displayed query and images to finish. Expand rows needed in the report. Record range, variables, zone, and capture/event time with your handover. Check exported content before sharing: labels, queries, embedded photographs, and URLs can contain private information.

## Handover record

Use your existing approved recording system. Observed does not add a separate handover or incident-ticket module.

| Record | Include |
| --- | --- |
| Monitoring context | Installation, dashboard/structure, selected sensors, source, range and zone |
| Current condition | Last verified sample time and significant alert states |
| Exceptions | No data, query errors, partial results, paused/muted rules |
| Actions | Authorized changes made, saved configuration, and relevant version/export |
| Delivery | Missing destinations or known Email/Telegram failures |
| Follow-up | Responsible person, next check, and escalation reference |

Avoid passwords, authentication QR codes, recovery codes, source tokens, bot tokens, or SMTP credentials. If you need support, share the exact error and sanitized reproduction steps rather than a whole private configuration export.

## End of work

Save authorized edits or deliberately discard them. Do not leave an unsaved editor as the monitoring display. Verify the viewing configuration and refresh state for the next operator. Sign out from personal/shared working devices according to your policy; do not accidentally revoke a separate monitoring display when reviewing active sessions.

Continue with [Notifications](notifications.md), [Alerts](alerts.md), [Query troubleshooting](troubleshooting.md), and the [complete user manual](user-manual.md).
