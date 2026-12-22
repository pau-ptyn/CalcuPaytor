import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Card, Divider, Notice, Row, T } from '@/components/ui';
import { Spacing, type SliceKey } from '@/constants/theme';
import { DEFAULT_RATES, formatPeso, sum, type Line, type PayPeriod, type PayResult } from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import type { PayslipDoc } from '@/lib/payslip';
import { useTr } from '@/lib/preferences';

type Tr = ReturnType<typeof useTr>;

export const PERIOD_LABELS: Record<PayPeriod, string> = {
  monthly: 'per month',
  semiMonthly: 'per cutoff (15 days)',
  weekly: 'per week',
  daily: 'per day',
};

export function periodLabel(period: PayPeriod, tr: Tr): string {
  const fil: Record<PayPeriod, string> = {
    monthly: 'kada buwan',
    semiMonthly: 'kada kinsenas',
    weekly: 'kada linggo',
    daily: 'kada araw',
  };
  return tr(PERIOD_LABELS[period], fil[period]);
}

const DEDUCTION_SLICES: Record<string, SliceKey> = {
  sss: 'sss',
  philhealth: 'philhealth',
  pagibig: 'pagibig',
  tax: 'tax',
};

/** Loans have no key of their own, so everything unknown counts as "other". */
export const deductionSlice = (key: string): SliceKey => DEDUCTION_SLICES[key] ?? 'other';

/** Translated label for an engine line. Loans keep the name the user typed. */
function lineLabel(line: Line, tr: Tr): string {
  switch (line.key) {
    case 'basic':
      return tr('Basic pay', 'Basic pay');
    case 'absences':
      return tr('Absences', 'Absent');
    case 'late':
      return tr('Lates and undertime', 'Late at undertime');
    case 'holidayRestDay':
      return tr('Holiday and rest day pay', 'Holiday at rest day pay');
    case 'overtime':
      return 'Overtime';
    case 'nightDiff':
      return tr('Night differential', 'Night differential');
    case 'taxableAllowances':
      return tr('Taxable allowances', 'Allowance na may tax');
    case 'nonTaxableAllowances':
      return tr('Tax-free allowances', 'Allowance na walang tax');
    case 'bonus':
      return tr('13th month and bonus', '13th month at bonus');
    case 'ec':
      return tr('SSS employee compensation', 'SSS employee compensation');
    case 'tax':
      return tr('Withholding tax', 'Withholding tax');
    default:
      return line.label === 'Deduction' ? tr('Other deduction', 'Ibang kaltas') : line.label;
  }
}

const MONTHS_EN = 'January February March April May June July August September October November December'.split(' ');
const MONTHS_FIL = 'Enero Pebrero Marso Abril Mayo Hunyo Hulyo Agosto Setyembre Oktubre Nobyembre Disyembre'.split(' ');

function payNotes(result: PayResult, minimumWage: boolean, tr: Tr): string[] {
  const [year, month, day] = DEFAULT_RATES.asOf.split('-').map(Number);
  const asOf = `${tr(MONTHS_EN[month - 1], MONTHS_FIL[month - 1])} ${day}, ${year}`;
  const notes: string[] = [];
  if (result.netPay < 0) {
    notes.push(
      tr('Your deductions are higher than your pay for this period.', 'Mas malaki ang kaltas kaysa sa sahod mo ngayong period.'),
    );
  }
  if (minimumWage) {
    notes.push(
      tr(
        'Minimum wage: your basic, holiday, overtime and night pay are tax-free.',
        'Minimum wage: walang tax ang basic, holiday, overtime at night pay mo.',
      ),
    );
  }
  notes.push(
    tr(
      `This is an estimate using government rates as of ${asOf}. Your payslip may differ, and your final tax is settled at year-end.`,
      `Estimate lang ito gamit ang government rates noong ${asOf}. Puwedeng iba ang nasa payslip mo, at sa katapusan ng taon pa ang final na tax.`,
    ),
  );
  return notes;
}

