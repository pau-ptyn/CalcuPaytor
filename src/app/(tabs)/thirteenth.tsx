import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  ListRow,
  MoneyField,
  Notice,
  ResultPanel,
  Row,
  Screen,
  Sheet,
  T,
  Toggle,
  type IconName,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  computeThirteenthMonth,
  DEFAULT_RATES,
  formatPeso,
  pagibig,
  philhealth,
  round2,
  sssEmployee,
} from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { saveEntry } from '@/lib/history';
import { kv } from '@/lib/kv';
import { sharePayslip, type PayslipDoc } from '@/lib/payslip';
import { useTr } from '@/lib/preferences';

const DRAFT_KEY = 'draft.thirteenth';
const TAX_FREE_LIMIT = DEFAULT_RATES.incomeTax.benefitsExemptionCap;

interface Draft {
  monthly: number;
  months: number;
  useTotal: boolean;
  total: number;
  otherBonuses: number;
}

function loadDraft(): Draft {
  let saved: Partial<Record<keyof Draft, unknown>> = {};
  try {
    saved = JSON.parse(kv.get(DRAFT_KEY) ?? '{}') ?? {};
  } catch {
    // Unreadable draft: start fresh.
  }
  const money = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  return {
    monthly: money(saved.monthly),
    months: Math.min(12, Math.max(1, Math.round(money(saved.months) || 12))),
    useTotal: saved.useTotal === true,
    total: money(saved.total),
    otherBonuses: money(saved.otherBonuses),
  };
}

/** Basic salary for the year less the employee's own SSS, PhilHealth and Pag-IBIG. */
function estimateTaxablePay(monthlyBasic: number, months: number): number {
  const contributions =
    sssEmployee(monthlyBasic).employee + philhealth(monthlyBasic).employee + pagibig(monthlyBasic).employee;
  return round2(Math.max(0, monthlyBasic - contributions) * months);
}

