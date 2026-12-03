/** Repair the intermediate development table that still used the retired channel's columns. */
export const smtpAccountSchemaMigration = `
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM observe.schema_migrations WHERE version=12) THEN
    ALTER TABLE observe.smtp_accounts
      ADD COLUMN IF NOT EXISTS host text,
      ADD COLUMN IF NOT EXISTS port integer,
      ADD COLUMN IF NOT EXISTS security text,
      ADD COLUMN IF NOT EXISTS username text DEFAULT '',
      ADD COLUMN IF NOT EXISTS password_ciphertext text,
      ADD COLUMN IF NOT EXISTS from_address text,
      ADD COLUMN IF NOT EXISTS from_name text DEFAULT 'Observed';

    -- Incomplete channel records cannot be converted into working SMTP credentials.
    UPDATE observe.alert_rules SET smtp_account_id=NULL,
      configuration=(configuration-'smtpAccountId') || jsonb_build_object('emailRecipients','[]'::jsonb),
      runtime=runtime-'notifiedRecipients'
    WHERE smtp_account_id IN (
      SELECT id FROM observe.smtp_accounts WHERE host IS NULL OR btrim(host)=''
        OR port IS NULL OR port NOT BETWEEN 1 AND 65535
        OR security IS NULL OR security NOT IN ('starttls','tls','none')
        OR from_address IS NULL OR btrim(from_address)=''
    );
    DELETE FROM observe.smtp_accounts WHERE host IS NULL OR btrim(host)=''
      OR port IS NULL OR port NOT BETWEEN 1 AND 65535
      OR security IS NULL OR security NOT IN ('starttls','tls','none')
      OR from_address IS NULL OR btrim(from_address)='';

    UPDATE observe.smtp_accounts SET username='' WHERE username IS NULL;
    UPDATE observe.smtp_accounts SET from_name='Observed' WHERE from_name IS NULL;
    ALTER TABLE observe.smtp_accounts
      DROP COLUMN IF EXISTS chat_id,
      DROP COLUMN IF EXISTS bot_token_ciphertext,
      ALTER COLUMN host SET NOT NULL,
      ALTER COLUMN port SET NOT NULL,
      ALTER COLUMN security SET NOT NULL,
      ALTER COLUMN username SET NOT NULL,
      ALTER COLUMN username SET DEFAULT '',
      ALTER COLUMN from_address SET NOT NULL,
      ALTER COLUMN from_name SET NOT NULL,
      ALTER COLUMN from_name SET DEFAULT 'Observed';

    IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='observe.smtp_accounts'::regclass AND conname='smtp_accounts_port_check') THEN
      ALTER TABLE observe.smtp_accounts ADD CONSTRAINT smtp_accounts_port_check CHECK(port BETWEEN 1 AND 65535);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='observe.smtp_accounts'::regclass AND conname='smtp_accounts_security_check') THEN
      ALTER TABLE observe.smtp_accounts ADD CONSTRAINT smtp_accounts_security_check CHECK(security IN ('starttls','tls','none'));
    END IF;
    INSERT INTO observe.schema_migrations(version) VALUES(12);
  END IF;
END $$;
`
