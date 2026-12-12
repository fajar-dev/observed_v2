# Activity log

Administrators use **Settings → Activity log** to review sign-ins and saved data changes. Editors and Viewers cannot read cross-account history. The log records only login outcomes and successful **create, update, delete, restore and permanent-delete** operations, rather than every request or page visit.

## Browse records

Use **List view** or **Grid view** beside the search and filters. Both retain the current server page, actor, action, outcome, timestamp and Details action. Switching presentation does not create an activity entry.

## Open and search the history

![Activity log with synthetic sign-ins and saved changes](../assets/screenshots/activity-log.png)

1. Sign in as an Admin and open **Settings**.
2. Select **Activity log**. The newest entries appear first.
3. Search for a recorded user name/email, action code, route template or resource UUID.
4. Optionally filter **Area** and **Result**. Search, counts, filters and pagination run on the server.
5. Open a row's action menu and choose **Activity details**.

Lists default to ten records; page sizes of 10, 25, 50 and 100 are available. Changing search/filters returns to the first page. Reopen the tab to load newer records; the page does not continuously poll itself or provide a separate Refresh button. The API additionally supports an actor UUID and inclusive date bounds.

## What is recorded

| Action | Examples |
| --- | --- |
| Sign-in | Completed password/MFA/provider login; failed login attempts |
| Create | New dashboard, alert rule, source, Alert Hook, user or folder; initial administrator creation |
| Update | Saved dashboard/panel/settings changes, restored dashboard configuration, alert pause/mute changes, user/profile/preference changes, MFA activation/disable/recovery-code replacement and provider linking |
| Delete | Deleted dashboard, rule, source, hook, user or folder; explicitly revoked account sessions are recorded as a change to revocation state |

A password step requiring MFA is not yet a completed login. It is logged after verification, or as a failed login when verification fails. Failed login attempts without a verified identity show **Unauthenticated**, without recording the submitted credentials/email. A failed mutation is not a saved change. Saving identical values does not create a change record just because a revision/timestamp advanced.

## Read the changes

![Activity details with synthetic before and after values](../assets/screenshots/activity-details.png)

The detail panel identifies the actor, time, action, resource, request template and status. For mutations, **Changes** lists:

| Column | Meaning |
| --- | --- |
| Field | Changed property; nested panel paths identify the affected panel by its stable ID |
| Before | Previous saved value; an em dash represents absence/null |
| After | New saved value; deletion removes the previous value |

For example, renaming a dashboard shows `name` changing from `Bridge monitoring` to `Bridge A monitoring`. Editing a panel can show its title, precision, colors or layout fields. Adding/deleting a record shows its permitted added/removed fields. Changes are compared at the persistence boundary; the browser cannot submit arbitrary audit messages or choose another actor.

Passwords, tokens, ciphertext, MFA recovery material, raw query text, credential-bearing URLs, image/content payloads and unapproved complex values are represented by a **Changed** marker without their before/after contents. Private values are never copied into the activity entry. Safe scalar text previews are bounded; the log is not a complete configuration backup. Panel array order changes are identified separately from field changes.

Names/emails/roles are historical actor snapshots. Renaming or deleting an account does not rewrite its old identity. Resource UUIDs remain useful after resource deletion. Older retained entries may have no change details because they predate field-level capture; those values cannot be reconstructed reliably afterward.

## What is excluded

Opening a page/dashboard, listing/searching records, queries and dashboard refresh, inspector reads, variable discovery, previews, connection tests, manual alert evaluation, downloads/exports, sign-out, session renewal, notification traffic and reading Activity log do not create entries. Unsaved typing, hovering and background scheduler work are also excluded.

Earlier broad activity rows are retained in the database without deletion, but only login/create/update/delete/restore/permanent-delete records in the supported areas are shown. Historic failed change attempts are excluded. No migration fabricates before/after values for older entries.

## Privacy and reliability

The application exposes read-only activity history to Admins; it has no edit/clear/delete-history action. Database operators own retention and backup policy. Activity is not cryptographic proof against a database owner, nor an engineering assessment of structural safety.

Only successful request-scoped mutations are emitted. Field differences are collected from actual persistence operations, not a later re-read that could already contain another user's update. Scope isolation prevents concurrent requests or the scheduler from borrowing another user's identity. Audit persistence remains separate from the underlying mutation transaction: an audit failure is reported operationally and does not roll back an already committed user change. A crash between commit and audit insertion can leave a missing entry.

Account names, emails and permitted changed settings are visible to Admins. Do not put secrets in display names or descriptions. For a support investigation, share only the necessary time, action, resource identifier and sanitized change details.

See [Users and roles](users-and-roles.md), [Authentication](authentication.md) and [operational logging](../operations/logging.md). Operational file logs and alert evaluation history are separate facilities with their own purpose.

Soft deletion records the saved `deletedAt` transition. Restoration and permanent deletion have distinct action labels. Historical actor snapshots and change records survive permanent dashboard or alert removal.

## External System changes

![External System actor alongside historical user actors](../assets/screenshots/activity-external.png)

*Demonstration activity only; no API key or live account material is shown.*

Requests authenticated by the installation's `x-api-key` header use **External System** as their actor. This is an integration identity, not a user account: no email or user ID is displayed, and deleting a user does not affect these entries. Search for `External System` to find its saved changes. Personal user entries continue showing the name/email snapshot recorded at the time. The table and detail label use **Actor** to cover both kinds.
