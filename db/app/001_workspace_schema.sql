CREATE SCHEMA IF NOT EXISTS app_workspace;

CREATE TABLE IF NOT EXISTS app_workspace.users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  avatar_color text NOT NULL DEFAULT '#00e5ff',
  auth_provider text NOT NULL DEFAULT 'email' CHECK (auth_provider IN ('email', 'passkey', 'local')),
  password_hash text,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_workspace.sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_workspace.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
ALTER TABLE app_workspace.users ADD COLUMN IF NOT EXISTS disabled_at timestamptz;
CREATE TABLE IF NOT EXISTS app_workspace.desktop_admin (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  user_id uuid NOT NULL REFERENCES app_workspace.users(id)
);
CREATE INDEX IF NOT EXISTS app_sessions_user_idx ON app_workspace.sessions(user_id);

CREATE TABLE IF NOT EXISTS app_workspace.passkeys (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_workspace.users(id) ON DELETE CASCADE,
  credential_id text NOT NULL UNIQUE,
  public_key text NOT NULL,
  counter integer NOT NULL DEFAULT 0,
  device_name text NOT NULL DEFAULT 'Windows Hello / Passkey',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_passkeys_user_idx ON app_workspace.passkeys(user_id);

CREATE TABLE IF NOT EXISTS app_workspace.chat_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_workspace.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_chat_sessions_user_idx ON app_workspace.chat_sessions(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS app_workspace.chat_turns (
  id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES app_workspace.chat_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_workspace.users(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  status text NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'SUCCESS', 'FAILED', 'CLARIFICATION', 'ERROR')),
  plan_json jsonb,
  result_json jsonb,
  clarification text,
  error_text text,
  total_ms integer NOT NULL DEFAULT 0,
  device_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_chat_turns_session_idx ON app_workspace.chat_turns(session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS app_chat_turns_user_idx ON app_workspace.chat_turns(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app_workspace.user_settings (
  user_id uuid PRIMARY KEY REFERENCES app_workspace.users(id) ON DELETE CASCADE,
  auto_run boolean NOT NULL DEFAULT true,
  adaptive_recovery boolean NOT NULL DEFAULT true,
  default_stage_view text NOT NULL DEFAULT 'screen' CHECK (default_stage_view IN ('screen', '3d')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_workspace.saved_devices (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_workspace.users(id) ON DELETE CASCADE,
  serial text NOT NULL,
  name text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('ANDROID', 'IOS')),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, serial)
);
CREATE INDEX IF NOT EXISTS app_saved_devices_user_idx ON app_workspace.saved_devices(user_id, last_seen_at DESC);

CREATE TABLE IF NOT EXISTS app_workspace.app_memory (
  id uuid PRIMARY KEY,
  package_name text NOT NULL UNIQUE,
  app_label text NOT NULL DEFAULT '',
  tips text NOT NULL,
  success_count integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_memory_updated_idx ON app_workspace.app_memory(updated_at DESC);
