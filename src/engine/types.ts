export type PayPeriod = 'monthly' | 'semiMonthly' | 'weekly' | 'daily';
export type PayBasis = 'monthly' | 'daily';
export type WorkDaysFactor = 261 | 313 | 365;

export type DayType =
  | 'ordinary'
  | 'restDay'
  | 'special'
  | 'specialRestDay'
  | 'regularHoliday'
  | 'regularHolidayRestDay'
  | 'doubleHoliday'
  | 'doubleHolidayRestDay';

export interface PremiumEntry {
  dayType: DayType;
  /** Regular (first 8) hours worked on this kind of day. Ignored for 'ordinary' (already in basic pay). */
  hours: number;
  overtimeHours: number;
  nightDiffHours: number;
}

export interface Deduction {
  label: string;
  amount: number;
}

export interface EmployeeInput {
  payBasis: PayBasis;
  /** Monthly salary when payBasis is 'monthly', daily rate when 'daily'. */
  rate: number;
  workDaysFactor: WorkDaysFactor;
  period: PayPeriod;
  /**
   * Daily-paid only: ordinary days actually worked this period, leaving out holidays and rest days.
   * When omitted, the usual paid days (factor / periods per year) are used, less any holidays
   * entered below, because that average already includes them.
   */
  daysWorked?: number;
  /** Unpaid days absent. Ignored when daily-paid daysWorked is given, since those days are not in it. */
  absences: number;
  lateMinutes: number;
  isMinimumWageEarner: boolean;
  premiums: PremiumEntry[];
  /** Daily-paid only: regular holidays not worked but still paid (100%). */
  unworkedRegularHolidays: number;
  taxableAllowances: number;
  nonTaxableAllowances: number;
  /** 13th month pay / bonuses received this period. */
  bonus: number;
  /** 13th month and other benefits already received this year (for the ₱90k exemption). */
  benefitsReceivedYtd: number;
  loans: Deduction[];
}

export interface Line {
  key: string;
  label: string;
  amount: number;
}

export interface PayResult {
  period: PayPeriod;
  periodsPerYear: number;
  dailyRate: number;
  hourlyRate: number;
  monthlyEquivalent: number;
  earnings: Line[];
  deductions: Line[];
  employerShare: Line[];
  gross: number;
  totalContributions: number;
  taxableIncome: number;
  withholdingTax: number;
  totalDeductions: number;
  netPay: number;
  employerCost: number;
  /**
   * Year estimate: basic pay, allowances and contributions repeat every period; everything else
   * (absences, lates, holiday pay, overtime, night differential, bonus, loans) counts once.
   * tax is the yearly tax due on that total, not withholdingTax times the periods.
   */
  annual: { gross: number; contributions: number; tax: number; net: number };
  notes: string[];
}

export interface FreelancerInput {
  /** Gross receipts / sales for the year. */
  annualGrossReceipts: number;
  deductionMethod: 'osd' | 'itemized';
  itemizedExpenses: number;
  vatRegistered: boolean;
  /** Optional override of monthly Pag-IBIG contribution. */
  pagibigMonthlyOverride?: number;
}

export interface TaxOption {
  eligible: boolean;
  taxableIncome: number;
  incomeTax: number;
  percentageTax: number;
  total: number;
}

export interface FreelancerResult {
  eightPercent: TaxOption;
  graduated: TaxOption;
  recommended: 'eightPercent' | 'graduated';
  savings: number;
  monthlyContributions: Line[];
  annualContributions: number;
  annualTax: number;
  quarterlyTax: number;
  annualNetIncome: number;
  monthlyNetIncome: number;
  notes: string[];
}

export interface ThirteenthMonthInput {
  /** Total basic salary earned this year (excluding OT, allowances). */
  totalBasicEarned: number;
  /** Other bonuses/benefits this year that share the ₱90k exemption. */
  otherBenefits: number;
  /** Expected annual taxable compensation (to estimate tax on any excess). */
  annualTaxableCompensation: number;
}

export interface ThirteenthMonthResult {
  amount: number;
  exemptAmount: number;
  taxableExcess: number;
  estimatedTax: number;
  netAmount: number;
}

export interface EmployeeRecord {
  id: string;
  name: string;
  input: EmployeeInput;
}

export interface PayrollResult {
  rows: { id: string; name: string; result: PayResult }[];
  totals: {
    gross: number;
    employeeContributions: number;
    withholdingTax: number;
    netPay: number;
    employerShare: number;
    employerCost: number;
  };
}
