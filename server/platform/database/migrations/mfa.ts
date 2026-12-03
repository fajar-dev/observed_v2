export const mfaMigration = `
ALTER TABLE observe.users ADD COLUMN IF NOT EXISTS mfa_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS observe.auth_mfa (
  user_id uuid PRIMARY KEY REFERENCES observe.users(id) ON DELETE CASCADE,
  version uuid NOT NULL,
  secret_ciphertext text,
  pending_ciphertext text,
  pending_expires_at timestamptz,
  pending_password_hash text,
  last_totp_step bigint,
  recovery_hashes text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS observe.auth_mfa_challenges (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES observe.users(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  mfa_version uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_mfa_challenges_expiry ON observe.auth_mfa_challenges(expires_at);
CREATE INDEX IF NOT EXISTS auth_mfa_challenges_user ON observe.auth_mfa_challenges(user_id);
INSERT INTO observe.schema_migrations(version) VALUES(13) ON CONFLICT DO NOTHING;
`
