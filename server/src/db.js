import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, '../data');
const DB_PATH = path.join(DATA_DIR, 'tktguard.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY,
    pnr TEXT NOT NULL,
    ticket_type TEXT NOT NULL,
    print_mode TEXT NOT NULL,
    quota TEXT,
    train_number TEXT,
    train_name TEXT,
    from_code TEXT NOT NULL,
    to_code TEXT NOT NULL,
    journey_date TEXT NOT NULL,
    travel_class TEXT NOT NULL,
    booking_status TEXT,
    uts_train_type TEXT,
    uts_journey_type TEXT,
    via_station TEXT,
    season_duration TEXT,
    distance_km INTEGER,
    total_fare REAL NOT NULL,
    transaction_id TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    passengers_json TEXT NOT NULL,
    allotment_json TEXT NOT NULL,
    pax_checkins_json TEXT NOT NULL DEFAULT '{}',
    chart_state TEXT NOT NULL DEFAULT 'CHARTED',
    qr_payload TEXT NOT NULL,
    qr_signature TEXT NOT NULL,
    guilloche_seed TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'ISSUED',
    issued_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    cancelled_at TEXT,
    checked_in_at TEXT,
    checked_in_by TEXT,
    checked_in_coach TEXT
  );

  CREATE TABLE IF NOT EXISTS scan_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id TEXT NOT NULL,
    tte_id TEXT NOT NULL,
    coach TEXT NOT NULL,
    mode TEXT NOT NULL,
    verdict TEXT NOT NULL,
    notes TEXT,
    scanned_at TEXT NOT NULL,
    synced_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_scan_events_ticket ON scan_events(ticket_id);

  CREATE TABLE IF NOT EXISTS train_delays (
    train_number TEXT PRIMARY KEY,
    delay_minutes INTEGER NOT NULL DEFAULT 0,
    reason TEXT,
    updated_at TEXT NOT NULL
  );
`);

// Safe migrations for existing SQLite files
const cols = db.prepare(`PRAGMA table_info(tickets)`).all();
if (!cols.some((c) => c.name === 'pax_checkins_json')) {
  db.exec(`ALTER TABLE tickets ADD COLUMN pax_checkins_json TEXT NOT NULL DEFAULT '{}'`);
}
if (!cols.some((c) => c.name === 'chart_state')) {
  db.exec(`ALTER TABLE tickets ADD COLUMN chart_state TEXT NOT NULL DEFAULT 'CHARTED'`);
}

export default db;
