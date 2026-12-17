-- Shared rate-limit counters, so limits hold across every backend instance
-- and survive restarts (no Redis needed).
-- `key` is a SHA-256 hash of "<bucket>:<client ip>": raw IP addresses are
-- never stored. Rows older than a day are deleted by the app.
CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 1 CHECK (count >= 0)
);

CREATE INDEX rate_limits_window_start_idx ON rate_limits (window_start);
