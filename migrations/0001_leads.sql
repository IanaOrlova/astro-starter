-- Every lead is saved here before the email goes out (worker/lead.ts), so a failed email never loses it.
-- Export: npm run leads (scripts/leads-export.mjs). Applied by npm run connect and by deploy.yml before every deploy
-- (npx wrangler d1 migrations apply LEADS --remote [--env staging]). Never edit an applied file: add 0002_….sql
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- UTC, ISO 8601
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  form TEXT,
  name TEXT,
  phone TEXT,
  email TEXT,
  format TEXT,
  message TEXT,
  page TEXT,
  -- 1 = marked "[можливо спам]" (one spam sign), with the reason
  suspicious INTEGER NOT NULL DEFAULT 0,
  spam_reason TEXT,
  -- pending → sent / failed (the email via Resend)
  email_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX IF NOT EXISTS leads_created_at ON leads (created_at);