export default function ThirteenthScreen() {
  const tr = useTr();
  const [draft, setDraft] = useState(loadDraft);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    setSaved(false);
    setError('');
    try {
      kv.set(DRAFT_KEY, JSON.stringify(next));
    } catch {
      // Losing the draft must not block computing.
    }
  };

  const { monthly, months, useTotal, total, otherBonuses } = draft;
  const basicEarned = useTotal ? total : round2(monthly * months);
  const taxablePay = useTotal ? estimateTaxablePay(total / 12, 12) : estimateTaxablePay(monthly, months);
  const r = computeThirteenthMonth({
    totalBasicEarned: basicEarned,
    otherBenefits: otherBonuses,
    annualTaxableCompensation: taxablePay,
  });
  const hasResult = r.amount > 0;
  const limitLeft = Math.max(0, TAX_FREE_LIMIT - otherBonuses);

  const monthsText = months === 1 ? tr('1 month', '1 buwan') : tr(`${months} months`, `${months} buwan`);
  const receiveLabel = tr('You receive', 'Matatanggap mo');
  const taxLabel = tr('Estimated tax', 'Tantiyang tax');
  const amountLabel = tr('13th month pay', '13th month pay');
  const taxFreeLabel = tr('Tax-free part', 'Bahaging walang tax');
  const taxableLabel = tr('Taxable excess', 'Sobrang may tax');
  const basicLabel = tr('Total basic salary earned', 'Kabuuang basic na kinita');
  const otherLabel = tr('Other bonuses this year', 'Ibang bonus ngayong taon');
  const deadlineText = tr(
    'By law, your employer must pay this on or before December 24.',
    'Ayon sa batas, dapat itong ibigay ng employer mo sa o bago mag-December 24.',
  );
  const noContributionsText = tr(
    'No SSS, PhilHealth or Pag-IBIG is deducted from it.',
    'Walang kaltas na SSS, PhilHealth o Pag-IBIG dito.',
  );

  const caption = !hasResult
    ? useTotal
      ? tr('Enter the total basic salary you earned this year.', 'Ilagay ang kabuuang basic na kinita mo ngayong taon.')
      : tr('Enter your monthly basic salary to start.', 'Ilagay ang buwanang basic salary mo para magsimula.')
    : r.estimatedTax > 0
      ? tr(`${formatPeso(r.amount)} before tax`, `${formatPeso(r.amount)} bago ang tax`)
      : tr('No tax expected', 'Walang inaasahang tax');

  const steps: string[] = [
    useTotal
      ? tr(
          `You earned ${formatPeso(basicEarned)} in basic salary this year.`,
          `Kumita ka ng ${formatPeso(basicEarned)} na basic salary ngayong taon.`,
        )
      : tr(
          `${formatPeso(monthly)} a month for ${monthsText} is ${formatPeso(basicEarned)} in basic salary.`,
          `Ang ${formatPeso(monthly)} kada buwan sa loob ng ${monthsText} ay ${formatPeso(basicEarned)} na basic salary.`,
        ),
    tr(
      `Divide that by 12 to get your 13th month pay: ${formatPeso(r.amount)}.`,
      `Hatiin iyon sa 12 at makukuha ang 13th month pay mo: ${formatPeso(r.amount)}.`,
    ),
    otherBonuses > 0
      ? tr(
          `Bonuses are tax-free up to ${formatPeso(TAX_FREE_LIMIT)} a year. After your other bonuses, ${formatPeso(limitLeft)} of that limit is left.`,
          `Walang tax ang mga bonus hanggang ${formatPeso(TAX_FREE_LIMIT)} kada taon. Dahil sa iba mong bonus, ${formatPeso(limitLeft)} na lang ang natitira.`,
        )
      : tr(
          `Bonuses are tax-free up to ${formatPeso(TAX_FREE_LIMIT)} a year.`,
          `Walang tax ang mga bonus hanggang ${formatPeso(TAX_FREE_LIMIT)} kada taon.`,
        ),
    r.taxableExcess === 0
      ? tr('Your 13th month fits within the limit, so it is not taxed.', 'Pasok sa limit ang 13th month mo, kaya walang tax.')
      : r.estimatedTax === 0
        ? tr(
            `The ${formatPeso(r.taxableExcess)} above the limit is taxable, but your yearly pay is low enough that no tax is expected.`,
            `Taxable ang ${formatPeso(r.taxableExcess)} na lampas sa limit, pero mababa ang kita mo sa taon kaya walang inaasahang tax.`,
          )
        : tr(
            `The ${formatPeso(r.taxableExcess)} above the limit is added to your taxable pay of about ${formatPeso(taxablePay)} for the year. The extra tax is about ${formatPeso(r.estimatedTax)}.`,
            `Ang ${formatPeso(r.taxableExcess)} na lampas sa limit ay idadagdag sa taxable pay mo na mga ${formatPeso(taxablePay)} sa taon. Mga ${formatPeso(r.estimatedTax)} ang dagdag na tax.`,
          ),
  ];

  const buildDoc = (): PayslipDoc => ({
    title: tr('13th month pay', '13th month pay'),
    subtitle: useTotal
      ? undefined
      : tr(`${formatPeso(monthly)} a month, ${monthsText} worked`, `${formatPeso(monthly)} kada buwan, ${monthsText} nagtrabaho`),
    headline: { label: receiveLabel, amount: r.netAmount },
    sections: [
      {
        title: tr('Basis', 'Pinagbatayan'),
        lines: [
          { label: basicLabel, amount: basicEarned },
          ...(otherBonuses > 0 ? [{ label: otherLabel, amount: otherBonuses }] : []),
        ],
      },
      {
        title: tr('Tax-free and taxable', 'Walang tax at may tax'),
        lines: [
          { label: taxFreeLabel, amount: r.exemptAmount },
          { label: taxableLabel, amount: r.taxableExcess },
        ],
        total: { label: amountLabel, amount: r.amount },
      },
      {
        title: tr('After tax', 'Pagkatapos ng tax'),
        lines: [
          { label: amountLabel, amount: r.amount },
          { label: taxLabel, amount: -r.estimatedTax },
        ],
        total: { label: receiveLabel, amount: r.netAmount },
      },
    ],
    notes: [
      deadlineText,
      noContributionsText,
      tr('Tax is an estimate. Your employer computes the final amount.', 'Tantiya lang ang tax. Ang employer mo ang magko-compute ng final na halaga.'),
    ],
  });

  const onSave = () => {
    setError('');
    try {
      saveEntry('thirteenth', buildDoc());
      setSaved(true);
    } catch {
      setError(tr('Could not save. Please try again.', 'Hindi na-save. Pakisubukan ulit.'));
    }
  };

  const onShare = async () => {
    setError('');
    try {
      await sharePayslip(buildDoc());
    } catch {
      setError(tr('Could not share the summary. Please try again.', 'Hindi na-share ang summary. Pakisubukan ulit.'));
    }
  };

  return (
    <Screen
      panel={
        <ResultPanel
          label={tr('13th month you receive', 'Matatanggap mong 13th month')}
          amount={r.netAmount}
          caption={caption}
          slices={[
            { key: 'net', label: receiveLabel, amount: r.netAmount },
            { key: 'tax', label: taxLabel, amount: r.estimatedTax },
          ]}
        />
      }>
      <Card>
        {useTotal ? (
          <MoneyField
            key="total"
            large
            label={basicLabel}
            value={total}
            onChange={(v) => update({ total: v })}
            hint={tr(
              'Leave out overtime, allowances and unpaid absences.',
              'Huwag isama ang overtime, allowance at absent na walang bayad.',
            )}
          />
        ) : (
          <>
            <MoneyField
              key="monthly"
              large
              label={tr('Monthly basic salary', 'Buwanang basic salary')}
              value={monthly}
              onChange={(v) => update({ monthly: v })}
            />
            <MonthStepper value={months} text={monthsText} onChange={(v) => update({ months: v })} />
          </>
        )}
        <Divider />
        <Toggle
          label={tr('Enter yearly total instead', 'Kabuuan sa taon ang ilagay')}
          hint={tr('Useful if your salary changed this year.', 'Mas tama kung nagbago ang sahod mo ngayong taon.')}
          value={useTotal}
          onChange={(v) => update({ useTotal: v })}
        />
      </Card>

      <Card>
        <ListRow
          icon="gift-outline"
          label={tr('Other bonuses', 'Ibang bonus')}
          value={otherBonuses > 0 ? formatPeso(otherBonuses) : tr('None', 'Wala')}
          onPress={() => setSheetOpen(true)}
        />
      </Card>

      {hasResult ? (
        <>
          <Card title={tr('How it was computed', 'Paano ito kinompute')}>
            {steps.map((step, i) => (
              <View key={i} style={styles.step}>
                <T style={styles.stepNumber}>{`${i + 1}.`}</T>
                <T style={styles.fill}>{step}</T>
              </View>
            ))}
          </Card>

          <Card title={tr('Breakdown', 'Detalye')}>
            <Row label={taxFreeLabel} amount={r.exemptAmount} />
            <Row label={taxableLabel} amount={r.taxableExcess} />
            <Divider />
            <Row label={amountLabel} amount={r.amount} />
            <Row label={taxLabel} amount={-r.estimatedTax} slice="tax" />
            <Divider />
            <Row label={receiveLabel} amount={r.netAmount} slice="net" strong />
          </Card>

          <Notice>{`${deadlineText} ${noContributionsText}`}</Notice>

          <View style={styles.actions}>
            {error ? <Notice>{error}</Notice> : null}
            <Button
              label={saved ? tr('Saved', 'Na-save na') : tr('Save', 'I-save')}
              icon={saved ? 'checkmark' : undefined}
              disabled={saved}
              onPress={onSave}
            />
            <Button variant="ghost" label={tr('Share summary', 'I-share ang summary')} onPress={onShare} />
          </View>
        </>
      ) : null}

      <Sheet
        visible={sheetOpen}
        title={tr('Other bonuses', 'Ibang bonus')}
        onClose={() => setSheetOpen(false)}>
        <MoneyField
          label={otherLabel}
          value={otherBonuses}
          onChange={(v) => update({ otherBonuses: v })}
          hint={tr(
            `Christmas, mid-year, performance and similar bonuses. They share one ${formatPeso(TAX_FREE_LIMIT)} tax-free limit with your 13th month.`,
            `Christmas, mid-year, performance at iba pang bonus. Iisa ang ${formatPeso(TAX_FREE_LIMIT)} na tax-free limit nila at ng 13th month mo.`,
          )}
        />
      </Sheet>
    </Screen>
  );
}

