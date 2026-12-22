import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
  Segmented,
  Sheet,
  T,
  Toggle,
  type Slice,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { computeFreelancer, DEFAULT_RATES, formatPeso } from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { saveEntry } from '@/lib/history';
import { kv } from '@/lib/kv';
import { sharePayslip, type PayslipDoc } from '@/lib/payslip';
import { useTr } from '@/lib/preferences';

const DRAFT_KEY = 'draft.freelance';

const wholePeso = (n: number) => formatPeso(n).replace(/\.00$/, '');
const percent = (rate: number) => `${Number((rate * 100).toFixed(2))}%`;
const { eightPercent: EIGHT, osdRate, percentageTaxRate } = DEFAULT_RATES.incomeTax;
const EXEMPT = wholePeso(EIGHT.exemptAmount);
const LIMIT = wholePeso(EIGHT.grossReceiptsLimit);
const OSD = percent(osdRate);

interface Draft {
  basis: 'monthly' | 'annual';
  amount: number;
  deductionMethod: 'osd' | 'itemized';
  itemizedExpenses: number;
  vatRegistered: boolean;
  ownPagibig: boolean;
  pagibigAmount: number;
}

const amountOrZero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

function loadDraft(): Draft {
  let raw: Partial<Record<keyof Draft, unknown>> = {};
  try {
    raw = JSON.parse(kv.get(DRAFT_KEY) ?? '{}') ?? {};
  } catch {
    // Unreadable draft: start fresh.
  }
  return {
    basis: raw.basis === 'annual' ? 'annual' : 'monthly',
    amount: amountOrZero(raw.amount),
    deductionMethod: raw.deductionMethod === 'itemized' ? 'itemized' : 'osd',
    itemizedExpenses: amountOrZero(raw.itemizedExpenses),
    vatRegistered: raw.vatRegistered === true,
    ownPagibig: raw.ownPagibig === true,
    pagibigAmount: amountOrZero(raw.pagibigAmount),
  };
}

