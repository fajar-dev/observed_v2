# Notifications

Notifications keep you informed when an alert fires or recovers. They follow the alert rules you can view, with no separate notification setup.

## Open your inbox

![Notification inbox showing a recovery event, values, time, and read action](../assets/screenshots/notifications.png)

*Example screen using demonstration data. Available actions depend on your role and permissions. Select the image to open it at full size.*

Choose the bell in the header to see recent notifications. Each item shows the alert, source, relevant values, and event time. Choose **Mark as read** for an individual item, or **Mark all read**. Items retain a simple text layout with a status icon, alert name, source, current value, threshold, summary, and complete timestamp. The time and read action share a row when space allows and wrap on small screens.

Read status is personal to your account. The unread count can be larger than the recent list. An empty inbox means there are no available notifications yet; you may also need access to the relevant alert rules.

The bell remains available even when no alert rules are assigned to you. Kiosk mode hides the main header, including the bell.

## Realtime updates

New events appear automatically while you are signed in. Alert pop-ups are enabled by default. Turn them off under **Profile → Notifications → Alert pop-ups** if you prefer to use the inbox only.

Turning pop-ups back on shows future events rather than replaying old ones. Signing out clears the previous account's notification display.

If an administrator removes your access to an alert, its notifications are no longer available to you. Email delivery is optional and separate from the inbox; see [Email configuration](../configuration/email.md).

## Load older notifications

Scroll down inside the inbox to load older notifications automatically, 25 at a time. Realtime events continue to appear at the top without discarding the history you have loaded. A retry action appears if loading fails. Opening the inbox again starts from the latest events. Access checks apply to every history request, and timestamps and event cursors retain their original ordering.

## Read a notification

| Detail | Meaning |
| --- | --- |
| Firing / Recovered | The alert transition that produced this event |
| Alert name | The rule that was evaluated |
| Source | The data connection used by the rule |
| Current value | The value calculated at the event, not a live-updating reading |
| Threshold | The comparison and boundary used at the event |
| Summary | Context saved on the rule |
| Event time | When the event occurred, formatted in the installation's time zone |

A notification is an event record. An older Firing item can remain in history after a later recovery. Open the alert list and its latest evaluation to check the current condition. Marking an item as read is not an acknowledgement workflow and does not silence the rule or change its state.

## Inbox, pop-ups, and email are different

- The **inbox** is the signed-in user's available event history.
- **Alert pop-ups** announce new firing/recovery events on screen when the profile preference is on.
- **Email** goes to the addresses explicitly saved on a rule using its selected SMTP account.

Disabling pop-ups does not unsubscribe from the inbox or email. Closing a pop-up does not delete its inbox event. The optional MFA setup reminder is an account-security notice, so the alert pop-up preference does not hide it.

## When nothing arrives

Check that the rule is enabled, unmuted, and actually reached Firing after any pending period. Confirm that your account can view that rule. A normal reading, a preview, missing data, or a query error does not create a new firing/recovery event by itself.

For missing email, check the recipient list and delivery history separately. For missing realtime updates, check the connection and reload if necessary; loaded history and future updates must still respect your current account access. See [troubleshooting](troubleshooting.md).