function MonthStepper({
  value,
  text,
  onChange,
}: {
  value: number;
  text: string;
  onChange: (value: number) => void;
}) {
  const t = useTheme();
  const tr = useTr();
  const stepButton = (icon: IconName, label: string, next: number) => {
    const disabled = next < 1 || next > 12;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(next)}
        style={[styles.stepButton, { backgroundColor: t.primarySoft, opacity: disabled ? 0.45 : 1 }]}>
        <Ionicons name={icon} size={22} color={t.primary} />
      </Pressable>
    );
  };
  return (
    <View style={styles.monthField}>
      <T variant="label">{tr('Months worked this year', 'Ilang buwan nagtrabaho ngayong taon')}</T>
      <View style={[styles.stepper, { backgroundColor: t.field }]}>
        {stepButton('remove', tr('One month less', 'Bawasan ng isang buwan'), value - 1)}
        <View style={styles.fill} accessibilityLiveRegion="polite">
          <T variant="heading" style={styles.center}>
            {text}
          </T>
        </View>
        {stepButton('add', tr('One month more', 'Dagdagan ng isang buwan'), value + 1)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  monthField: { gap: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.sm, padding: 3 },
  stepButton: { width: 56, height: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', gap: Spacing.sm },
  stepNumber: { width: 20, fontVariant: ['tabular-nums'] },
  actions: { gap: Spacing.md },
});
