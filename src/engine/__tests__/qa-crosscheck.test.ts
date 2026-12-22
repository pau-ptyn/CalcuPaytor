/**
 * QA cross-check: recomputes pay from the published tables, without using the engine's formulas,
 * and compares thousands of repeatable pseudo-random cases.
 */
import { computeEmployeePay, computeFreelancer, computePayroll, emptyEmployeeInput, type PayPeriod } from '../index';

// BIR withholding tables, 2023 onward (RR 11-2018 Annex E): [from, fixed tax, rate on the excess].
const BIR: Record<'monthly' | 'semiMonthly' | 'weekly', [number, number, number][]> = {
  monthly: [[20833, 0, 0.15], [33333, 1875, 0.2], [66667, 8541.8, 0.25], [166667, 33541.8, 0.3], [666667, 183541.8, 0.35]],
  semiMonthly: [[10417, 0, 0.15], [16667, 937.5, 0.2], [33333, 4270.7, 0.25], [83333, 16770.7, 0.3], [333333, 91770.7, 0.35]],
  weekly: [[4808, 0, 0.15], [7692, 432.6, 0.2], [15385, 1971.2, 0.25], [38462, 7740.45, 0.3], [153846, 42355.65, 0.35]],
};
function birTax(taxable: number, table: [number, number, number][]) {
  const row = table.filter(([from]) => taxable >= from).pop();
  return row ? row[1] + (taxable - row[0]) * row[2] : 0;
}
/** Walks the SSS brackets one at a time, the way a person reads the printed table. */
function sssCredit(salary: number) {
  let credit = 5000;
  for (let from = 5250; from <= salary && credit < 35000; from += 500) credit += 500;
  return credit;
}
function random(seed: number) {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}
const cents = (n: number) => Math.round(n * 100);

describe('QA: employee pay against the published tables', () => {
  it.each(['monthly', 'semiMonthly', 'weekly'] as const)('%s', (period) => {
    const next = random(20261222);
    const perMonth = { monthly: 1, semiMonthly: 2, weekly: 52 / 12 }[period];
    let worst = 0;
    for (let i = 0; i < 2000; i++) {
      const rate = Math.round((3000 + next() ** 3 * 900000) * 100) / 100;
      const r = computeEmployeePay(emptyEmployeeInput({ rate, period }));
      const get = (k: string) => r.deductions.find((l) => l.key === k)!.amount;
      expect(Math.abs(get('sss') - (sssCredit(rate) * 0.05) / perMonth)).toBeLessThan(0.011);
      expect(Math.abs(get('philhealth') - (Math.min(Math.max(rate, 10000), 100000) * 0.025) / perMonth)).toBeLessThan(0.011);
      expect(Math.abs(get('pagibig') - (Math.min(rate, 10000) * 0.02) / perMonth)).toBeLessThan(0.011);
      const taxable = rate / perMonth - get('sss') - get('philhealth') - get('pagibig');
      worst = Math.max(worst, Math.abs(get('tax') - birTax(taxable, BIR[period])));
    }
    // BIR rounds its table limits to whole pesos, so differences under one peso are expected.
    expect(worst).toBeLessThan(1);
  });
});

describe('QA: payslips always add up', () => {
  it('3,000 mixed payslips', () => {
    const next = random(7);
    const pick = <V,>(xs: readonly V[]) => xs[Math.floor(next() * xs.length)];
    const some = (max: number) => (next() < 0.5 ? 0 : Math.round(next() * max * 100) / 100);
    for (let i = 0; i < 3000; i++) {
      const payBasis = pick(['monthly', 'daily'] as const);
      const input = emptyEmployeeInput({
        payBasis,
        rate: some(payBasis === 'monthly' ? 200000 : 5000),
        period: pick<PayPeriod>(['monthly', 'semiMonthly', 'weekly', 'daily']),
        workDaysFactor: pick([261, 313, 365] as const),
        daysWorked: payBasis === 'daily' && next() < 0.5 ? some(26) : undefined,
        absences: some(5),
        lateMinutes: some(300),
        isMinimumWageEarner: next() < 0.3,
        premiums: next() < 0.5 ? [] : [{
          dayType: pick(['ordinary', 'restDay', 'special', 'specialRestDay', 'regularHoliday', 'regularHolidayRestDay', 'doubleHoliday', 'doubleHolidayRestDay'] as const),
          hours: some(8), overtimeHours: some(6), nightDiffHours: some(8),
        }],
        taxableAllowances: some(5000),
        nonTaxableAllowances: some(3000),
        bonus: some(120000),
        benefitsReceivedYtd: some(120000),
        loans: [{ label: 'x', amount: some(3000) }],
      });
      const r = computeEmployeePay(input);
      const total = (ls: { amount: number }[]) => ls.reduce((a, l) => a + cents(l.amount), 0);
      expect(total(r.earnings)).toBe(cents(r.gross));
      expect(total(r.deductions)).toBe(cents(r.totalDeductions));
      expect(cents(r.gross) - cents(r.totalDeductions)).toBe(cents(r.netPay));
      expect(cents(r.gross) + total(r.employerShare)).toBe(cents(r.employerCost));
      expect(r.withholdingTax).toBeGreaterThanOrEqual(0);
      for (const n of [r.netPay, r.annual.net, r.annual.tax]) expect(Number.isFinite(n)).toBe(true);
    }
  });

  it('a raise never lowers tax', () => {
    let last = 0;
    for (let rate = 5000; rate < 300000; rate += 250) {
      const { withholdingTax } = computeEmployeePay(emptyEmployeeInput({ rate, period: 'monthly' }));
      expect(withholdingTax).toBeGreaterThanOrEqual(last);
      last = withholdingTax;
    }
  });

  it('payroll totals equal the sum of the people', () => {
    const people = [18000, 25500.55, 42000, 99999.99].map((rate, i) => ({
      id: String(i), name: `P${i}`, input: emptyEmployeeInput({ rate }),
    }));
    const p = computePayroll(people);
    const one = people.map((x) => computeEmployeePay(x.input));
    expect(cents(p.totals.netPay)).toBe(one.reduce((a, r) => a + cents(r.netPay), 0));
    expect(cents(p.totals.employerCost)).toBe(one.reduce((a, r) => a + cents(r.employerCost), 0));
  });

  it('the recommended freelance option is always the cheaper allowed one', () => {
    for (let g = 0; g <= 4000000; g += 7500) {
      for (const itemizedExpenses of [0, g * 0.3, g * 0.8]) {
        const r = computeFreelancer({ annualGrossReceipts: g, deductionMethod: 'itemized', itemizedExpenses, vatRegistered: false });
        const best = r.eightPercent.eligible ? Math.min(r.eightPercent.total, r.graduated.total) : r.graduated.total;
        expect(r.annualTax).toBe(best);
      }
    }
  });
});
