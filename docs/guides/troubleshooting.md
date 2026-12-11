# User troubleshooting

Start with the affected page and the exact message. A connection problem, an empty result, a display setting, and an access restriction need different fixes. These checks do not require changing live readings or disabling security.

## A page or button is missing

Check your role with an Admin. Every role can view all monitoring content; Admins and Editors can create, edit, and remove dashboards and alerts. Only Admins manage connections and users. A data source must exist before source-dependent creation actions become available.

Clear dashboard search and folder filters before concluding that a dashboard has disappeared. After a role change, sign in again. If the account is disabled, contact an Admin.

## A panel shows No data

1. Choose a range that includes known readings.
2. Check dashboard variable selections and device/tag filters.
3. Confirm the panel uses the intended source, measurement, and field.
4. Run the query and inspect its returned rows.
5. If another source was selected or imported, confirm that it has compatible data.

No data means no usable result for the current query. It does not necessarily mean the source server is unavailable. A null mapping changes returned missing values; it does not manufacture a row for an empty result.

## A panel shows an error or times out

Read the query error and identify which query failed. Ask an Admin to test the source connection. Check whether the configured query language is supported by that server. Narrow the time range, select fewer fields/devices, or aggregate dense readings before retrying.

A working connection test does not guarantee that an individual query has valid syntax or access to every measurement. If results are truncated, reduce the result size before interpreting it. See [source configuration](../settings/data-sources.md).

## Values or colors look wrong

Compare the raw query result in the inspector with the displayed unit, decimals, calculation, Min/Max, thresholds, and field overrides. Check whether the stored percentage is a ratio or a 0–100 reading. A display name does not convert units.

Value mappings use the first matching rule. A field override can replace the panel's mapping rules. Display thresholds use `>`, `≥`, `<` or `≤` with the last matching color rule winning; base color applies when none match. Existing starting values are read as inclusive `≥`. Alert comparisons are configured independently. Changing one does not change the other. For unexpected sensor-map colors check marker, field, query, then panel overrides. For missing chart lines check Threshold display, query/field scope and visible axis bounds.

## Layout changes did not stay

Apply the panel first, then save its dashboard. Rows, panel placement, and settings remain a draft until saved. Discarding abandons them. If another person saved a newer revision, reload and reapply your intended changes.

On mobile, stacked panels and rows are a responsive presentation. They do not mean desktop coordinates were lost. Wide tables scroll inside their container.

## An alert does not fire

Check all of the following:

- The rule is enabled and not paused.
- Its query returns usable numeric readings in the rule's own range.
- The intended numeric field and calculation are selected.
- The comparison is correct, including equality at the threshold.
- The pending period has elapsed through successful evaluations.
- You are looking at the latest evaluation rather than an old inbox event.

A query error or No data is not a normal reading. Dashboard refresh settings do not control alert evaluation. Preview checks a condition but never notifies. See [alert states](alerts.md#understand-alert-states).

## An alert fired but no notification appeared

For the inbox, check the rule state and mute settings. Only firing and recovery transitions produce the expected events; repeated evaluation of the same incident is not a new incident. The inbox is shared by all signed-in users and remains empty until an alert produces an event.

For on-screen pop-ups, check **Profile → Notifications → Alert pop-ups**. Turning this on affects future events, not a replay of old ones. For older history, scroll inside the inbox and use retry if loading failed.

For email, check that the rule selects an Email hook with the correct recipient list. Ask an Admin to review connection tests, sender restrictions, delivery errors, provider limits, and spam folders. SMTP acceptance does not guarantee inbox placement. For Telegram, verify the bot token, destination chat IDs, bot access, and posting permissions. See [Alert Hooks](../settings/alert-hooks.md).

## Sign-in or MFA fails

Use the account credentials for this installation. Restart a verification flow that has expired. For authenticator codes, enable automatic time on your device and use a fresh code; include leading zeros. A consumed recovery code cannot be reused. Google and Microsoft follow their own security policies.

If you forgot a local password, contact an Admin. Resetting a password does not disable existing MFA. Without your authenticator or an unused recovery code, there is no automatic bypass. See [sign-in and Profile](authentication.md).

## An import fails

Keep the original JSON file. Check that it is complete, choose local source mappings, and review query-variable sources as well as panel sources. Run query checks and read the named panel or variable error. Empty results are different from failed queries. Supported classic Grafana imports can still need manual adjustments. See [import troubleshooting](json-import.md#import-problem-checklist).

## What to include when asking for help

Provide the page, action, approximate event time with time zone, exact visible message, expected result, and whether it happens on desktop or mobile. If relevant, include a screenshot with private information removed and the affected dashboard/panel/rule name.

Never send passwords, SMTP credentials, API tokens, authenticator QR codes, setup keys, recovery codes, or an unreviewed environment file. Review exports and query text before attaching them. Administrators can use the more technical [operations troubleshooting guide](../operations/troubleshooting.md).
