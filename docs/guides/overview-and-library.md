# Overview and dashboard library

## Your home page

Overview gives you a summary of your dashboards, alerts, and recent activity. What you see depends on your account permissions.

Use **Quick access** to create a dashboard or alert rule when your role allows it. A data source must be configured first. Recently updated dashboards help you return to your work, while alert activity highlights changes to review.

Counts summarize available resources; they do not confirm that data is current or that a connection is working. If a section cannot load, use its retry action.

## Find a dashboard

![Dashboard library with search, filters, list actions, and pagination](../assets/screenshots/dashboard-library.png)

*Example screen using demonstration data. Available actions depend on your role and permissions. Select the image to open it at full size.*

Open **Dashboards** to browse available dashboards. Search by name, filter by folder, sort the list, or switch between list and grid views.

Folders help organize dashboards by project, location, device group, or another useful category. If a dashboard is missing, clear your filters and ask an administrator to check your access.

## Create or reuse a dashboard

**New dashboard** offers **Create new** and **Import JSON**. Admins and Editors can create dashboards once a data source is configured. If none is available, Administrators can add one in Configuration; Editors should contact an Administrator.

The action menu offers options such as open, duplicate, export, and remove, depending on your access. Administrators can also manage folders. Organizing a dashboard into a folder does not change who can access it.

Continue with [dashboard editing](dashboards.md) or [import and export](json-import.md).

## Browse longer lists

Dashboard, alert, data source, SMTP account, and user lists share pagination. The Showing range reports the visible records and filtered total, for example “Showing 1–25 of 80 records”. **Rows per page** offers 10, 25, 50, or 100 items (25 by default); use the page controls to move through results. Searching, filtering, sorting, or changing the limit returns to the first page. Dashboard grid and list views use the same page. Pagination is hidden when the list or filtered results are empty.

On small screens, tables keep their columns and scroll horizontally within their container. Bottom navigation gives access to the pages allowed by your account. The appearance toggle is in the mobile header. Desktop navigation remains in the sidebar. Kiosk mode hides both navigation areas.

## Understand the summary cards

Dashboard and alert information is limited to resources your account can access. Data sources are shared with signed-in users; account administration and connection settings still require an Admin. A count is a resource count, not a health or freshness guarantee. The SMTP account card describes configured email senders, not email recipients.

**Your dashboards** is a shortcut to recently updated dashboards, rather than a second dashboard library. Use **Browse all** for the complete list. **Needs attention** highlights alert states that need review; **Recent activity** lists available firing and recovery events. A quiet activity list does not prove that every metric is normal: check the rule's enabled state and latest evaluation as well.

## Use search, filters, and sorting together

1. Type part of a dashboard's name in the library search.
2. Choose a folder if you want a narrower result.
3. Change the sort order to find the most recently updated or the desired name order.
4. Switch between list and grid presentation without changing the selected resources.
5. Clear filters if the expected dashboard is missing.

A folder is an organizational label. Moving a dashboard into a folder does not grant or remove anyone's permissions.

## Choose a library action

| Action | Result |
| --- | --- |
| Open | Opens the saved dashboard |
| Duplicate | Creates a separate dashboard configuration that can be edited independently |
| Export JSON | Downloads configuration for reuse; does not export all historical readings |
| Remove | Removes the dashboard after confirmation, subject to your access |

Available actions depend on your role and ownership/access. An Editor can remove their own dashboard while retaining Edit access; an Edit grant to someone else's dashboard does not make that person its owner. Removing a dashboard does not remove its source data or independently created alert rules.

## Pagination examples

“Showing 26–50 of 80 records” means you are viewing the second page at 25 rows per page. Change **Rows per page** to fit your working screen, or use the first, previous, next, and last controls. On mobile, the page controls sit together below the summary. A single page still shows its range; an empty result hides pagination. Search and filters determine the total shown.
