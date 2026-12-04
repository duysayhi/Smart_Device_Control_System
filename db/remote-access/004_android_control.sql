BEGIN;
ALTER TABLE remote_access.devices ADD COLUMN android_control boolean NOT NULL DEFAULT false;

ALTER TABLE remote_access.support_sessions
  ADD COLUMN android_agent_allowed boolean NOT NULL DEFAULT false,
  ADD COLUMN android_command jsonb,
  ADD COLUMN android_queued_at timestamptz,
  ADD COLUMN android_claimed_at timestamptz,
  ADD COLUMN android_result jsonb;

CREATE FUNCTION remote_access.clear_android_control() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state <> 'ACCEPTED' THEN
    NEW.android_agent_allowed := false;
    NEW.android_command := NULL;
    NEW.android_queued_at := NULL;
    NEW.android_claimed_at := NULL;
    NEW.android_result := NULL;
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER clear_android_control BEFORE UPDATE OF state ON remote_access.support_sessions
  FOR EACH ROW EXECUTE FUNCTION remote_access.clear_android_control();
COMMIT;
