import { identitySchema } from './schema/identity'
import { resourcesSchema } from './schema/resources'
import { notificationsSchema } from './schema/notifications'

/** Current schema and the targeted retirement of per-resource access and notification read tracking. */
export const applicationSchema = `
CREATE SCHEMA IF NOT EXISTS observe;
CREATE TABLE IF NOT EXISTS observe.schema_migrations (
  version integer PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
${identitySchema}
${resourcesSchema}
${notificationsSchema}
DO $upgrade$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM observe.schema_migrations WHERE version=3) THEN
    DROP TABLE IF EXISTS observe.notification_reads;
    DROP TABLE IF EXISTS observe.user_dashboard_permissions;
    DROP TABLE IF EXISTS observe.user_alert_permissions;
    DROP TABLE IF EXISTS observe.user_access;
    ALTER TABLE observe.dashboards DROP COLUMN IF EXISTS created_by;
    ALTER TABLE observe.alert_rules DROP COLUMN IF EXISTS created_by;
    UPDATE observe.dashboards SET definition=definition-'createdBy' WHERE definition?'createdBy';
    UPDATE observe.alert_rules SET configuration=configuration-'createdBy' WHERE configuration?'createdBy';
    UPDATE observe.dashboard_versions SET snapshot=snapshot-'createdBy' WHERE snapshot?'createdBy';
    INSERT INTO observe.schema_migrations(version) VALUES(3);
  END IF;
END;
$upgrade$;
`
