import { applicationSchema } from '../schema'

/** Adopt the current model without changing monitoring or authentication records. */
export const currentSchemaMigration = {
  version: 2026120301,
  name: 'Current schema and retired access metadata cleanup',
  sql: `${applicationSchema}
DROP TABLE IF EXISTS observe.notification_reads;
DROP TABLE IF EXISTS observe.user_dashboard_permissions;
DROP TABLE IF EXISTS observe.user_alert_permissions;
DROP TABLE IF EXISTS observe.user_access;
ALTER TABLE observe.dashboards DROP COLUMN IF EXISTS created_by;
ALTER TABLE observe.alert_rules DROP COLUMN IF EXISTS created_by;
UPDATE observe.dashboards SET definition=definition-'createdBy' WHERE definition?'createdBy';
UPDATE observe.alert_rules SET configuration=configuration-'createdBy' WHERE configuration?'createdBy';
UPDATE observe.dashboard_versions SET snapshot=snapshot-'createdBy' WHERE snapshot?'createdBy';
`
} as const
