import {
  annualIncomeTax,
  computeEmployeePay,
  computeFreelancer,
  computePayroll,
  computeThirteenthMonth,
  emptyEmployeeInput,
  pagibig,
  pagibigSelfEmployed,
  periodWithholding,
  philhealth,
  philhealthSelfEmployed,
  round2,
  sssEmployee,
  sssMsc,
  sssSelfEmployed,
} from '../index';

const line = (lines: { key: string; amount: number }[], key: string) =>
  lines.find((l) => l.key === key)?.amount ?? 0;

describe('income tax (TRAIN 2023 table)', () => {
  it.each([
    [0, 0],
    [250000, 0],
    [330600, 12090],
    [400000, 22500],
    [800000, 102500],
    [1746600, 339150],
    [8000000, 2202500],
  ])('taxable %p → %p', (taxable, tax) => {
    expect(annualIncomeTax(taxable)).toBeCloseTo(tax, 2);
  });
});

describe('SSS', () => {
  it.each([
    [0, 0],
    [4000, 5000],
    [5249.99, 5000],
    [5250, 5500],
    [18000, 18000],
    [30000, 30000],
    [34750, 35000],
    [100000, 35000],
  ])('compensation %p → MSC %p', (comp, msc) => {
    expect(sssMsc(comp)).toBe(msc);
  });

  it('splits 5% employee / 10% employer with EC and MPF', () => {
    expect(sssEmployee(30000)).toEqual({ msc: 30000, employee: 1500, employer: 3000, ec: 30, mpf: 1500 });
    expect(sssEmployee(10000).ec).toBe(10);
  });
});

describe('PhilHealth and Pag-IBIG', () => {
  it('applies PhilHealth floor and ceiling', () => {
    expect(philhealth(5000).employee).toBe(250);
    expect(philhealth(30000).employee).toBe(750);
    expect(philhealth(250000).employee).toBe(2500);
  });

  it('caps Pag-IBIG at ₱10,000 fund salary and uses 1% for low income', () => {
    expect(pagibig(30000)).toEqual({ employee: 200, employer: 200 });
    expect(pagibig(1500)).toEqual({ employee: 15, employer: 30 });
  });
});

describe('employee pay', () => {
  it('₱30,000 monthly, paid monthly', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ rate: 30000, period: 'monthly' }));
    expect(r.totalContributions).toBe(2450);
    expect(r.taxableIncome).toBe(27550);
    expect(r.withholdingTax).toBe(1007.5);
    expect(r.netPay).toBe(26542.5);
    expect(r.employerCost).toBe(30000 + 3000 + 30 + 750 + 200);
  });

  it('₱30,000 monthly, paid semi-monthly', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ rate: 30000, period: 'semiMonthly' }));
    expect(r.gross).toBe(15000);
    expect(r.totalContributions).toBe(1225);
    expect(r.withholdingTax).toBe(503.75);
    expect(r.netPay).toBe(13271.25);
    expect(r.annual.net).toBe(13271.25 * 24);
  });

  it('minimum wage earner pays no tax', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({ rate: 18000, period: 'monthly', isMinimumWageEarner: true }),
    );
    expect(r.totalContributions).toBe(1550);
    expect(r.withholdingTax).toBe(0);
    expect(r.netPay).toBe(16450);
  });

  it('high earner hits SSS and PhilHealth ceilings', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ rate: 150000, period: 'monthly' }));
    expect(r.totalContributions).toBe(4450);
    expect(r.withholdingTax).toBe(28262.5);
    expect(r.netPay).toBe(117287.5);
  });

  it('computes holiday, rest day, overtime and night differential for monthly-paid', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({
        rate: 26100,
        period: 'monthly',
        premiums: [
          { dayType: 'regularHoliday', hours: 8, overtimeHours: 0, nightDiffHours: 0 },
          { dayType: 'restDay', hours: 8, overtimeHours: 0, nightDiffHours: 0 },
          { dayType: 'ordinary', hours: 0, overtimeHours: 2, nightDiffHours: 2 },
        ],
      }),
    );
    expect(r.dailyRate).toBe(1200);
    expect(r.hourlyRate).toBe(150);
    expect(line(r.earnings, 'holidayRestDay')).toBe(1200 + 1560);
    expect(line(r.earnings, 'overtime')).toBe(375);
    expect(line(r.earnings, 'nightDiff')).toBe(30);
  });

  it('deducts absences and lates', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({ rate: 26100, period: 'monthly', absences: 1, lateMinutes: 30 }),
    );
    expect(line(r.earnings, 'absences')).toBe(-1200);
    expect(line(r.earnings, 'late')).toBe(-75);
    expect(r.gross).toBe(26100 - 1200 - 75);
  });

  it('daily-paid weekly with unworked regular holiday', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({
        payBasis: 'daily',
        rate: 600,
        workDaysFactor: 313,
        period: 'weekly',
        daysWorked: 5,
        unworkedRegularHolidays: 1,
      }),
    );
    expect(line(r.earnings, 'basic')).toBe(3000);
    expect(line(r.earnings, 'holidayRestDay')).toBe(600);
    expect(r.monthlyEquivalent).toBe(15650);
  });

  it('taxes only the 13th month / bonus excess over ₱90k', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({ rate: 30000, period: 'monthly', bonus: 30000, benefitsReceivedYtd: 70000 }),
    );
    expect(r.taxableIncome).toBe(27550 + 10000);
    expect(r.withholdingTax).toBe(1007.5 + 1500);
  });

  it('subtracts loans after tax', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({ rate: 30000, period: 'monthly', loans: [{ label: 'SSS loan', amount: 1000 }] }),
    );
    expect(r.withholdingTax).toBe(1007.5);
    expect(r.netPay).toBe(25542.5);
  });
});

