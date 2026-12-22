import { computeEmployeePay } from './employee';
import { round2, sum } from './money';
import { DEFAULT_RATES, type Rates } from './rates';
import type { EmployeeRecord, PayrollResult } from './types';

export function computePayroll(employees: EmployeeRecord[], rates: Rates = DEFAULT_RATES): PayrollResult {
  const rows = employees.map((e) => ({ id: e.id, name: e.name, result: computeEmployeePay(e.input, rates) }));
  const total = (pick: (r: PayrollResult['rows'][number]['result']) => number) =>
    sum(rows.map((row) => pick(row.result)));
  const employerShare = total((r) => sum(r.employerShare.map((l) => l.amount)));
  return {
    rows,
    totals: {
      gross: total((r) => r.gross),
      employeeContributions: total((r) => r.totalContributions),
      withholdingTax: total((r) => r.withholdingTax),
      netPay: total((r) => r.netPay),
      employerShare,
      employerCost: round2(total((r) => r.gross) + employerShare),
    },
  };
}
