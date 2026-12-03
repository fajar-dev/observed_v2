/** Retire dashboard labels from persisted definitions and revision snapshots. */
export const dashboardMetadataMigration = `
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM observe.schema_migrations WHERE version=15) THEN
    ALTER TABLE observe.dashboards DROP COLUMN IF EXISTS tags;
    UPDATE observe.dashboards SET definition=definition-'tags' WHERE definition ? 'tags';
    UPDATE observe.dashboard_versions SET snapshot=snapshot-'tags' WHERE snapshot ? 'tags';
    INSERT INTO observe.schema_migrations(version) VALUES(15);
  END IF;
END $$;
`