export default function FreelancerScreen() {
  const t = useTheme();
  const tr = useTr();
  const [draft, setDraft] = useState(loadDraft);
  const [sheet, setSheet] = useState<'expenses' | 'vat' | 'pagibig' | null>(null);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    },
    [],
  );

  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    setSaved(false);
    setError('');
    try {
      kv.set(DRAFT_KEY, JSON.stringify(next));
    } catch {
      // Losing the draft is fine; the calculator still works.
    }
  };

  const hasIncome = draft.amount > 0;
  const annualGrossReceipts = draft.basis === 'monthly' ? draft.amount * 12 : draft.amount;
  const r = computeFreelancer({
    annualGrossReceipts,
    deductionMethod: draft.deductionMethod,
    itemizedExpenses: draft.itemizedExpenses,
    vatRegistered: draft.vatRegistered,
    pagibigMonthlyOverride: draft.ownPagibig ? draft.pagibigAmount : undefined,
  });

  const eightWins = r.recommended === 'eightPercent';
  const eightAvailable = r.eightPercent.eligible;
  const monthlyTax = r.annualTax / 12;
  const contribution = (key: string) => r.monthlyContributions.find((l) => l.key === key)?.amount ?? 0;
  const taxLabel = tr('Tax', 'Buwis');
  const optionName = eightWins ? '8% option' : 'Graduated rates';

  const contributionRows = [
    { key: 'sss', label: 'SSS', amount: contribution('sss') },
    { key: 'philhealth', label: 'PhilHealth', amount: contribution('philhealth') },
    { key: 'pagibig', label: 'Pag-IBIG', amount: contribution('pagibig') },
  ] as const;
  const monthlyContributionTotal = r.annualContributions / 12;

  const slices: Slice[] = hasIncome
    ? [
        { key: 'net', label: tr('Yours', 'Sa iyo'), amount: r.monthlyNetIncome },
        ...contributionRows,
        { key: 'tax', label: taxLabel, amount: monthlyTax },
      ]
    : [];

  const caption = !hasIncome
    ? tr('Enter your income to see what you keep.', 'Ilagay ang kita mo para makita ang matitira.')
    : r.monthlyNetIncome < 0
      ? tr(
          'The minimum contributions are more than this income.',
          'Mas malaki ang minimum na contributions kaysa sa kitang ito.',
        )
      : tr(
          'After tax and contributions, before business expenses.',
          'Bawas na ang buwis at contributions, hindi pa ang gastos sa negosyo.',
        );

  const verdict = !eightAvailable
    ? tr('Graduated rates are your only option.', 'Graduated rates lang ang puwede sa iyo.')
    : r.savings === 0
      ? tr('Both options cost the same.', 'Pareho lang ang babayaran sa dalawa.')
      : eightWins
        ? tr(
            `The 8% option is cheaper by ${formatPeso(r.savings)} a year.`,
            `Mas mura ang 8% option nang ${formatPeso(r.savings)} kada taon.`,
          )
        : tr(
            `Graduated rates are cheaper by ${formatPeso(r.savings)} a year.`,
            `Mas mura ang graduated rates nang ${formatPeso(r.savings)} kada taon.`,
          );

  const unavailableReason = draft.vatRegistered
    ? tr(
        'You can’t use the 8% option because you are VAT-registered.',
        'Hindi mo magagamit ang 8% option dahil VAT-registered ka.',
      )
    : tr(
        `You can’t use the 8% option because you earn more than ${LIMIT} a year.`,
        `Hindi mo magagamit ang 8% option dahil lampas ${LIMIT} ang kita mo kada taon.`,
      );

  // Engine notes arrive in English. The two "not eligible" notes are the unavailableReason above.
  const translatedNotes: Record<string, string | null> = {
    'VAT-registered taxpayers cannot use the 8% option.': null,
    'Gross receipts above ₱3M are not eligible for the 8% option.': null,
    'VAT (12%) is not included in this estimate.': tr(
      'The 12% VAT is not included in this estimate.',
      'Hindi kasama ang 12% VAT sa estimate na ito.',
    ),
    'The 8% option must be chosen in your first quarterly return of the year.': eightAvailable
      ? tr(
          'To use the 8% option, choose it in your first quarterly tax return of the year.',
          'Para magamit ang 8% option, piliin ito sa unang quarterly tax return mo sa taon.',
        )
      : null,
  };
  const notes = [
    ...r.notes.map((n) => (n in translatedNotes ? translatedNotes[n] : n)).filter((n) => n !== null),
    tr(
      'This assumes you have no salary from an employer. If you do, your tax will be different.',
      'Para ito sa walang sahod mula sa employer. Kung may sahod ka rin, iba ang magiging buwis mo.',
    ),
  ];

  const incomeTaxLabel = 'Income tax';
  const percentageTaxLabel = `Percentage tax (${percent(percentageTaxRate)})`;
  const quarterlyLabel = tr('Tax per quarter', 'Buwis kada quarter');
  const totalPerMonth = tr('Total per month', 'Kabuuan kada buwan');
  const totalPerYear = tr('Total per year', 'Kabuuan kada taon');
  const chosen = eightWins ? r.eightPercent : r.graduated;
  const chosenTaxLines = [
    { label: incomeTaxLabel, amount: chosen.incomeTax },
    ...(chosen.percentageTax > 0 ? [{ label: percentageTaxLabel, amount: chosen.percentageTax }] : []),
  ];

  const netLabel = tr('Estimated net income per month', 'Tantiyang net na kita kada buwan');

  const doc: PayslipDoc = {
    title: tr('Freelance income summary', 'Buod ng kita sa freelance'),
    subtitle: tr(`Tax option: ${optionName}`, `Paraan ng buwis: ${optionName}`),
    headline: { label: netLabel, amount: r.monthlyNetIncome },
    sections: [
      {
        title: tr('Income', 'Kita'),
        lines: [
          { label: tr('Per month', 'Kada buwan'), amount: annualGrossReceipts / 12 },
          { label: tr('Per year', 'Kada taon'), amount: annualGrossReceipts },
        ],
      },
      {
        title: tr('Monthly contributions', 'Buwanang contributions'),
        lines: contributionRows.map(({ label, amount }) => ({ label, amount })),
        total: { label: totalPerMonth, amount: monthlyContributionTotal },
      },
      {
        title: tr('Tax for the year', 'Buwis sa buong taon'),
        lines: chosenTaxLines,
        total: { label: totalPerYear, amount: r.annualTax },
      },
      {
        title: tr('Quarterly tax', 'Buwis kada quarter'),
        lines: [{ label: quarterlyLabel, amount: r.quarterlyTax }],
      },
    ],
    notes: [caption, eightAvailable ? verdict : unavailableReason, ...notes],
  };

  const save = () => {
    setError('');
    try {
      saveEntry('freelance', doc);
      setSaved(true);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSaved(false), 2000);
    } catch {
      setError(tr('This could not be saved. Try again.', 'Hindi ito na-save. Subukan ulit.'));
    }
  };

  const share = async () => {
    setError('');
    setSharing(true);
    try {
      await sharePayslip(doc);
    } catch {
      setError(tr('The summary could not be shared. Try again.', 'Hindi na-share ang summary. Subukan ulit.'));
    }
    setSharing(false);
  };

  const closeSheet = () => setSheet(null);

  return (
    <Screen panel={<ResultPanel label={netLabel} amount={hasIncome ? r.monthlyNetIncome : 0} caption={caption} slices={slices} />}>
      <Card>
        <MoneyField
          large
          label={
            draft.basis === 'monthly'
              ? tr('Average income per month', 'Karaniwang kita kada buwan')
              : tr('Income for the year', 'Kita sa buong taon')
          }
          value={draft.amount}
          onChange={(amount) => change({ amount })}
          hint={tr('Everything clients paid you, before expenses.', 'Lahat ng bayad ng clients, bago ang gastos.')}
        />
        <Segmented
          value={draft.basis}
          onChange={(basis) => change({ basis })}
          options={[
            { value: 'monthly', label: tr('Monthly', 'Buwanan') },
            { value: 'annual', label: tr('Yearly', 'Taunan') },
          ]}
        />
      </Card>

      <View style={[styles.options, { backgroundColor: t.card }]}>
        <ListRow
          icon="receipt-outline"
          label={tr('Expenses', 'Gastos')}
          value={
            draft.deductionMethod === 'osd'
              ? `${OSD} standard`
              : draft.itemizedExpenses > 0
                ? formatPeso(draft.itemizedExpenses)
                : tr('None entered', 'Wala pa')
          }
          onPress={() => setSheet('expenses')}
        />
        <Divider />
        <ListRow
          icon="business-outline"
          label="VAT registration"
          value={draft.vatRegistered ? tr('Registered', 'Registered') : tr('Not registered', 'Hindi')}
          onPress={() => setSheet('vat')}
        />
        <Divider />
        <ListRow
          icon="home-outline"
          label="Pag-IBIG"
          value={draft.ownPagibig ? formatPeso(draft.pagibigAmount) : tr('Usual amount', 'Karaniwan')}
          onPress={() => setSheet('pagibig')}
        />
      </View>

      {hasIncome ? (
        <>
          <Card title={tr('Which tax option is cheaper?', 'Alin ang mas murang buwis?')}>
            <T variant="heading">{verdict}</T>
            {eightAvailable ? null : <T>{unavailableReason}</T>}
            <View style={styles.compare}>
              <TaxChoice
                name="8% option"
                winner={eightWins && r.savings > 0}
                amount={eightAvailable ? r.eightPercent.total : null}
                detail={
                  eightAvailable
                    ? tr(`8% of income above ${EXEMPT}`, `8% ng kitang lampas ${EXEMPT}`)
                    : undefined
                }
              />
              <TaxChoice
                name="Graduated rates"
                winner={!eightWins && r.savings > 0}
                amount={r.graduated.total}
                detail={
                  r.graduated.percentageTax > 0
                    ? tr(
                        `Includes ${formatPeso(r.graduated.percentageTax)} percentage tax`,
                        `Kasama ang ${formatPeso(r.graduated.percentageTax)} na percentage tax`,
                      )
                    : tr('Income tax only', 'Income tax lang')
                }
              />
            </View>
          </Card>

          <Card title={tr('Tax you pay', 'Buwis na babayaran')}>
            <View style={styles.rows}>
              {chosenTaxLines.map((l) => (
                <Row key={l.label} slice="tax" label={chosenTaxLines.length > 1 ? l.label : tr('Income tax per year', 'Income tax kada taon')} amount={l.amount} />
              ))}
              {chosenTaxLines.length > 1 ? <Row label={totalPerYear} amount={r.annualTax} /> : null}
            </View>
            <Divider />
            <Row label={quarterlyLabel} amount={r.quarterlyTax} strong />
          </Card>

          <Card title={tr('Monthly contributions', 'Buwanang contributions')}>
            <View style={styles.rows}>
              {contributionRows.map((l) => (
                <Row key={l.key} slice={l.key} label={l.label} amount={l.amount} />
              ))}
            </View>
            <Divider />
            <Row label={totalPerMonth} amount={monthlyContributionTotal} strong />
            <T variant="small">
              {tr(
                'You pay the full amount because no employer shares it.',
                'Ikaw ang magbabayad ng buo dahil walang employer na kahati.',
              )}
            </T>
          </Card>

          <Card title={tr('Good to know', 'Dapat malaman')}>
            {notes.map((n) => (
              <T key={n} color={t.textSecondary}>
                {n}
              </T>
            ))}
          </Card>

          <View style={styles.actions}>
            {error ? <Notice>{error}</Notice> : null}
            <Button
              label={saved ? tr('Saved', 'Na-save na') : tr('Save', 'I-save')}
              icon={saved ? 'checkmark' : undefined}
              onPress={save}
              disabled={saved}
            />
            <Button
              variant="ghost"
              label={tr('Share summary', 'I-share ang summary')}
              icon="share-outline"
              onPress={share}
              disabled={sharing}
            />
          </View>
        </>
      ) : null}

      <Sheet
        visible={sheet === 'expenses'}
        title={tr('Business expenses', 'Gastos sa negosyo')}
        onClose={closeSheet}>
        <Segmented
          value={draft.deductionMethod}
          onChange={(deductionMethod) => change({ deductionMethod })}
          options={[
            { value: 'osd', label: `${OSD} standard` },
            { value: 'itemized', label: 'Itemized' },
          ]}
        />
        {draft.deductionMethod === 'itemized' ? (
          <MoneyField
            label={tr('Expenses for the whole year', 'Gastos sa buong taon')}
            value={draft.itemizedExpenses}
            onChange={(itemizedExpenses) => change({ itemizedExpenses })}
            hint={tr('Keep receipts for everything you count here.', 'Itago ang resibo ng lahat ng isasama rito.')}
          />
        ) : (
          <T>
            {tr(
              `BIR lets you deduct ${OSD} of your income without showing receipts.`,
              `Puwedeng ibawas ang ${OSD} ng kita mo sa BIR kahit walang resibo.`,
            )}
          </T>
        )}
        <T variant="small">
          {tr(
            'This only affects graduated rates. The 8% option does not deduct expenses.',
            'Para lang ito sa graduated rates. Walang bawas na gastos sa 8% option.',
          )}
        </T>
      </Sheet>

      <Sheet visible={sheet === 'vat'} title="VAT registration" onClose={closeSheet}>
        <Toggle
          label={tr('I am VAT-registered', 'VAT-registered ako')}
          value={draft.vatRegistered}
          onChange={(vatRegistered) => change({ vatRegistered })}
        />
        <T variant="small">
          {tr(
            'Check your BIR Certificate of Registration (Form 2303) if you are not sure. VAT-registered taxpayers cannot use the 8% option.',
            'Tingnan ang BIR Certificate of Registration (Form 2303) mo kung hindi ka sigurado. Hindi puwede ang 8% option sa VAT-registered.',
          )}
        </T>
      </Sheet>

      <Sheet
        visible={sheet === 'pagibig'}
        title="Pag-IBIG contribution"
        onClose={closeSheet}>
        <Segmented
          value={draft.ownPagibig ? 'own' : 'usual'}
          onChange={(v) => change({ ownPagibig: v === 'own' })}
          options={[
            { value: 'usual', label: tr('Usual amount', 'Karaniwan') },
            { value: 'own', label: tr('My own amount', 'Sariling halaga') },
          ]}
        />
        {draft.ownPagibig ? (
          <MoneyField
            label={tr('Amount per month', 'Halaga kada buwan')}
            value={draft.pagibigAmount}
            onChange={(pagibigAmount) => change({ pagibigAmount })}
          />
        ) : (
          <T>
            {tr(
              'We compute it from your income, including the share an employer would normally pay.',
              'Kinukuwenta ito mula sa kita mo, kasama ang parteng karaniwang sagot ng employer.',
            )}
          </T>
        )}
      </Sheet>
    </Screen>
  );
}

