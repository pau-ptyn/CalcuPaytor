import { pagibig, philhealth, sssEmployee } from './contributions';
import { nonNegative, round2, sum } from './money';
import { DEFAULT_RATES, type Rates } from './rates';
import { annualIncomeTax, exemptBenefits, periodWithholding } from './tax';
import type { DayType, EmployeeInput, Line, PayPeriod, PayResult, PremiumEntry } from './types';

export const PERIODS_PER_YEAR: Record<PayPeriod, number> = {
  monthly: 12,
  semiMonthly: 24,
  weekly: 52,
  daily: 0, // set from the work-days factor
};

export const DAY_TYPE_LABELS: Record<DayType, string> = {
  ordinary: 'Ordinary day',
  restDay: 'Rest day',
  special: 'Special non-working day',
  specialRestDay: 'Special day on rest day',
  regularHoliday: 'Regular holiday',
  regularHolidayRestDay: 'Regular holiday on rest day',
  doubleHoliday: 'Double holiday',
  doubleHolidayRestDay: 'Double holiday on rest day',
};

const HOLIDAYS: DayType[] = ['special', 'regularHoliday', 'doubleHoliday'];

export function periodsPerYear(period: PayPeriod, factor: number): number {
  return period === 'daily' ? factor : PERIODS_PER_YEAR[period];
}

export function emptyEmployeeInput(overrides: Partial<EmployeeInput> = {}): EmployeeInput {
  return {
    payBasis: 'monthly',
    rate: 0,
    workDaysFactor: 261,
    period: 'semiMonthly',
    absences: 0,
    lateMinutes: 0,
    isMinimumWageEarner: false,
    premiums: [],
    unworkedRegularHolidays: 0,
    taxableAllowances: 0,
    nonTaxableAllowances: 0,
    bonus: 0,
    benefitsReceivedYtd: 0,
    loans: [],
    ...overrides,
  };
}

/**
 * Whether a day's base 100% is already included in basic pay. DOLE's 261 and 313 factors count
 * regular holidays and special days as paid but not rest days; 365 counts every day.
 * Daily-paid employees are paid only for the ordinary days, so nothing else is covered.
 */
function isCoveredByBasic(input: EmployeeInput, dayType: DayType): boolean {
  if (dayType === 'ordinary') return true;
  if (input.payBasis !== 'monthly') return false;
  if (input.workDaysFactor === 365) return true;
  return HOLIDAYS.includes(dayType);
}

/** Holidays entered for a daily-paid worker that fall on what would otherwise be an ordinary work day. */
function holidaysOnWorkDays(input: EmployeeInput, rates: Rates): number {
  const worked = input.premiums
    .filter((e) => HOLIDAYS.includes(e.dayType) && nonNegative(e.hours) > 0)
    .reduce((days, e) => days + Math.max(1, Math.ceil(e.hours / rates.premiums.hoursPerDay)), 0);
  return worked + nonNegative(input.unworkedRegularHolidays);
}

function premiumPay(input: EmployeeInput, entry: PremiumEntry, hourly: number, rates: Rates) {
  const p = rates.premiums;
  const mult = p.dayTypes[entry.dayType];
  const covered = isCoveredByBasic(input, entry.dayType) ? 1 : 0;
  const regularHours = entry.dayType === 'ordinary' ? 0 : nonNegative(entry.hours);
  const otMult = entry.dayType === 'ordinary' ? p.overtime : p.overtimeOnSpecial;
  return {
    work: round2(regularHours * hourly * (mult - covered)),
    overtime: round2(nonNegative(entry.overtimeHours) * hourly * mult * otMult),
    nightDiff: round2(nonNegative(entry.nightDiffHours) * hourly * mult * p.nightDiff),
  };
}

