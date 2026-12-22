import { clamp, round2 } from './money';
import { DEFAULT_RATES, type Rates } from './rates';

export interface SssShare {
  msc: number;
  employee: number;
  employer: number;
  ec: number;
  /** Part of the total going to the Mandatory Provident Fund (MSC above the regular cap). */
  mpf: number;
}

/** Monthly Salary Credit: ₱500 brackets centred on the credit, clamped to the min/max. */
export function sssMsc(monthlyCompensation: number, rates: Rates = DEFAULT_RATES): number {
  const { minMsc, maxMsc, mscStep } = rates.sss;
  if (monthlyCompensation <= 0) return 0;
  const steps = Math.floor((monthlyCompensation - (minMsc - mscStep / 2)) / mscStep);
  return clamp(minMsc + Math.max(0, steps) * mscStep, minMsc, maxMsc);
}

function sssEc(msc: number, rates: Rates): number {
  const s = rates.sss;
  return msc < s.ecThresholdMsc ? s.ecLow : s.ecHigh;
}

export function sssEmployee(monthlyCompensation: number, rates: Rates = DEFAULT_RATES): SssShare {
  const s = rates.sss;
  const msc = sssMsc(monthlyCompensation, rates);
  if (msc === 0) return { msc: 0, employee: 0, employer: 0, ec: 0, mpf: 0 };
  const ec = sssEc(msc, rates);
  const mpfBase = Math.max(0, msc - s.regularSsCap);
  return {
    msc,
    employee: round2(msc * s.employeeRate),
    employer: round2(msc * s.employerRate),
    ec,
    mpf: round2(mpfBase * (s.employeeRate + s.employerRate)),
  };
}

/** Full 15% plus EC, which self-employed members also pay (SSS Circular 2024-008). */
export function sssSelfEmployed(monthlyEarnings: number, rates: Rates = DEFAULT_RATES): number {
  const msc = sssMsc(monthlyEarnings, rates);
  if (msc === 0) return 0;
  return round2(msc * rates.sss.selfEmployedRate + sssEc(msc, rates));
}

export interface SplitShare {
  employee: number;
  employer: number;
}

/** PhilHealth premium on basic monthly salary, split 50/50. */
export function philhealth(monthlyBasic: number, rates: Rates = DEFAULT_RATES): SplitShare {
  const p = rates.philhealth;
  if (monthlyBasic <= 0) return { employee: 0, employer: 0 };
  const premium = round2(clamp(monthlyBasic, p.floor, p.ceiling) * p.rate);
  const employee = round2(premium / 2);
  return { employee, employer: round2(premium - employee) };
}

export function philhealthSelfEmployed(monthlyIncome: number, rates: Rates = DEFAULT_RATES): number {
  const p = rates.philhealth;
  if (monthlyIncome <= 0) return round2(p.floor * p.rate);
  return round2(clamp(monthlyIncome, p.floor, p.ceiling) * p.rate);
}

export function pagibig(monthlyCompensation: number, rates: Rates = DEFAULT_RATES): SplitShare {
  const h = rates.pagibig;
  if (monthlyCompensation <= 0) return { employee: 0, employer: 0 };
  const base = Math.min(monthlyCompensation, h.maxFundSalary);
  const employeeRate =
    monthlyCompensation <= h.lowIncomeThreshold ? h.employeeRateLow : h.employeeRate;
  return { employee: round2(base * employeeRate), employer: round2(base * h.employerRate) };
}

/** Self-employed members pay both shares themselves (HDMF Circular 460, C.1.1.3). */
export function pagibigSelfEmployed(monthlyIncome: number, rates: Rates = DEFAULT_RATES): number {
  const share = pagibig(monthlyIncome, rates);
  return round2(share.employee + share.employer);
}
