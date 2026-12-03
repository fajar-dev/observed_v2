# Users and access

Your role determines what you can do. Permissions determine which dashboards and alerts you can use.

## Roles

| Role | Access |
| --- | --- |
| Admin | Manages all resources, connections, users, and permissions |
| Editor | Creates dashboards and alerts; edits assigned resources with Edit access |
| Viewer | Reads assigned dashboards and alerts |

Editors receive Edit access to resources they create. An Administrator can change that access later. Editors can remove their own resources while they retain Edit access.

Every signed-in user can use available data sources and run queries. Only Administrators manage connection settings. Notifications follow alert access automatically.

## Add a user

![Users table with role, enabled state, MFA status, and account actions](../assets/screenshots/users.png)

*Example screen using demonstration data. Available actions depend on your role and permissions. Select the image to open it at full size.*

Open **Users → Add user**, enter the account details, choose a role, and set a password. When editing an account, leave the password blank to keep the existing password.

New non-Admin accounts need permissions to see existing dashboards and alerts. Editors can create new resources even before existing resources are assigned.

## Assign permissions

![User permissions editor assigning selected dashboards and alerts](../assets/screenshots/permissions.png)

*Example screen using demonstration data. Select the image to open it at full size.*

Open a user's action menu and choose **Permissions**. Set dashboard and alert access separately:

- **No access** hides existing resources.
- **Selected resources** assigns access to specific resources.
- **All resources** applies to current and future resources.

For **Selected resources**, check the dashboards or alerts directly in the checklist. Uncheck an item to remove its grant. Longer lists include a search field. Choose View or Edit beside checked items where available. For Editor accounts in **All resources**, use the default permission and check individual items only to customize their permission; unchecking a customization restores the default. Viewers remain read-only, and Administrators always have full access. Folders do not assign access automatically.

Saving permissions signs the user out so the new access takes effect at their next sign-in. Disabling an account also ends its sessions. The application prevents you from removing your own administrative access or leaving the installation without an active Administrator.

## What permissions cover

Dashboard and alert permissions do not restrict access to the underlying data sources. All signed-in users can query those sources. If separate groups must not access the same data, discuss the deployment requirements with your administrator.

## Choose a role and a grant together

| Example | Recommended setup |
| --- | --- |
| Someone only reviewing selected dashboards | Viewer plus View access to those dashboards |
| Someone receiving in-app alerts for a specific rule | Viewer or Editor plus access to that alert |
| Someone building new dashboards but not editing existing ones | Editor without grants to existing resources |
| Someone maintaining an existing dashboard | Editor plus Edit access to that dashboard |
| Someone administering accounts and connections | Admin |

An Editor with no existing dashboard grants can still create a new dashboard using an available source. The new dashboard receives an Edit grant for its creator. That grant is revocable. Role and permission changes should match the person's job, rather than giving everyone Admin to solve a missing-resource problem.

## Assign selected resources step by step

1. Open **Users** and locate the account.
2. Choose **Permissions** from its action menu.
3. Select **Selected resources** for Dashboards or Alerts.
4. Check each required resource and choose its available access level.
5. Leave unrelated resources unassigned.
6. Save, then tell the user to sign in again and verify the expected list.

**All resources** includes future resources of that kind, so choose it only when that continuing access is intended. Dashboard and alert selections are independent. Granting dashboard access does not also grant alerts using similar queries.

## Manage account changes

Use the account editor to change the name, role, enabled state, or local password. Leaving the password empty while editing preserves it. Local passwords require at least 12 characters. An account created through a sign-in provider may initially have no local password; linking providers and local MFA are managed by the account owner in Profile.

The **MFA** column reports whether the user's local authenticator protection is enabled. It does not report the provider's MFA policy, and it is not an enforcement switch. Resetting a password does not bypass existing MFA.

Disabling an account prevents new sign-ins and ends its sessions. Resource permissions are not a replacement for disabling an account that should no longer use the installation. Account and permission operations can revoke active sessions; advise users to save drafts before planned access changes.

## Understand the source boundary

Every signed-in user can query the configured sources, even when they cannot see a particular saved dashboard. A hidden dashboard is not a barrier around the underlying metric database. Do not connect a source containing data that some signed-in users must never query. Ask the administrator about deployment separation when groups need different data boundaries.

## Common access questions

- **I see the bell but no alerts:** the bell is always available; ask for access to the required rule.
- **I can create but cannot open an existing dashboard:** Editor grants creation; existing resources still require permission.
- **I can edit but cannot remove someone else's dashboard:** Edit and ownership are different. An Admin can manage all resources.
- **Moving to a folder changed nothing:** folders organize dashboards; they do not assign grants.
- **I was signed out after access changed:** sign in again so the updated permissions apply.
