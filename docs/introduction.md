# Introduction

Observed is a **Structural Health Monitoring System (SHMS)** for visualizing sensor data and reviewing how structures respond over time. Use dashboards to inspect measurements such as displacement, strain, vibration, tilt, and temperature from your configured data sources. Monitoring rules provide in-app notifications and optional Email/Telegram alerts when a configured sensor condition is met or readings are missing.

## What you can do

- **Visualize sensor readings** with time-series charts, tables, gauges, and summary values.
- **Organize monitoring views** by structure, sensor group, or location using folders, dashboard filters, and collapsible sections.
- **Review structural response trends** using time ranges, refresh controls, and sensor filters.
- **Monitor configured conditions** with threshold and missing-data rules, evaluation history, and notifications.
- **Keep the monitoring team informed** through shared in-app notifications and optional Email/Telegram delivery.
- **Manage team access** with Admin, Editor, and Viewer roles.
- **Reuse monitoring layouts** through dashboard JSON import and export.

## Sensor data and interpretation

Observed reads sensor measurements already stored in InfluxDB. Data acquisition, sensor calibration, and ingestion are managed outside this application. A connection does not collect readings or create example measurements. Display units, query aggregation, and monitoring limits must match your sensor data and monitoring plan.

A dashboard shows the query results for its selected period. An alert records whether its configured condition is met; it does not independently determine a structure's safety or diagnose damage. Review the readings, their timestamps, and the monitoring context when interpreting a change.

## Getting started

Sign in, open a sensor dashboard, and select the time range and filters you need. Admins and Editors can build dashboards and manage alert rules. Administrators configure data connections and team accounts. All signed-in roles see the same dashboards, alerts, and notification history.

Continue with [getting started](guides/getting-started.md). Administrators and developers can find setup and technical details in the [documentation index](README.md).