describe('freelancer', () => {
  it('recommends 8% when cheaper', () => {
    const r = computeFreelancer({
      annualGrossReceipts: 600000,
      deductionMethod: 'osd',
      itemizedExpenses: 0,
      vatRegistered: false,
    });
    expect(r.eightPercent.total).toBe(28000);
    expect(r.graduated.incomeTax).toBe(16500);
    expect(r.graduated.percentageTax).toBe(18000);
    expect(r.recommended).toBe('eightPercent');
    expect(r.savings).toBe(6500);
    expect(r.annualContributions).toBe((5280 + 2500 + 400) * 12);
    expect(r.annualNetIncome).toBe(600000 - 28000 - 98160);
  });

  it('falls back to graduated above ₱3M', () => {
    const r = computeFreelancer({
      annualGrossReceipts: 4000000,
      deductionMethod: 'osd',
      itemizedExpenses: 0,
      vatRegistered: false,
    });
    expect(r.eightPercent.eligible).toBe(false);
    expect(r.recommended).toBe('graduated');
  });
});

describe('13th month', () => {
  it('fully exempt under ₱90k', () => {
    const r = computeThirteenthMonth({ totalBasicEarned: 360000, otherBenefits: 0, annualTaxableCompensation: 330000 });
    expect(r.amount).toBe(30000);
    expect(r.estimatedTax).toBe(0);
  });

  it('taxes the excess at the marginal rate', () => {
    const r = computeThirteenthMonth({
      totalBasicEarned: 360000,
      otherBenefits: 80000,
      annualTaxableCompensation: 1000000,
    });
    expect(r.exemptAmount).toBe(10000);
    expect(r.taxableExcess).toBe(20000);
    expect(r.estimatedTax).toBe(5000);
  });
});

describe('employer payroll', () => {
  it('totals employer share and cost', () => {
    const r = computePayroll([
      { id: 'a', name: 'Ana', input: emptyEmployeeInput({ rate: 30000, period: 'monthly' }) },
      {
        id: 'b',
        name: 'Ben',
        input: emptyEmployeeInput({ rate: 18000, period: 'monthly', isMinimumWageEarner: true }),
      },
    ]);
    expect(r.totals.gross).toBe(48000);
    expect(r.totals.employerShare).toBe(3980 + 2480);
    expect(r.totals.employerCost).toBe(54460);
  });
});

describe('rounding', () => {
  it.each([
    [1.005, 1.01],
    [-1.005, -1.01],
    [-0.125, -0.13],
    [1234567.125, 1234567.13],
    [2.675, 2.68],
    [1.004, 1],
  ])('round2(%p) → %p', (value, expected) => {
    expect(round2(value)).toBe(expected);
  });

  it('never returns negative zero', () => {
    expect(Object.is(round2(-0.001), 0)).toBe(true);
  });
});

describe('published schedules', () => {
  // SSS Circular 2024-006: [compensation, employee total, employer total including EC]
  it.each([
    [5249, 250, 510],
    [14749.99, 725, 1460],
    [14750, 750, 1530],
    [20249.99, 1000, 2030],
    [20250, 1025, 2080],
    [34749.99, 1725, 3480],
    [34750, 1750, 3530],
  ])('SSS employed at %p', (pay, employee, employer) => {
    const s = sssEmployee(pay);
    expect(s.employee).toBe(employee);
    expect(s.employer + s.ec).toBe(employer);
  });

  // SSS Circular 2024-008 totals, which include EC
  it.each([
    [0, 0],
    [3000, 760],
    [14250, 2185],
    [14750, 2280],
    [20250, 3105],
    [50000, 5280],
  ])('SSS self-employed at %p → %p', (income, total) => {
    expect(sssSelfEmployed(income)).toBe(total);
  });

  it('PhilHealth and Pag-IBIG for self-employed', () => {
    expect(philhealthSelfEmployed(30000)).toBe(1500);
    expect(philhealthSelfEmployed(200000)).toBe(5000);
    expect(pagibigSelfEmployed(30000)).toBe(400);
  });

  // BIR table from January 2023. Its bases are built from thresholds rounded to whole pesos.
  it.each([
    ['monthly', 50000, 1875 + 0.2 * (50000 - 33333)],
    ['semiMonthly', 50000, 4270.7 + 0.25 * (50000 - 33333)],
    ['weekly', 10000, 432.6 + 0.2 * (10000 - 7692)],
  ] as const)('withholding matches the BIR %s table within a peso', (period, taxable, tax) => {
    const periods = { monthly: 12, semiMonthly: 24, weekly: 52 }[period];
    expect(Math.abs(periodWithholding(taxable, periods) - tax)).toBeLessThan(1);
  });
});

