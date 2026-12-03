export const accessSchema = `
CREATE TABLE IF NOT EXISTS observe.user_access (
  user_id uuid PRIMARY KEY REFERENCES observe.users(id) ON DELETE CASCADE,
  dashboard_scope text NOT NULL DEFAULT 'none' CHECK(dashboard_scope IN ('none','selected','all')),
  dashboard_access text NOT NULL DEFAULT 'view' CHECK(dashboard_access IN ('view','edit')),
  alert_scope text NOT NULL DEFAULT 'none' CHECK(alert_scope IN ('none','selected','all')),
  alert_access text NOT NULL DEFAULT 'view' CHECK(alert_access IN ('view','edit'))
);
CREATE TABLE IF NOT EXISTS observe.user_dashboard_permissions (
  user_id uuid NOT NULL REFERENCES observe.users(id) ON DELETE CASCADE,
  dashboard_id uuid NOT NULL REFERENCES observe.dashboards(id) ON DELETE CASCADE,
  access text NOT NULL CHECK(access IN ('view','edit')),
  PRIMARY KEY(user_id,dashboard_id)
);
CREATE TABLE IF NOT EXISTS observe.user_alert_permissions (
  user_id uuid NOT NULL REFERENCES observe.users(id) ON DELETE CASCADE,
  alert_rule_id uuid NOT NULL REFERENCES observe.alert_rules(id) ON DELETE CASCADE,
  access text NOT NULL CHECK(access IN ('view','edit')),
  PRIMARY KEY(user_id,alert_rule_id)
);
CREATE INDEX IF NOT EXISTS user_dashboard_permissions_resource ON observe.user_dashboard_permissions(dashboard_id);
CREATE INDEX IF NOT EXISTS user_alert_permissions_resource ON observe.user_alert_permissions(alert_rule_id);
`
