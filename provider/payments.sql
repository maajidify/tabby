CREATE TABLE IF NOT EXISTS payments (
  invoice TEXT PRIMARY KEY,
  job TEXT NOT NULL UNIQUE,
  ticket TEXT NOT NULL UNIQUE,
  terms TEXT NOT NULL,
  decision TEXT NOT NULL,
  expires INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'review',
  digest TEXT UNIQUE,
  anchor TEXT,
  deadline INTEGER,
  signature TEXT,
  reserved_hash TEXT UNIQUE,
  hash TEXT UNIQUE,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS relay_queue ON payments(state, expires);
