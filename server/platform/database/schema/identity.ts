export const identitySchema = `
CREATE TABLE IF NOT EXISTS observe.users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
  enabled boolean NOT NULL DEFAULT true,
  password_hash text,
  realtime_alert_toasts boolean NOT NULL DEFAULT true,
  mfa_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_sign_in_at timestamptz
);
CREATE TABLE IF NOT EXISTS observe.auth_setup (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  completed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS observe.auth_identities (
  provider text NOT NULL CHECK (provider IN ('google', 'microsoft')),
  subject text NOT NULL,
  user_id uuid NOT NULL REFERENCES observe.users(id) ON DELETE CASCADE,
  PRIMARY KEY (provider, subject),
  UNIQUE (provider, user_id)
);
CREATE TABLE IF NOT EXISTS observe.auth_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES observe.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  user_agent text NOT NULL,
  remember_me boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS auth_sessions_user ON observe.auth_sessions(user_id);
CREATE TABLE IF NOT EXISTS observe.auth_refresh_tokens (
  token_hash text PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES observe.auth_sessions(id) ON DELETE CASCADE,
  consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS auth_refresh_session ON observe.auth_refresh_tokens(session_id);
CREATE TABLE IF NOT EXISTS observe.auth_throttles (
  key text PRIMARY KEY,
  attempts integer NOT NULL,
  resets_at timestamptz NOT NULL
);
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
  expires_at timestamptz NOT NULL,
  remember_me boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS auth_mfa_challenges_expiry ON observe.auth_mfa_challenges(expires_at);
CREATE INDEX IF NOT EXISTS auth_mfa_challenges_user ON observe.auth_mfa_challenges(user_id);
`
