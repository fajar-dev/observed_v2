# Overview and dashboard library

## Your home page

Overview prioritizes dashboard cards, with compact counts for saved dashboards, enabled alert rules and currently firing enabled rules. All signed-in users see the same saved monitoring content.

Use **Quick access** to create a dashboard or alert rule when your role allows it. A data source must be configured first. Recent dashboards prioritizes successful visits in this browser, then fills the four places with newest-created unvisited dashboards, without duplicates. Use Alerts to review rule states and the header bell to view notifications.

Use **Open dashboard** in the header to return to the first suggested dashboard, or select any card. Cards retain the name, folder, description and update date. Cards use the same plain Nuxt UI card treatment as the dashboard library, without images, decorative covers or a repeated Open dashboard footer. The compact welcome banner uses an illustrative cable-stayed bridge panorama with decorative sensor nodes, a blue primary-color gradient and a raised image focal point. These nodes are background artwork, not live readings or installation coordinates. Monitoring summaries share the same subtle primary-color gradient. Cards do not execute sensor queries.

The **Firing alerts** summary opens Alerts filtered to Firing. It counts enabled rules whose latest evaluation is firing, including muted rules; paused rules do not contribute. It is not a live sensor or structural-safety assessment. No evaluations are triggered by opening Overview.

When no dashboards exist, Admins and Editors with configured sources see **Create dashboard** and **Import dashboard**. Without sources, Admins can choose **Add data source**; Editors are directed to their Administrator. Viewers see an explanation without creation or administration actions. Setup progress describes configuration, not verified connectivity.

Counts summarize available resources; they do not confirm that data is current or that a connection is working. If a section cannot load, use its retry action.

![Overview with dashboard cards and monitoring counts](../assets/screenshots/overview.png)

*Demonstration data only. Dashboard cards show saved metadata; counts are not structural-safety certification.*

![First-dashboard setup for an account with a configured source](../assets/screenshots/overview-setup.png)

*Illustrative setup state. Configuration does not establish source connectivity.*

## Find a dashboard

![Dashboard library with search, filters, list actions, and pagination](../assets/screenshots/dashboard-library.png)

*Example screen using demonstration data. Available actions depend on your role. Select the image to open it at full size.*

Open **Dashboards** to browse available dashboards. Search by name, filter by folder, sort the list, or switch between list and grid views.

Folders help organize dashboards by project, location, device group, or another useful category. If a dashboard is missing, clear your filters and confirm that you are using the correct installation and that the dashboard has not been removed.

## Create or reuse a dashboard

**New dashboard** offers **Create new** and **Import JSON**. Admins and Editors can create dashboards once a data source is configured. If none is available, Administrators can add one in Settings; Editors should contact an Administrator.

The action menu offers options such as open, duplicate, export, and remove, depending on your access. Administrators can also manage folders. Organizing a dashboard into a folder does not change who can access it.

Continue with [dashboard editing](dashboards.md) or [import and export](json-import.md).

## Browse longer lists

Dashboard, alert, data source, Alert Hook, and user lists share pagination. The Showing range reports the visible records and filtered total, for example “Showing 1–10 of 80 records”. **Rows per page** offers 10, 25, 50, or 100 items (10 by default); use the page controls to move through results. Searching, filtering, sorting, or changing the limit returns to the first page. Dashboard grid and list views use the same page. Pagination is hidden when the list or filtered results are empty.

On small screens, tables keep their columns and scroll horizontally within their container. Bottom navigation gives access to the pages allowed by your account. On mobile, open More options in the header for Documentation, Appearance and Language. On desktop, these controls remain in the sidebar footer. Choose Light, Dark, or System; System is the default and follows your device theme. Your choice is remembered in the browser. Desktop navigation remains in the sidebar. Kiosk mode hides both navigation areas.

## Understand the summary cards

Every signed-in role sees all saved dashboards and alert rules. Data sources are shared with signed-in users; account administration and connection settings still require an Admin. A count is a resource count, not a health or freshness guarantee.

**Recent dashboards** is a shortcut to recently opened dashboards, rather than a second dashboard library. Use **Browse all** for the complete list. Alert conditions and event history are available from Alerts and the notification bell.

## Use search, filters, and sorting together

1. Type part of a dashboard's name in the library search.
2. Choose a folder if you want a narrower result.
3. Change the sort order to find the most recently updated or the desired name order.
4. Switch between list and grid presentation without changing the selected resources.
5. Clear filters if the expected dashboard is missing.

A folder is an organizational label. Moving a dashboard into a folder does not change visibility or role capabilities.

## Choose a library action

| Action | Result |
| --- | --- |
| Open | Opens the saved dashboard |
| Duplicate | Creates a separate dashboard configuration that can be edited independently |
| Export JSON | Downloads configuration for reuse; does not export all historical readings |
| Move to Deleted | Hides the dashboard while retaining panels and versions |
| Restore | Returns a deleted dashboard to the active library |
| Delete permanently | Removes an already deleted dashboard and its saved versions |

Available actions depend only on your role. Admins and Editors can remove any dashboard; Viewers cannot change dashboards. Moving or permanently deleting a dashboard does not remove its InfluxDB data or independently created alert rules.

## Pagination examples

“Showing 26–50 of 80 records” means you are viewing the second page at 25 rows per page. Change **Rows per page** to fit your working screen, or use the first, previous, next, and last controls. On mobile, the page controls sit together below the summary. A single page still shows its range; an empty result hides pagination. Search and filters determine the total shown.


Use Language beside Appearance to choose English or Bahasa Indonesia. English is the default, and the browser remembers your last choice across visits. Language changes do not alter saved dashboard names, descriptions, or queries.

## Create and use a folder

As an Admin, open **Dashboards → New folder**, enter a unique descriptive **Folder name**, then choose **Create folder**. Creating a folder does not move existing dashboards automatically. An Admin or Editor can open a dashboard, enter edit mode, choose its folder under **Dashboard settings → General**, and save the dashboard. Use **General** for no folder. The library folder filter only changes what you are browsing; it does not move dashboards.

## Deleted dashboards

![Deleted dashboards collection with demonstration data](../assets/screenshots/dashboards-deleted.png)

*Demonstration data only. Restore and permanent removal are available to Admins and Editors through the action menu.*

The **Active / Deleted** filter selects a server-paged list. Active is the default, including Overview, search and recently opened dashboard suggestions. Search, folders, sorting, pagination and list/grid presentation still apply to the selected list.

1. In Active, open the dashboard action menu and choose **Move to Deleted**. Confirm the move. Dashboard Settings offers the same action.
2. Choose **Deleted** to see removed dashboards. Their names do not open the dashboard editor or run panel queries.
3. Choose **Restore** to return a dashboard to Active with its original panels, appearance, variables and saved version history.
4. Choose **Delete permanently** only when the dashboard is already in Deleted. Confirm the irreversible action. Its configuration, saved versions and source-reference records are removed.

Admins and Editors can move, restore and permanently delete dashboards. Viewers can browse the lists but cannot change their lifecycle. Restoring advances the revision, so an editor opened before deletion must reload rather than overwrite the restored configuration. Deleted dashboards cannot be read through the normal detail/version API, edited, duplicated or exported until restored.

Deleted dashboards continue to reserve referenced folders and data sources so restoration remains valid. Restore and change the configuration, or permanently remove the dashboard, before removing those dependencies. Activity history remains available after permanent deletion. InfluxDB measurements are unaffected.
