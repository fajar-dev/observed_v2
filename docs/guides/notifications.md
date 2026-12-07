# Notifications

Notifications keep you informed when an alert fires or recovers. Every signed-in user receives the same alert event history, with no assignment step.

## Open your inbox

![Notification inbox showing a recovery event, values, and time](../assets/screenshots/notifications.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

Choose the bell in the header to see recent notifications. New alert events enter the inbox automatically, with the newest notifications at the top. Each item shows its status, alert name, source, relevant values, summary, and complete event time.

The inbox is an event history without read/unread states, counters, or acknowledgement actions. Opening or closing it does not change an event. An empty inbox means there are no available notifications yet; check whether any rule has produced a firing/recovery event.

A red dot appears on the bell when notifications are available. Clicking the bell clears it for the current page session. A new event shows it again. Refreshing the page or signing out and back in restores the dot when the inbox contains notifications; an empty inbox never shows it. This indicator exists only in memory and does not mark events as read.

The bell is available to every signed-in user. Kiosk mode hides the main header, including the bell.

## Realtime updates

New events appear automatically while you are signed in. Alert pop-ups are enabled by default. Turn them off under **Profile → Notifications → Alert pop-ups** if you prefer to use the inbox only.

Turning pop-ups back on shows future events rather than replaying old ones. Signing out clears the previous account's notification display.

Disabling an account or revoking its session ends notification access until an enabled account signs in again. Email/Telegram delivery is optional and separate from the inbox; see [Alert Hooks](../configuration/alert-hooks.md).

## Notification sound

New firing/recovery pop-ups include a short local chime. **Profile → Notifications → Alert pop-ups** controls both the pop-ups and their sound, is enabled by default, and is saved with your account. **Test sound** checks playback while this preference is on. Turning pop-ups off stops both visual announcements and sound; inbox updates and external delivery continue normally.

Click or press a key once after opening the application to allow browser audio. A blocked or unsupported audio context remains silent without interrupting pop-ups or the inbox. History, reloads, repeated event frames, and enabling pop-ups do not replay past events. Bursts are grouped into a short chime rather than overlapping sounds. Sound follows new events in kiosk mode while the application is open. Check device/tab volume and browser autoplay settings if nothing is audible. Signing out, changing accounts, leaving for standalone documentation, or turning pop-ups off stops scheduled audio. Closing the application ends audio delivery; this is not an operating-system push notification.

## Load older notifications

Scroll down inside the inbox to load older notifications automatically, 25 at a time. Realtime events continue to appear at the top without discarding the history you have loaded. A retry action appears if loading fails. Opening the inbox again starts from the latest events. Authentication applies to every history request, and timestamps and event cursors retain their original ordering.

## Notification details

| Detail | Meaning |
| --- | --- |
| Firing / Recovered | The alert transition that produced this event |
| Alert name | The rule that was evaluated |
| Source | The data connection used by the rule |
| Current value | The value calculated at the event, not a live-updating reading |
| Threshold | The comparison and boundary used at the event |
| Summary | Context saved on the rule |
| Event time | When the event occurred, formatted in the installation's time zone |

A notification is an event record. An older Firing item can remain in history after a later recovery. Open the alert list and its latest evaluation to check the current condition. Viewing an event does not silence the rule or change its state.

## Inbox, pop-ups, and external delivery

- The **inbox** is the signed-in user's available event history.
- **Alert pop-ups** announce new firing/recovery events on screen with a sound when the profile preference is on.
- **Email/Telegram** goes to the recipients configured on the hooks selected by the rule. Lists are managed in Configuration → Alert Hooks, not on individual rules.

Disabling pop-ups does not unsubscribe from the inbox or external delivery. Closing a pop-up does not delete its inbox event. The optional MFA setup reminder is an account-security notice, so the alert pop-up preference does not hide it.

## When nothing arrives

Check that the rule is enabled, unmuted, and actually reached Firing after any pending period. Confirm that you are signed in to an enabled account. A normal reading, a preview, missing data, or a query error does not create a new firing/recovery event by itself.

For missing Email/Telegram messages, check the hook recipient list and delivery history separately. For missing realtime updates, check the connection and reload if necessary; loaded history and future updates must still require a valid signed-in session. See [troubleshooting](troubleshooting.md).
