import { pagibigSelfEmployed, philhealthSelfEmployed, sssSelfEmployed } from './contributions';
import { nonNegative, round2, sum } from './money';
import { DEFAULT_RATES, type Rates } from './rates';
import { annualIncomeTax } from './tax';
import type { FreelancerInput, FreelancerResult, Line, TaxOption } from './types';

export function computeFreelancer(input: FreelancerInput, rates: Rates = DEFAULT_RATES): FreelancerResult {
  const t = rates.incomeTax;
  const gross = nonNegative(input.annualGrossReceipts);
  const notes: string[] = [];

  // Option A: 8% of gross over ₱250k, in lieu of graduated tax and percentage tax.
  const eligible8 = !input.vatRegistered && gross <= t.eightPercent.grossReceiptsLimit;
  const taxable8 = Math.max(0, gross - t.eightPercent.exemptAmount);
  const tax8 = round2(taxable8 * t.eightPercent.rate);
  const eightPercent: TaxOption = {
    eligible: eligible8,
    taxableIncome: round2(taxable8),
    incomeTax: tax8,
    percentageTax: 0,
    total: tax8,
  };

  // Option B: graduated rates on net income + 3% percentage tax (non-VAT).
  const deductions =
    input.deductionMethod === 'osd' ? gross * t.osdRate : Math.min(gross, nonNegative(input.itemizedExpenses));
  const taxableGrad = Math.max(0, gross - deductions);
  const gradTax = annualIncomeTax(taxableGrad, rates);
  // Percentage tax is only for non-VAT sellers under the VAT threshold (Tax Code Sec. 116).
  const overVatThreshold = gross > t.eightPercent.grossReceiptsLimit;
  const pctTax = input.vatRegistered || overVatThreshold ? 0 : round2(gross * t.percentageTaxRate);
  const graduated: TaxOption = {
    eligible: true,
    taxableIncome: round2(taxableGrad),
    incomeTax: gradTax,
    percentageTax: pctTax,
    total: round2(gradTax + pctTax),
  };

  const recommended = eligible8 && eightPercent.total <= graduated.total ? 'eightPercent' : 'graduated';
  const chosen = recommended === 'eightPercent' ? eightPercent : graduated;
  const other = recommended === 'eightPercent' ? graduated : eightPercent;
  const savings = other.eligible ? round2(other.total - chosen.total) : 0;

  if (!eligible8) {
    notes.push(
      input.vatRegistered
        ? 'VAT-registered taxpayers cannot use the 8% option.'
        : 'Gross receipts above ₱3M are not eligible for the 8% option.',
    );
  }
  if (input.vatRegistered || overVatThreshold) notes.push('VAT (12%) is not included in this estimate.');
  notes.push('The 8% option must be chosen in your first quarterly return of the year.');

  const monthlyIncome = gross / 12;
  const sss = sssSelfEmployed(monthlyIncome, rates);
  const ph = philhealthSelfEmployed(monthlyIncome, rates);
  const hdmf =
    input.pagibigMonthlyOverride !== undefined
      ? round2(nonNegative(input.pagibigMonthlyOverride))
      : pagibigSelfEmployed(monthlyIncome, rates);
  const monthlyContributions: Line[] = [
    { key: 'sss', label: 'SSS (self-employed)', amount: sss },
    { key: 'philhealth', label: 'PhilHealth (direct contributor)', amount: ph },
    { key: 'pagibig', label: 'Pag-IBIG', amount: hdmf },
  ];
  const annualContributions = round2(sum([sss, ph, hdmf]) * 12);
  const annualTax = chosen.total;
  const annualNetIncome = round2(gross - annualTax - annualContributions);

  return {
    eightPercent,
    graduated,
    recommended,
    savings,
    monthlyContributions,
    annualContributions,
    annualTax,
    quarterlyTax: round2(annualTax / 4),
    annualNetIncome,
    monthlyNetIncome: round2(annualNetIncome / 12),
    notes,
  };
}
