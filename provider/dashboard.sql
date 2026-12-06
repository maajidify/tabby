CREATE TABLE IF NOT EXISTS agent_runs (
  id INTEGER PRIMARY KEY,
  finished_ms INTEGER NOT NULL,
  outcome TEXT NOT NULL,
  reason TEXT NOT NULL,
  bill_check TEXT CHECK (bill_check IN ('passed', 'refused')),
  model TEXT,
  elapsed_ms INTEGER,
  steps TEXT,
  receipt_hash TEXT UNIQUE,
  provider TEXT,
  amount_units TEXT,
  limit_units TEXT
);

-- The paid CLI ledger entry and the timestamp of Sepolia block 12280551.
-- Earlier purchases did not record step timings.
INSERT INTO agent_runs
  (finished_ms, outcome, reason, bill_check, model, receipt_hash, provider, amount_units, limit_units)
VALUES
  (1796536932000, 'paid', 'The bill matched the seller and stayed within budget.', 'passed',
   'deepseek-v4p1-flash-1017-ultrafast',
   '0x5861ff9ad5bd81c1b21c784121f4fdf2ece0430cfcf2627e5f7ac325e26e9f80',
   'tabby.eth', '25000000', '25000000')
ON CONFLICT (receipt_hash) DO NOTHING;