export function computeEmployeePay(input: EmployeeInput, rates: Rates = DEFAULT_RATES): PayResult {
  const notes: string[] = [];
  const factor = input.workDaysFactor;
  const P = periodsPerYear(input.period, factor);
  const rate = nonNegative(input.rate);

  const dailyRate = input.payBasis === 'monthly' ? (rate * 12) / factor : rate;
  const hourlyRate = dailyRate / rates.premiums.hoursPerDay;
  const monthlyEquivalent = input.payBasis === 'monthly' ? rate : (rate * factor) / 12;

  // --- Earnings ---
  const daily = input.payBasis === 'daily';
  const daysGiven = daily && input.daysWorked !== undefined;
  const holidays = daily ? holidaysOnWorkDays(input, rates) : 0;
  const ordinaryDays = daysGiven ? nonNegative(input.daysWorked) : Math.max(0, factor / P - holidays);
  const basic = daily ? round2(ordinaryDays * rate) : round2((rate * 12) / P);
  // Basic pay in a normal period, where the holidays above are ordinary days.
  const usualBasic = daily
    ? round2((daysGiven ? ordinaryDays + holidays : factor / P) * rate)
    : basic;
  // Unpaid time can use up basic pay but never go below it.
  const absenceDeduction = daysGiven ? 0 : Math.min(basic, round2(nonNegative(input.absences) * dailyRate));
  const lateDeduction = Math.min(
    round2(basic - absenceDeduction),
    round2((nonNegative(input.lateMinutes) / 60) * hourlyRate),
  );

  let work = 0;
  let overtime = 0;
  let nightDiff = 0;
  for (const entry of input.premiums) {
    const pay = premiumPay(input, entry, hourlyRate, rates);
    work += pay.work;
    overtime += pay.overtime;
    nightDiff += pay.nightDiff;
  }
  const holidayPay = daily ? round2(nonNegative(input.unworkedRegularHolidays) * dailyRate) : 0;

  const taxableAllowances = nonNegative(input.taxableAllowances);
  const nonTaxableAllowances = nonNegative(input.nonTaxableAllowances);
  const bonus = nonNegative(input.bonus);

  const earnings: Line[] = [
    { key: 'basic', label: 'Basic pay', amount: basic },
    { key: 'absences', label: 'Absences', amount: -absenceDeduction },
    { key: 'late', label: 'Lates / undertime', amount: -lateDeduction },
    { key: 'holidayRestDay', label: 'Holiday / rest day pay', amount: round2(work + holidayPay) },
    { key: 'overtime', label: 'Overtime', amount: round2(overtime) },
    { key: 'nightDiff', label: 'Night differential', amount: round2(nightDiff) },
    { key: 'taxableAllowances', label: 'Taxable allowances', amount: taxableAllowances },
    { key: 'nonTaxableAllowances', label: 'Non-taxable allowances', amount: nonTaxableAllowances },
    { key: 'bonus', label: '13th month / bonus', amount: bonus },
  ].filter((l) => l.amount !== 0 || l.key === 'basic');
  const gross = sum(earnings.map((l) => l.amount));

  // --- Contributions (monthly amounts spread across the periods in a month) ---
  const perMonth = P / 12;
  const sss = sssEmployee(monthlyEquivalent, rates);
  const ph = philhealth(monthlyEquivalent, rates);
  const hdmf = pagibig(monthlyEquivalent, rates);
  const sssEe = round2(sss.employee / perMonth);
  const phEe = round2(ph.employee / perMonth);
  const hdmfEe = round2(hdmf.employee / perMonth);
  const totalContributions = sum([sssEe, phEe, hdmfEe]);

  // --- Tax ---
  const exemptBonus = exemptBenefits(bonus, input.benefitsReceivedYtd, rates);
  const taxableBonus = round2(bonus - exemptBonus);
  const statutoryPay = basic - absenceDeduction - lateDeduction + work + holidayPay + overtime + nightDiff;
  let regularTaxable: number;
  if (input.isMinimumWageEarner) {
    regularTaxable = taxableAllowances;
    notes.push('Minimum wage earner: basic, holiday, overtime and night differential pay are tax-exempt.');
  } else {
    regularTaxable = statutoryPay + taxableAllowances - totalContributions;
  }
  regularTaxable = round2(Math.max(0, regularTaxable));
  const withholdingTax = periodWithholding(regularTaxable, P, taxableBonus, rates);
  const taxableIncome = round2(regularTaxable + taxableBonus);

  // --- Year estimate: regular pay repeats, one-off items count once ---
  const annualContributions = round2(totalContributions * P);
  const usualTaxable = input.isMinimumWageEarner
    ? taxableAllowances
    : usualBasic + taxableAllowances - totalContributions;
  const oneOffTaxable = input.isMinimumWageEarner ? 0 : statutoryPay - usualBasic;
  const annualTax = annualIncomeTax(usualTaxable * P + oneOffTaxable + taxableBonus, rates);
  const annualGross = round2(
    (usualBasic + taxableAllowances + nonTaxableAllowances) * P + (statutoryPay - usualBasic) + bonus,
  );

  const loans = input.loans
    .filter((l) => nonNegative(l.amount) > 0)
    .map((l, i) => ({ key: `loan${i}`, label: l.label || 'Deduction', amount: round2(l.amount) }));

  const deductions: Line[] = [
    { key: 'sss', label: 'SSS', amount: sssEe },
    { key: 'philhealth', label: 'PhilHealth', amount: phEe },
    { key: 'pagibig', label: 'Pag-IBIG', amount: hdmfEe },
    { key: 'tax', label: 'Withholding tax', amount: withholdingTax },
    ...loans,
  ];
  const totalDeductions = sum(deductions.map((l) => l.amount));
  const netPay = round2(gross - totalDeductions);
  const loanTotal = sum(loans.map((l) => l.amount));

  const employerShare: Line[] = [
    { key: 'sss', label: 'SSS', amount: round2(sss.employer / perMonth) },
    { key: 'ec', label: 'SSS EC', amount: round2(sss.ec / perMonth) },
    { key: 'philhealth', label: 'PhilHealth', amount: round2(ph.employer / perMonth) },
    { key: 'pagibig', label: 'Pag-IBIG', amount: round2(hdmf.employer / perMonth) },
  ];
  const employerCost = round2(gross + sum(employerShare.map((l) => l.amount)));

  if (netPay < 0) notes.push('Deductions are higher than gross pay for this period.');
  notes.push('Withholding tax is an estimate; your actual tax is settled at year-end.');

  return {
    period: input.period,
    periodsPerYear: P,
    dailyRate: round2(dailyRate),
    hourlyRate: round2(hourlyRate),
    monthlyEquivalent: round2(monthlyEquivalent),
    earnings,
    deductions,
    employerShare,
    gross,
    totalContributions,
    taxableIncome,
    withholdingTax,
    totalDeductions,
    netPay,
    employerCost,
    annual: {
      gross: annualGross,
      contributions: annualContributions,
      tax: annualTax,
      net: round2(annualGross - annualContributions - annualTax - loanTotal),
    },
    notes,
  };
}
