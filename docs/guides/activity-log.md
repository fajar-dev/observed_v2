# Activity log

Activity log lets Administrators review user access and changes across the installation. Editors and Viewers cannot read this cross-account history. Every role's authenticated actions can be recorded; a role does not need access to the history page to appear in it.

## Open the history

![Activity log showing fictional users, actions, results, filters and pagination](../assets/screenshots/activity-log.png)

1. Sign in as an Admin.
2. Open **Settings**, then select the **Activity log** tab.
3. Review the newest entries at the top.
4. Open the row’s three-dot action menu and choose **Activity details** to inspect its metadata.
5. Reopen the Activity log tab to load newer events. The page does not continuously poll itself.

History begins when this feature is installed. Earlier activity is not reconstructed. An empty list can mean there are no recorded actions yet, or that the current search/filters have no matches.

## Search and filter

| Control | Use |
| --- | --- |
| Search users, actions or resources | Search recorded actor names/emails, action codes, route templates, or resource UUIDs |
| Area | Focus on dashboards, alerts, sources, hooks, users, accounts, authentication, folders, queries, or Overview |
| Result | Show Success, Failed, or all results |
| Rows per page | Select 10, 25, 50, or 100 records |
| Pagination | Move through the filtered result without loading the entire history |

Search/filtering/pagination happens on the server. Changing criteria returns to the first page. Combine a user search with an area/result filter, then clear them before concluding that an event is missing. The HTTP API also supports an actor UUID and inclusive timestamp boundaries for integrations; these are not separate date controls on this page.

## Read an entry

![Activity details with a historical user snapshot and credential-free request metadata](../assets/screenshots/activity-details.png)

| Detail | Meaning |
| --- | --- |
| Time | Recorded event time, displayed in the application's time zone |
| User | Identity snapshot at the event; Unauthenticated for attempts without a verified identity |
| Action | The operation, such as viewed, created, updated, evaluated, tested, signed in, or exported |
| Area | The affected application feature |
| Result | Whether the operation succeeded or failed |
| Request | HTTP method and a template such as `/api/dashboards/:id` |
| Response status | Transport result; OAuth failure may redirect with 302 while the logical outcome is Failed |
| Resource ID | A known target UUID when available; not the full resource configuration |
| Event ID | Identifier for locating this record during support investigation |

Names/emails/roles are snapshots. Renaming or deleting an account does not rewrite its old records. Deleting a dashboard does not remove the related history. New-resource requests can have no resource UUID when the request route did not identify one.

## What is recorded

- Successful setup, password sign-in, MFA verification, provider sign-in/linking, and sign-out.
- Failed authentication attempts; unidentified attempts do not disclose submitted email/password values.
- MFA enrollment/confirmation/disable/recovery-code management, Profile and notification preference changes, and session actions.
- Dashboard library/detail access, saved dashboard/folder operations, imports, revisions, repairs and diagnostics.
- Alert creation/edits/deletion, previews, evaluations, pause/mute operations and history access.
- Data-source and Alert Hook administration/testing, user administration, and authenticated queries/variable resolution.
- PNG/SVG/JSON/CSV exports reported by the browser after initiating the download.

A successful password step that still requires MFA is recorded as a challenge, not as a completed sign-in. Query logs contain metadata only and can include dashboard refresh queries. Search terms, sensor values, raw query text and variable values are not logged.

## What is intentionally excluded

Automatic refresh-token/session checks, notification streaming/polling, option-list loading, and successful reads of Activity log itself do not generate entries. This avoids a history page continually creating its own history. The automatic alert scheduler is a system process rather than a user action; its normal evaluations remain in rule history and operational logs.

Unsaved typing, hovering, chart interactions, unsubmitted form changes and private file destinations are not recorded. A browser export report indicates that the client initiated the download; it does not prove where a file was saved or whether another program opened it. Clients cannot report arbitrary audit text or choose another user's identity.

## Privacy and operational limits

Passwords, token/cookie/header values, MFA setup material, recovery codes, SMTP/bot credentials, request/response bodies, URL query parameters, downloaded contents and raw error stacks are excluded. Names and account emails remain visible to Admins as audit identity information. Avoid placing secrets in account display names.

The history is read-only through the application: there is no edit, clear or delete button. Database administrators remain responsible for backup, storage and retention. The application does not automatically expire old activity rows. This is not a cryptographic proof against database-owner changes.

Activity writes are independent of the underlying operation. If audit persistence fails, operational logging reports that failure; an already completed action is not reversed. A missing entry during a database/process interruption is not evidence that an action never occurred. Use application logs, source logs and your operating procedures for a full investigation.

## Example investigation

1. Search the user's name or email.
2. Filter **Dashboards** and **Failed** to inspect an unsuccessful change.
3. Open Activity details and record its time, resource ID, method, route template and response status.
4. Compare with the saved dashboard/version and any exact error seen by the user.
5. Clear Failed to review subsequent successful operations.
6. Share only the metadata needed for support, following your organization's policy.

An entry describes an application action, not a structural safety conclusion. See [Users and roles](users-and-roles.md), [Authentication](authentication.md), [Daily monitoring](daily-monitoring.md), and [Operational file logging](../operations/logging.md).
