import { createEntry, isEntry, type HistoryEntry, type HistoryKind } from '@/lib/history-entry';
import type { PayslipDoc } from '@/lib/payslip';

export type { HistoryEntry, HistoryKind };

/** Browser preview version of history.ts. */
const KEY = 'history';

const write = (entries: HistoryEntry[]) => localStorage.setItem(KEY, JSON.stringify(entries));

export function saveEntry(kind: HistoryKind, doc: PayslipDoc): HistoryEntry {
  const entry = createEntry(kind, doc);
  write([entry, ...listEntries()]);
  return entry;
}

/** Newest first. Unreadable entries are skipped. */
export function listEntries(): HistoryEntry[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter(isEntry).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export function deleteEntry(id: string): void {
  write(listEntries().filter((entry) => entry.id !== id));
}

export function clearEntries(): void {
  localStorage.removeItem(KEY);
}
