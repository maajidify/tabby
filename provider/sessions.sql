CREATE TABLE IF NOT EXISTS chat_turns (
  id INTEGER PRIMARY KEY,
  session TEXT NOT NULL,
  message TEXT NOT NULL,
  task TEXT,
  limit_usdc TEXT,
  outcome TEXT NOT NULL,
  facts TEXT NOT NULL,
  reply TEXT NOT NULL,
  ticket TEXT,
  created_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_session_turns ON chat_turns(session,id);
