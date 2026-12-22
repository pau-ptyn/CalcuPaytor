import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { createEntry, isEntry, type HistoryEntry, type HistoryKind } from '@/lib/history-entry';
import type { PayslipDoc } from '@/lib/payslip';

export type { HistoryEntry, HistoryKind };

interface HistoryRow {
  id: string;
  kind: string;
  created_at: string;
  doc: string;
}

let database: SQLiteDatabase | undefined;

function db(): SQLiteDatabase {
  if (!database) {
    const opened = openDatabaseSync('history.db');
    // seq keeps the order right for entries saved within the same millisecond.
    opened.execSync(
      `CREATE TABLE IF NOT EXISTS history (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        kind TEXT NOT NULL,
        created_at TEXT NOT NULL,
        doc TEXT NOT NULL
      )`
    );
    database = opened;
  }
  return database;
}

function readRow(row: HistoryRow): HistoryEntry | null {
  try {
    const entry = { id: row.id, kind: row.kind, createdAt: row.created_at, doc: JSON.parse(row.doc) };
    return isEntry(entry) ? entry : null;
  } catch {
    return null;
  }
}

export function saveEntry(kind: HistoryKind, doc: PayslipDoc): HistoryEntry {
  const entry = createEntry(kind, doc);
  db().runSync(
    'INSERT INTO history (id, kind, created_at, doc) VALUES (?, ?, ?, ?)',
    entry.id,
    entry.kind,
    entry.createdAt,
    JSON.stringify(entry.doc)
  );
  return entry;
}

/** Newest first. Unreadable rows are skipped. */
export function listEntries(): HistoryEntry[] {
  return db()
    .getAllSync<HistoryRow>('SELECT id, kind, created_at, doc FROM history ORDER BY created_at DESC, seq DESC')
    .map(readRow)
    .filter((entry) => entry !== null);
}

export function deleteEntry(id: string): void {
  db().runSync('DELETE FROM history WHERE id = ?', id);
}

export function clearEntries(): void {
  db().runSync('DELETE FROM history');
}
