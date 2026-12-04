BEGIN;
ALTER TABLE remote_access.devices ALTER COLUMN public_key DROP NOT NULL;
ALTER TABLE remote_access.devices ADD COLUMN browser_token_hash bytea UNIQUE
  CHECK (octet_length(browser_token_hash) = 32);
ALTER TABLE remote_access.devices ADD CHECK (public_key IS NOT NULL OR browser_token_hash IS NOT NULL);
ALTER TABLE remote_access.devices ADD UNIQUE (owner_id, id);
ALTER TABLE remote_access.support_sessions ADD CONSTRAINT support_device_owner
  FOREIGN KEY (user_id, device_id) REFERENCES remote_access.devices(owner_id, id);
CREATE UNIQUE INDEX one_open_support_session ON remote_access.support_sessions(device_id)
  WHERE state IN ('REQUESTED', 'ACCEPTED');

CREATE TABLE remote_access.rate_limits (
  scope text NOT NULL,
  bucket bigint NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0),
  PRIMARY KEY (scope, bucket)
);
CREATE INDEX rate_limits_bucket_idx ON remote_access.rate_limits(bucket);
COMMIT;
