BEGIN;

ALTER TABLE remote_access.users ADD COLUMN plan text NOT NULL DEFAULT 'free'
  CHECK (plan IN ('free', 'pro', 'team'));

CREATE TABLE remote_access.agent_daily_usage (
  user_id uuid NOT NULL REFERENCES remote_access.users(id) ON DELETE CASCADE,
  usage_date date NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0),
  PRIMARY KEY (user_id, usage_date)
);

COMMIT;
