BEGIN;
ALTER TABLE remote_access.support_sessions
  ADD COLUMN screen_offer text CHECK (octet_length(screen_offer) <= 16384),
  ADD COLUMN screen_answer text CHECK (octet_length(screen_answer) <= 16384);

CREATE FUNCTION remote_access.clear_screen_signals() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state <> 'ACCEPTED' THEN
    NEW.screen_offer := NULL;
    NEW.screen_answer := NULL;
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER clear_screen_signals BEFORE UPDATE OF state ON remote_access.support_sessions
  FOR EACH ROW EXECUTE FUNCTION remote_access.clear_screen_signals();
COMMIT;
