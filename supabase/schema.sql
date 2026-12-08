-- TxGuard Studio Live Ledger demo schema (D14).
-- Run in the Supabase SQL Editor before starting the guarded API server.

CREATE TABLE IF NOT EXISTS demo_accounts (
  name TEXT PRIMARY KEY,
  balance INTEGER NOT NULL CHECK (balance >= 0)
);

INSERT INTO demo_accounts (name, balance)
VALUES
  ('Alice', 1000),
  ('Bob', 500),
  ('Carol', 250)
ON CONFLICT (name) DO UPDATE
SET balance = EXCLUDED.balance;

SELECT name, balance
FROM demo_accounts
ORDER BY name;
