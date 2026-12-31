// Branchenprofil (clone), construction edition: its own tables, made like the rental ones
// (ensureRentalTables) outside the main app's numbered migrations. A project is a deal memo.

import type Database from 'better-sqlite3'
import { addMissingColumns } from '../rental/stay'

export function ensureConstructionTables(sqlite: Database.Database): void {
  sqlite.exec(`
CREATE TABLE IF NOT EXISTS build_party (
  id INTEGER PRIMARY KEY NOT NULL,
  project_id INTEGER REFERENCES deal_memo(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES build_party(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  company_id INTEGER REFERENCES company(id) ON DELETE SET NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS build_party_project_idx ON build_party (project_id);
CREATE TABLE IF NOT EXISTS build_task (
  id INTEGER PRIMARY KEY NOT NULL,
  project_id INTEGER NOT NULL REFERENCES deal_memo(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phase TEXT NOT NULL DEFAULT '',
  milestone INTEGER NOT NULL DEFAULT 0,
  planned_start TEXT NOT NULL,
  planned_end TEXT NOT NULL CHECK (planned_end >= planned_start),
  actual_start TEXT,
  actual_end TEXT,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  predecessor_id INTEGER REFERENCES build_task(id) ON DELETE SET NULL,
  party_id INTEGER REFERENCES build_party(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS build_task_project_idx ON build_task (project_id, planned_start);
CREATE TABLE IF NOT EXISTS build_cost (
  id INTEGER PRIMARY KEY NOT NULL,
  project_id INTEGER NOT NULL REFERENCES deal_memo(id) ON DELETE CASCADE,
  cost_group INTEGER NOT NULL,
  name TEXT NOT NULL,
  budget_cents INTEGER NOT NULL DEFAULT 0,
  contract_cents INTEGER,
  change_cents INTEGER NOT NULL DEFAULT 0,
  billed_cents INTEGER NOT NULL DEFAULT 0,
  settled INTEGER NOT NULL DEFAULT 0,
  party_id INTEGER REFERENCES build_party(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS build_cost_project_idx ON build_cost (project_id, cost_group);
CREATE TABLE IF NOT EXISTS build_note (
  id INTEGER PRIMARY KEY NOT NULL,
  project_id INTEGER REFERENCES deal_memo(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  todo INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  done_at TEXT,
  task_id INTEGER REFERENCES build_task(id) ON DELETE SET NULL,
  cost_id INTEGER REFERENCES build_cost(id) ON DELETE SET NULL,
  party_id INTEGER REFERENCES build_party(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS build_note_project_idx ON build_note (project_id, day);
CREATE TABLE IF NOT EXISTS build_task_link (
  id INTEGER PRIMARY KEY NOT NULL,
  task_id INTEGER NOT NULL REFERENCES build_task(id) ON DELETE CASCADE,
  before_id INTEGER NOT NULL REFERENCES build_task(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS build_task_link_task_idx ON build_task_link (task_id);
CREATE INDEX IF NOT EXISTS build_task_link_before_idx ON build_task_link (before_id);
CREATE TABLE IF NOT EXISTS build_invoice (
  id INTEGER PRIMARY KEY NOT NULL,
  cost_id INTEGER NOT NULL REFERENCES build_cost(id) ON DELETE CASCADE,
  receipt_id INTEGER REFERENCES receipt(id) ON DELETE SET NULL,
  day TEXT NOT NULL,
  number TEXT NOT NULL DEFAULT '',
  net_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS build_invoice_cost_idx ON build_invoice (cost_id, day);
CREATE INDEX IF NOT EXISTS build_invoice_receipt_idx ON build_invoice (receipt_id);
`)
  // After 2026.12.12: expected dates, the task's id in an MS Project plan, a cost line's Bauphase
  addMissingColumns(sqlite, 'build_task', {
    expected_start: 'TEXT',
    expected_end: 'TEXT',
    import_key: "TEXT NOT NULL DEFAULT ''"
  })
  addMissingColumns(sqlite, 'build_cost', { phase: "TEXT NOT NULL DEFAULT ''" })
  // A note about a company or a customer (a band, like everywhere), with or without a project
  addMissingColumns(sqlite, 'build_note', {
    company_id: 'INTEGER REFERENCES company(id) ON DELETE SET NULL',
    customer_id: 'INTEGER REFERENCES band(id) ON DELETE SET NULL'
  })
}