/** The payslip as plain data, for saving and sharing. */
export function buildPayslipDoc(result: PayResult, minimumWage: boolean, tr: Tr): PayslipDoc {
  const lines = (items: Line[]) => items.map((l) => ({ label: lineLabel(l, tr), amount: l.amount }));
  return {
    title: tr('Salary', 'Sahod'),
    subtitle: `${tr('Take-home pay', 'Maiuuwing sahod')} ${periodLabel(result.period, tr)}`,
    headline: { label: tr('Take-home pay', 'Maiuuwing sahod'), amount: result.netPay },
    sections: [
      {
        title: tr('Earnings', 'Kinita'),
        lines: lines(result.earnings),
        total: { label: tr('Gross pay', 'Gross pay'), amount: result.gross },
      },
      {
        title: tr('Deductions', 'Mga kaltas'),
        lines: lines(result.deductions),
        total: { label: tr('Total deductions', 'Kabuuang kaltas'), amount: result.totalDeductions },
      },
    ],
    notes: payNotes(result, minimumWage, tr),
  };
}

function Collapsible({ title, children }: { title: string; children: ReactNode }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 52 }}>
        <T style={{ flex: 1 }}>{title}</T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={t.textSecondary} />
      </Pressable>
      {open ? <View style={{ gap: Spacing.md, paddingBottom: Spacing.md }}>{children}</View> : null}
    </View>
  );
}

/** Payslip under the employee calculator. `annual` is the yearly estimate from regular pay only. */
export function PayBreakdown({
  result,
  annual,
  minimumWage,
}: {
  result: PayResult;
  annual: PayResult['annual'];
  minimumWage: boolean;
}) {
  const tr = useTr();
  return (
    <>
      <Card title={tr('Earnings', 'Kinita')}>
        <View style={{ gap: Spacing.md }}>
          {result.earnings.map((l) => (
            <Row key={l.key} label={lineLabel(l, tr)} amount={l.amount} />
          ))}
          <Divider />
          <Row label={tr('Gross pay', 'Gross pay')} amount={result.gross} strong />
        </View>
      </Card>

      <Card title={tr('Deductions', 'Mga kaltas')}>
        <View style={{ gap: Spacing.md }}>
          {result.deductions.map((l) => (
            <Row key={l.key} label={lineLabel(l, tr)} amount={l.amount} slice={deductionSlice(l.key)} />
          ))}
          <Divider />
          <Row label={tr('Total deductions', 'Kabuuang kaltas')} amount={result.totalDeductions} strong />
          <Row label={tr('Take-home pay', 'Maiuuwing sahod')} amount={result.netPay} strong slice="net" />
          <T variant="small">
            {tr(
              `Tax is computed on ${formatPeso(result.taxableIncome)} of this pay.`,
              `Kinuha ang tax sa ${formatPeso(result.taxableIncome)} ng sahod na ito.`,
            )}
          </T>
        </View>
      </Card>

      <Card>
        <View style={{ marginVertical: -Spacing.sm }}>
          <Collapsible title={tr('What your employer pays', 'Ano ang binabayaran ng employer mo')}>
            <T variant="small">
              {tr('Paid on top of your salary. Not taken from you.', 'Dagdag ito sa sahod mo. Hindi ito kinakaltas sa iyo.')}
            </T>
            {result.employerShare.map((l) => (
              <Row key={l.key} label={lineLabel(l, tr)} amount={l.amount} />
            ))}
            <Divider />
            <Row
              label={tr('Employer share', 'Share ng employer')}
              amount={sum(result.employerShare.map((l) => l.amount))}
              strong
            />
          </Collapsible>
          <Divider />
          <Collapsible title={tr('Yearly estimate', 'Estimate sa isang taon')}>
            <T variant="small">
              {tr(
                'Regular pay and allowances only. Overtime, holidays, absences, bonuses and loans are left out.',
                'Regular na sahod at allowance lang. Hindi kasama ang overtime, holiday, absent, bonus at loan.',
              )}
            </T>
            <Row label={tr('Gross pay', 'Gross pay')} amount={annual.gross} />
            <Row label={tr('SSS, PhilHealth and Pag-IBIG', 'SSS, PhilHealth at Pag-IBIG')} amount={-annual.contributions} />
            <Row label={tr('Withholding tax', 'Withholding tax')} amount={-annual.tax} />
            <Divider />
            <Row label={tr('Take-home pay', 'Maiuuwing sahod')} amount={annual.net} strong />
          </Collapsible>
        </View>
      </Card>

      <Notice>{payNotes(result, minimumWage, tr).join('\n\n')}</Notice>
    </>
  );
}
