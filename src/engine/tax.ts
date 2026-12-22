import { round2 } from './money';
import { DEFAULT_RATES, type Rates } from './rates';

/** Annual income tax on taxable income using the graduated (TRAIN) table. */
export function annualIncomeTax(taxableIncome: number, rates: Rates = DEFAULT_RATES): number {
  if (taxableIncome <= 0) return 0;
  const brackets = rates.incomeTax.annualBrackets;
  let bracket = brackets[0];
  for (const b of brackets) {
    if (taxableIncome > b.over) bracket = b;
  }
  return round2(bracket.base + (taxableIncome - bracket.over) * bracket.rate);
}

/**
 * Withholding for one pay period: annualise the regular taxable pay, then add the
 * marginal tax caused by any taxable bonus excess received this period.
 */
export function periodWithholding(
  regularTaxable: number,
  periodsPerYear: number,
  taxableBonus = 0,
  rates: Rates = DEFAULT_RATES,
): number {
  const annualRegular = Math.max(0, regularTaxable) * periodsPerYear;
  const regularTax = annualIncomeTax(annualRegular, rates) / periodsPerYear;
  const bonusTax =
    taxableBonus > 0
      ? annualIncomeTax(annualRegular + taxableBonus, rates) - annualIncomeTax(annualRegular, rates)
      : 0;
  return round2(regularTax + bonusTax);
}

/** Portion of 13th month / other benefits that is tax-free given what was received earlier in the year. */
export function exemptBenefits(
  benefitsThisPeriod: number,
  receivedYtd: number,
  rates: Rates = DEFAULT_RATES,
): number {
  const remaining = Math.max(0, rates.incomeTax.benefitsExemptionCap - Math.max(0, receivedYtd));
  return round2(Math.min(Math.max(0, benefitsThisPeriod), remaining));
}
