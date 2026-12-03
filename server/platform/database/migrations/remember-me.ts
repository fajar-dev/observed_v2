export const rememberMeMigration = `
ALTER TABLE observe.auth_sessions ADD COLUMN IF NOT EXISTS remember_me boolean NOT NULL DEFAULT true;
ALTER TABLE observe.auth_mfa_challenges ADD COLUMN IF NOT EXISTS remember_me boolean NOT NULL DEFAULT false;
INSERT INTO observe.schema_migrations(version) VALUES(14) ON CONFLICT DO NOTHING;
`
