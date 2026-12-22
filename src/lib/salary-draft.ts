import { DAY_TYPE_LABELS, emptyEmployeeInput, type EmployeeInput } from '@/engine';
import { kv } from '@/lib/kv';

const KEY = 'draft.employee';

const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const oneOf = <V>(v: unknown, allowed: V[], fallback: V): V => (allowed.includes(v as V) ? (v as V) : fallback);
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'object' && x !== null) : [];
const amount = (v: unknown) => (isAmount(v) ? v : 0);

/** Last inputs of the salary screen. Anything missing or damaged falls back to the default. */
export function loadSalaryDraft(): EmployeeInput {
  const empty = emptyEmployeeInput();
  try {
    const d = JSON.parse(kv.get(KEY) ?? 'null');
    if (typeof d !== 'object' || d === null) return empty;
    return {
      payBasis: oneOf(d.payBasis, ['monthly', 'daily'], empty.payBasis),
      rate: amount(d.rate),
      workDaysFactor: oneOf(d.workDaysFactor, [261, 313, 365], empty.workDaysFactor),
      period: oneOf(d.period, ['monthly', 'semiMonthly', 'weekly', 'daily'], empty.period),
      daysWorked: isAmount(d.daysWorked) ? d.daysWorked : undefined,
      absences: amount(d.absences),
      lateMinutes: amount(d.lateMinutes),
      isMinimumWageEarner: d.isMinimumWageEarner === true,
      premiums: list(d.premiums).map((p) => ({
        dayType: oneOf(p.dayType, Object.keys(DAY_TYPE_LABELS) as (keyof typeof DAY_TYPE_LABELS)[], 'ordinary'),
        hours: amount(p.hours),
        overtimeHours: amount(p.overtimeHours),
        nightDiffHours: amount(p.nightDiffHours),
      })),
      unworkedRegularHolidays: amount(d.unworkedRegularHolidays),
      taxableAllowances: amount(d.taxableAllowances),
      nonTaxableAllowances: amount(d.nonTaxableAllowances),
      bonus: amount(d.bonus),
      benefitsReceivedYtd: amount(d.benefitsReceivedYtd),
      loans: list(d.loans).map((l) => ({
        label: typeof l.label === 'string' ? l.label : '',
        amount: amount(l.amount),
      })),
    };
  } catch {
    return empty;
  }
}

export function saveSalaryDraft(input: EmployeeInput): void {
  try {
    kv.set(KEY, JSON.stringify(input));
  } catch {
    // Losing a draft must never break the calculator.
  }
}
