import type { PayslipDoc } from '@/lib/payslip';

export type HistoryKind = 'employee' | 'freelance' | 'thirteenth' | 'payroll';

export interface HistoryEntry {
  id: string;
  kind: HistoryKind;
  /** ISO date. */
  createdAt: string;
  doc: PayslipDoc;
}

const KINDS: readonly unknown[] = ['employee', 'freelance', 'thirteenth', 'payroll'] satisfies HistoryKind[];

let counter = 0;

export function createEntry(kind: HistoryKind, doc: PayslipDoc): HistoryEntry {
  const now = new Date();
  counter += 1;
  const random = Math.random().toString(36).slice(2, 10);
  return {
    id: `${now.getTime().toString(36)}-${counter.toString(36)}-${random}`,
    kind,
    createdAt: now.toISOString(),
    doc,
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isAmount = (v: unknown) => isObject(v) && typeof v.label === 'string' && Number.isFinite(v.amount);

function isDoc(v: unknown): v is PayslipDoc {
  return (
    isObject(v) &&
    typeof v.title === 'string' &&
    (v.subtitle === undefined || typeof v.subtitle === 'string') &&
    isAmount(v.headline) &&
    Array.isArray(v.sections) &&
    v.sections.every(
      (s: unknown) =>
        isObject(s) &&
        typeof s.title === 'string' &&
        Array.isArray(s.lines) &&
        s.lines.every(isAmount) &&
        (s.total === undefined || isAmount(s.total))
    ) &&
    Array.isArray(v.notes) &&
    v.notes.every((n: unknown) => typeof n === 'string')
  );
}

/** Stored data is not trusted: anything the screen could not draw is rejected here. */
export function isEntry(v: unknown): v is HistoryEntry {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    KINDS.includes(v.kind) &&
    typeof v.createdAt === 'string' &&
    !Number.isNaN(Date.parse(v.createdAt)) &&
    isDoc(v.doc)
  );
}
