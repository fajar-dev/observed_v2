# Step-by-step examples

These workflows use illustrative names and readings. Replace them with measurements from your installation. They do not create sample data, send email automatically, or prescribe limits for your application.

## Build a trend dashboard

**Goal:** compare recent readings from two devices.

1. Confirm that an Admin has configured and tested a data source.
2. Open **Dashboards → New dashboard → Create new**.
3. Give the dashboard a recognizable name in its settings.
4. Add a Time series panel and select the source.
5. Use the query builder to choose the measurement and value field, then filter to the first device.
6. Run the query with a range containing known readings. Check the result in the inspector.
7. Give the query a readable display name. Add a second query for the other device if needed.
8. Choose the appropriate unit and turn on a legend.
9. Apply the panel and save the dashboard.
10. Reopen it, change the range, and confirm that both series still represent the intended devices.

If both devices are already returned as separate series by one query, a second query may be unnecessary. Compare like units on the same axis. See [panels and queries](panels-and-queries.md).

## Add a summary value beside a trend

**Goal:** show the latest reading together with its history.

1. Add another panel using the same focused data selection.
2. Choose **Metric** and **Latest value**.
3. Select the same unit as the trend panel and suitable decimals.
4. If missing final readings should be skipped, deliberately choose **Latest non-null value** instead.
5. Optionally enable an area sparkline for context.
6. Give the panel a short title and reserve enough space for its value and unit.
7. Apply and save.

The summary is calculated from returned readings in the selected range. It is not proof that the source has supplied a fresh reading at the current moment.

## Add colors for high and low values

**Goal:** make a status easy to recognize without changing the source data.

For high values, choose a green base color, a yellow absolute threshold at `60`, and a red one at `80`. For low values, choose a red base and a green threshold at the minimum acceptable reading. Select a Metric color display that shows the value or background, then preview values around each boundary.

To display words, add value mappings such as `0 → Offline` and `1 → Online`, with optional colors. Add a Null mapping only for returned missing values. Keep text labels as well as color so readers do not need to distinguish colors alone. [Display thresholds and mappings](panels-and-queries.md#color-thresholds) do not send alerts.

## Make two collapsible groups side by side

**Goal:** organize related panels without one long vertical section.

1. Enter dashboard edit mode and add two rows.
2. Give each row a short group name.
3. Edit each row and choose **Half width**.
4. Move the intended panels into each row through their panel action menus.
5. Arrange and resize panels within each group on desktop.
6. Collapse one row and confirm the other remains independent.
7. Save, then check mobile, where the rows stack vertically.

Removing a row keeps its panels. Removing a panel changes the draft until the dashboard is saved. See [dashboard layout](dashboards.md).

## Test an alert with controlled readings

**Goal:** verify a firing and recovery without changing a live rule.

1. Agree on a test source or measurement and an approved test inbox if email is required.
2. Create a dedicated rule with a name clearly identifying it as a test.
3. Select a numeric field and preview the result.
4. Choose a threshold that the controlled test readings can cross. Confirm the query's scale.
5. Set an appropriate interval and pending period; a zero pending period can simplify a controlled test.
6. Leave **In-app only**, or choose a test SMTP account and the approved recipient.
7. Save and enable the rule. Confirm that the test account has access to it.
8. Supply a known condition that meets the threshold. Wait for evaluation and any pending period.
9. Check the rule state, evaluation history, inbox event, and email if enabled.
10. Return the test reading to normal and verify a recovery.
11. Pause or remove the test rule when finished.

**Preview condition** never sends notifications. **Evaluate now** can send real notifications. Do not replace live limits just to produce a screenshot or delivery test. Missing data and query errors are not recovery. See [alerts](alerts.md) and [email delivery](../configuration/email.md).

## Move a dashboard to another installation

1. Export its JSON and review it for sensitive query text, URLs, or uploaded images.
2. Configure the destination data sources separately.
3. Import the file and review default, panel, and variable source mappings.
4. Test dashboard queries using a range containing data in the destination.
5. Adjust unsupported options and inspect units, colors, calculations, and layout.
6. Assign the required dashboard permissions to destination accounts.
7. Configure alert rules and delivery separately if they are needed there.

The dashboard export does not transfer users, permissions, SMTP accounts, or historical readings. See [JSON import and export](json-import.md).

## Give a colleague read-only access

1. As an Admin, create or edit the colleague's account and choose Viewer.
2. Open **Permissions** and grant View access to the required dashboards.
3. Grant access to the specific alerts whose in-app events they should receive.
4. Save and ask the colleague to sign in again.
5. Verify the dashboard list, alert list, and notification inbox with that account.

All signed-in users can query available sources. Resource grants control saved dashboards and alerts rather than partitioning underlying metric data. See [users and permissions](users-and-permissions.md).