describe('year estimate', () => {
  const base = { rate: 30000, period: 'monthly' } as const;

  it('counts one-off items once', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({
        ...base,
        bonus: 100000,
        loans: [{ label: 'SSS loan', amount: 1000 }],
        premiums: [{ dayType: 'ordinary', hours: 0, overtimeHours: 8, nightDiffHours: 0 }],
      }),
    );
    const overtime = line(r.earnings, 'overtime');
    expect(r.annual.gross).toBeCloseTo(360000 + overtime + 100000, 2);
    expect(r.annual.contributions).toBe(29400);
    expect(r.annual.tax).toBe(annualIncomeTax(330600 + overtime + 10000));
    expect(r.annual.net).toBeCloseTo(r.annual.gross - r.annual.contributions - r.annual.tax - 1000, 2);
  });

  it('counts an absence once', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ ...base, rate: 26100, absences: 1 }));
    expect(r.annual.gross).toBe(26100 * 12 - 1200);
  });

  it('repeats allowances', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ ...base, taxableAllowances: 1000, nonTaxableAllowances: 500 }));
    expect(r.annual.gross).toBe(31500 * 12);
  });
});

describe('minimum wage earner', () => {
  it('taxes only taxable allowances and the bonus excess', () => {
    const input = { rate: 18000, period: 'monthly', isMinimumWageEarner: true } as const;
    const overtime = [{ dayType: 'restDay', hours: 8, overtimeHours: 4, nightDiffHours: 2 }] as const;
    const plain = computeEmployeePay(emptyEmployeeInput({ ...input, premiums: [...overtime] }));
    expect(plain.withholdingTax).toBe(0);
    expect(plain.annual.tax).toBe(0);
    const taxed = computeEmployeePay(emptyEmployeeInput({ ...input, taxableAllowances: 30000 }));
    expect(taxed.taxableIncome).toBe(30000);
    expect(taxed.withholdingTax).toBe(1375);
  });
});

describe('daily-paid days', () => {
  const base = { payBasis: 'daily', rate: 800, workDaysFactor: 261, period: 'monthly' } as const;

  it('does not pay a holiday twice when the usual days are used', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ ...base, unworkedRegularHolidays: 1 }));
    expect(line(r.earnings, 'basic')).toBe(20.75 * 800);
    expect(r.gross).toBe(21.75 * 800);
  });

  it('pays a worked regular holiday 200% in total', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({ ...base, premiums: [{ dayType: 'regularHoliday', hours: 8, overtimeHours: 0, nightDiffHours: 0 }] }),
    );
    expect(r.gross).toBe(20.75 * 800 + 1600);
    expect(r.annual.gross).toBe(261 * 800 + 800);
  });

  it('adds rest day work on top of the usual days', () => {
    const r = computeEmployeePay(
      emptyEmployeeInput({ ...base, premiums: [{ dayType: 'restDay', hours: 8, overtimeHours: 0, nightDiffHours: 0 }] }),
    );
    expect(r.gross).toBe(21.75 * 800 + 1040);
  });

  it('does not deduct absences from days actually worked', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ ...base, daysWorked: 20, absences: 2 }));
    expect(r.gross).toBe(16000);
  });
});

describe('monthly-paid coverage by factor', () => {
  // DOLE: 261 and 313 include regular holidays and special days, not rest days. 365 includes all.
  it.each([
    [261, 'special', 0.3],
    [313, 'special', 0.3],
    [365, 'special', 0.3],
    [261, 'restDay', 1.3],
    [365, 'restDay', 0.3],
    [313, 'regularHoliday', 1],
    [313, 'regularHolidayRestDay', 2.6],
    [365, 'doubleHolidayRestDay', 2.9],
  ] as const)('factor %p, %s adds %p of a day', (workDaysFactor, dayType, extra) => {
    const r = computeEmployeePay(
      emptyEmployeeInput({
        rate: (1000 * workDaysFactor) / 12,
        period: 'monthly',
        workDaysFactor,
        premiums: [{ dayType, hours: 8, overtimeHours: 0, nightDiffHours: 0 }],
      }),
    );
    expect(line(r.earnings, 'holidayRestDay')).toBeCloseTo(1000 * extra, 2);
  });
});

describe('edge cases', () => {
  it('absences and lates never push basic pay below zero', () => {
    const r = computeEmployeePay(emptyEmployeeInput({ rate: 26100, period: 'semiMonthly', absences: 30, lateMinutes: 60 }));
    expect(r.gross).toBe(0);
  });

  it('charges no percentage tax above the VAT threshold', () => {
    const r = computeFreelancer({
      annualGrossReceipts: 4000000,
      deductionMethod: 'osd',
      itemizedExpenses: 0,
      vatRegistered: false,
    });
    expect(r.graduated.percentageTax).toBe(0);
    expect(r.notes).toContain('VAT (12%) is not included in this estimate.');
  });
});
