import type { PayslipDoc } from '@/lib/payslip';

// The resolver treats both files as one platform module, but they are tested separately.
/* eslint-disable import/no-duplicates */
import * as native from '../history';
import * as web from '../history.web';
/* eslint-enable import/no-duplicates */

// Runs the real SQL against Node's built-in SQLite.
jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    openDatabaseSync: () => ({
      execSync: (sql: string) => raw.exec(sql),
      runSync: (sql: string, ...params: string[]) => raw.prepare(sql).run(...params),
      getAllSync: (sql: string, ...params: string[]) => raw.prepare(sql).all(...params),
    }),
  };
});

const items = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  },
});

const doc = (title: string): PayslipDoc => ({
  title,
  headline: { label: 'Take-home pay', amount: 25000 },
  sections: [{ title: 'Earnings', lines: [{ label: 'Basic pay', amount: 25000 }] }],
  notes: ["Juan's note"],
});

const insertRaw: Record<string, (id: string, kind: string, createdAt: string, json: string) => void> = {
  native: (id, kind, createdAt, json) =>
    jest
      .requireMock('expo-sqlite')
      .raw.prepare('INSERT INTO history (id, kind, created_at, doc) VALUES (?, ?, ?, ?)')
      .run(id, kind, createdAt, json),
  web: (id, kind, createdAt, json) => {
    let parsed: unknown = json;
    try {
      parsed = JSON.parse(json);
    } catch {}
    const stored = JSON.parse(items.get('history') ?? '[]');
    items.set('history', JSON.stringify([...stored, { id, kind, createdAt, doc: parsed }]));
  },
};

describe.each([
  ['native', native],
  ['web', web],
])('history (%s)', (name, history) => {
  beforeEach(() => history.clearEntries());

  it('starts empty', () => {
    expect(history.listEntries()).toEqual([]);
  });

  it('returns saved entries unchanged, newest first, with unique ids', () => {
    const saved = Array.from({ length: 50 }, (_, i) => history.saveEntry('employee', doc(`Entry ${i}`)));
    expect(history.listEntries()).toEqual([...saved].reverse());
    expect(new Set(saved.map((e) => e.id)).size).toBe(50);
  });

  it('orders by date, not by insertion', () => {
    history.saveEntry('payroll', doc('Now'));
    insertRaw[name]('old', 'employee', '2020-01-01T00:00:00.000Z', JSON.stringify(doc('Old')));
    insertRaw[name]('future', 'employee', '2999-01-01T00:00:00.000Z', JSON.stringify(doc('Future')));
    expect(history.listEntries().map((e) => e.doc.title)).toEqual(['Future', 'Now', 'Old']);
  });

  it('deletes only the chosen entry', () => {
    const a = history.saveEntry('employee', doc('A'));
    const b = history.saveEntry('freelance', doc('B'));
    history.deleteEntry(a.id);
    history.deleteEntry('missing');
    expect(history.listEntries()).toEqual([b]);
  });

  it('clears everything', () => {
    history.saveEntry('thirteenth', doc('A'));
    history.clearEntries();
    expect(history.listEntries()).toEqual([]);
  });

  it('skips corrupt rows and keeps the good ones', () => {
    const good = history.saveEntry('employee', doc('Good'));
    const date = '2026-01-01T00:00:00.000Z';
    const ok = JSON.stringify(doc('x'));
    insertRaw[name]('bad-json', 'employee', date, '{oops');
    insertRaw[name]('null-doc', 'employee', date, 'null');
    insertRaw[name]('bad-kind', 'mystery', date, ok);
    insertRaw[name]('bad-date', 'employee', 'yesterday', ok);
    insertRaw[name]('bad-lines', 'employee', date, JSON.stringify({ ...doc('x'), sections: [{ title: 'S' }] }));
    insertRaw[name]('bad-amount', 'employee', date, JSON.stringify({ ...doc('x'), headline: { label: 'Net', amount: null } }));
    expect(history.listEntries()).toEqual([good]);
  });
});

it('web storage survives a value that is not JSON', () => {
  items.set('history', 'garbage');
  expect(web.listEntries()).toEqual([]);
  web.saveEntry('employee', doc('A'));
  expect(web.listEntries()).toHaveLength(1);
});
