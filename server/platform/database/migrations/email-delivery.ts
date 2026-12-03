/** Development transition: discard removed channel settings without changing rules, access, or inbox events. */
export const emailDeliveryMigration = `
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM observe.schema_migrations WHERE version=11) THEN
    UPDATE observe.alert_rules SET
      configuration=(configuration-'telegramDestinationIds') || jsonb_build_object('emailRecipients','[]'::jsonb),
      runtime=runtime-'notifiedDestinations';
    DROP TABLE IF EXISTS observe.alert_rule_destinations;
    DROP TABLE IF EXISTS observe.telegram_destinations;
    INSERT INTO observe.schema_migrations(version) VALUES(11);
  END IF;
END $$;
`
