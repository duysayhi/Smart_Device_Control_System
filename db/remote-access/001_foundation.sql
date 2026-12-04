-- Separate schema: does not modify the existing Teach or History schema.
-- Apply explicitly to a dedicated test database before implementing services.
BEGIN;
CREATE SCHEMA IF NOT EXISTS remote_access;

CREATE TABLE remote_access.users (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  email_normalized text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz,
  CHECK (length(email) BETWEEN 3 AND 320),
  CHECK (length(email_normalized) BETWEEN 3 AND 320)
);

CREATE TABLE remote_access.login_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES remote_access.users(id) ON DELETE CASCADE,
  token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX login_sessions_user_idx ON remote_access.login_sessions(user_id);

CREATE TABLE remote_access.devices (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES remote_access.users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('ANDROID', 'IOS')),
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 120),
  public_key bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  UNIQUE (owner_id, public_key)
);
CREATE INDEX devices_owner_idx ON remote_access.devices(owner_id);

CREATE TABLE remote_access.pairing_requests (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES remote_access.users(id) ON DELETE CASCADE,
  code_hash bytea NOT NULL UNIQUE CHECK (octet_length(code_hash) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at)
);

CREATE TABLE remote_access.support_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES remote_access.users(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES remote_access.devices(id) ON DELETE CASCADE,
  state text NOT NULL CHECK (state IN ('REQUESTED', 'ACCEPTED', 'REJECTED', 'ENDED', 'EXPIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  ended_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (state <> 'ACCEPTED' OR accepted_at IS NOT NULL),
  CHECK (state <> 'ENDED' OR ended_at IS NOT NULL)
);
CREATE INDEX support_sessions_device_idx ON remote_access.support_sessions(device_id, created_at DESC);
COMMIT;
