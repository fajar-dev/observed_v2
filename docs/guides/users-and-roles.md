# Users and roles

Every signed-in user can see all dashboards, alert rules, and notification history. The account role determines which actions are available. There are no resource assignments, individual grants, or creator-only editing/deletion rules.

## Browse records

Use **List view** or **Grid view** beside Search users. Cards retain account roles, status, MFA status, last sign-in and account actions. Search and pagination remain server-side in both views.

## Role matrix

| Action | Admin | Editor | Viewer |
| --- | --- | --- | --- |
| View all dashboards, alerts, and notifications | Yes | Yes | Yes |
| Query configured sources and inspect dashboard data | Yes | Yes | Yes |
| Export dashboards and snapshots | Yes | Yes | Yes |
| Create, edit, and delete any dashboard or alert | Yes | Yes | No |
| Preview and evaluate alert rules | Yes | Yes | No |
| Read cross-account Activity log | Yes | No | No |
| Manage users and connection settings | Yes | No | No |
| Administer folders | Yes | No | No |
| Manage own Profile, MFA, sessions, and alert pop-ups | Yes | Yes | Yes |

Editor access applies to existing and future monitoring resources, regardless of who created them. Viewer access is read-only; it does not become editable through a dashboard URL or a direct API request. Notifications enter the inbox directly, without read/unread tracking.

## Add an account

![Users showing account roles and MFA status](../assets/screenshots/users.png)

*Example screen using demonstration data. Select the image to open it at full size.*

1. Sign in as an Admin and open **Users**.
2. Choose **Add user**.
3. Enter the name, email address, and a local password of at least 12 characters.
4. Select **Admin**, **Editor**, or **Viewer**, and choose whether the account is enabled.
5. Save. The user can immediately see all monitoring resources after signing in; no assignment step is required.

See the [account input example](../examples/user.json). Its password is synthetic and must be replaced for a real account.

## Change a role or account

Open the account's action menu and choose **Edit**. Change its name, email, role, enabled state, or local password. Leaving the password empty preserves it. A role, password, or enabled-state change revokes affected sessions, so the user must sign in again before continuing.

Disabling an account blocks sign-in and ends its sessions. The application prevents removing your own account, removing your own administrative access, or leaving the installation without an enabled Admin.

The **MFA** column reports the user's local authenticator status. It is not an administrator enforcement switch and does not report a provider's MFA policy. Users manage enrollment and recovery codes in Profile; resetting a password does not bypass MFA.

## Shared data boundary

All signed-in users can query every configured source and view every saved monitoring resource, including historical notifications. Folders organize content and do not partition access. Use a separate installation when groups must not share monitoring data.

## Common questions

- **A new account sees existing dashboards:** this is expected for every role.
- **An Editor can remove another user's dashboard:** Editors manage all monitoring content; ownership does not limit them.
- **A Viewer sees no editing buttons:** Viewers can inspect and export content but cannot change it.
- **The account was signed out after a role change:** sign in again to use the current role.
- **Notifications are empty:** check that a rule has produced a firing/recovery transition. No per-rule assignment is needed.
