import { nonNegative, round2 } from './money';
import { DEFAULT_RATES, type Rates } from './rates';
import { annualIncomeTax, exemptBenefits } from './tax';
import type { ThirteenthMonthInput, ThirteenthMonthResult } from './types';

/** 13th month pay = total basic salary earned in the year ÷ 12 (PD 851). */
export function computeThirteenthMonth(
  input: ThirteenthMonthInput,
  rates: Rates = DEFAULT_RATES,
): ThirteenthMonthResult {
  const amount = round2(nonNegative(input.totalBasicEarned) / 12);
  const exemptAmount = exemptBenefits(amount, input.otherBenefits, rates);
  const taxableExcess = round2(amount - exemptAmount);
  const base = nonNegative(input.annualTaxableCompensation);
  const estimatedTax =
    taxableExcess > 0
      ? round2(annualIncomeTax(base + taxableExcess, rates) - annualIncomeTax(base, rates))
      : 0;
  return { amount, exemptAmount, taxableExcess, estimatedTax, netAmount: round2(amount - estimatedTax) };
}
