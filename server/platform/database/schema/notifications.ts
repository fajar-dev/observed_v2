export const notificationsSchema = `
CREATE TABLE IF NOT EXISTS observe.alert_notifications (
  id uuid PRIMARY KEY,
  sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  alert_rule_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL,
  payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object')
);
`
