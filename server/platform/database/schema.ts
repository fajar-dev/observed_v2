import { identitySchema } from './schema/identity'
import { resourcesSchema } from './schema/resources'
import { accessSchema } from './schema/access'
import { notificationsSchema } from './schema/notifications'

/** Complete current schema for fresh installations; no historical repair paths. */
export const applicationSchema = `
CREATE SCHEMA IF NOT EXISTS observe;
CREATE TABLE IF NOT EXISTS observe.schema_migrations (
  version integer PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
${identitySchema}
${resourcesSchema}
${accessSchema}
${notificationsSchema}
INSERT INTO observe.schema_migrations(version) VALUES(1) ON CONFLICT DO NOTHING;
`