/** One side of the comparison. A null amount means the option cannot be used. */
function TaxChoice({
  name,
  amount,
  detail,
  winner,
}: {
  name: string;
  amount: number | null;
  detail?: string;
  winner: boolean;
}) {
  const t = useTheme();
  const tr = useTr();
  return (
    <View
      style={[
        styles.choice,
        { borderColor: winner ? t.primary : t.border, backgroundColor: winner ? t.primarySoft : t.card },
      ]}>
      <T variant="label" color={t.text}>
        {name}
      </T>
      {amount === null ? (
        <T color={t.textSecondary}>{tr('Not available', 'Hindi puwede')}</T>
      ) : (
        <>
          <T variant="heading" style={styles.choiceAmount}>
            {formatPeso(amount)}
          </T>
          <T variant="small">{tr('a year', 'kada taon')}</T>
        </>
      )}
      {detail ? <T variant="small">{detail}</T> : null}
      {winner ? (
        <T variant="label" color={t.primary}>
          {tr('Cheaper', 'Mas mura')}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  options: { borderRadius: Radius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  compare: { flexDirection: 'row', gap: Spacing.sm },
  choice: { flex: 1, minWidth: 0, borderWidth: 1.5, borderRadius: Radius.sm, padding: Spacing.md, gap: Spacing.xs },
  choiceAmount: { fontVariant: ['tabular-nums'] },
  rows: { gap: Spacing.sm },
  actions: { gap: Spacing.md },
});
