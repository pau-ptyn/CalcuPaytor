import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chips } from '@/components/chips';
import { buildPayslipDoc, deductionSlice, PayBreakdown, periodLabel } from '@/components/pay-breakdown';
import { OvertimeSheet } from '@/components/salary-overtime';
import {
  Button,
  Card,
  Divider,
  ListRow,
  MoneyField,
  Notice,
  NumberField,
  ResultPanel,
  Row,
  Screen,
  Segmented,
  Sheet,
  T,
  TextField,
  Toggle,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  computeEmployeePay,
  DEFAULT_RATES,
  formatPeso,
  periodsPerYear,
  sum,
  type EmployeeInput,
  type WorkDaysFactor,
} from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { saveEntry } from '@/lib/history';
import { sharePayslip } from '@/lib/payslip';
import { useTr } from '@/lib/preferences';
import { loadSalaryDraft, saveSalaryDraft } from '@/lib/salary-draft';

type SheetName = 'schedule' | 'overtime' | 'absences' | 'allowances' | 'loans';

/** One full-width choice with an explanation, for options too long for Segmented. */
function Choice({
  label,
  hint,
  selected,
  onPress,
}: {
  label: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        padding: Spacing.md,
        borderRadius: Radius.md,
        borderWidth: 1.5,
        borderColor: selected ? t.primary : t.border,
        backgroundColor: selected ? t.primarySoft : 'transparent',
      }}>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? t.primary : t.textSecondary}
      />
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        <T variant="small">{hint}</T>
      </View>
    </Pressable>
  );
}

export default function SalaryScreen() {
  const tr = useTr();
  const [input, setInput] = useState<EmployeeInput>(loadSalaryDraft);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<EmployeeInput>) => setInput((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    const timer = setTimeout(() => saveSalaryDraft(input), 250);
    return () => clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  const daily = input.payBasis === 'daily';
  const ready = input.rate > 0;
  const result = computeEmployeePay(input);
  // One-off items would be multiplied by every payday of the year, so leave them out.
  const { annual } = computeEmployeePay({
    ...input,
    daysWorked: undefined,
    absences: 0,
    lateMinutes: 0,
    premiums: [],
    unworkedRegularHolidays: 0,
    bonus: 0,
    benefitsReceivedYtd: 0,
    loans: [],
  });

  const deduction = (key: string) => result.deductions.find((l) => l.key === key)?.amount ?? 0;
  const loanTotal = sum(result.deductions.filter((l) => deductionSlice(l.key) === 'other').map((l) => l.amount));
  const allowanceTotal = input.taxableAllowances + input.nonTaxableAllowances + input.bonus;
  const none = tr('None', 'Wala');

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const days = (n: number) => tr(plural(n, 'day', 'days'), `${n} araw`);

  const schedules: { value: WorkDaysFactor; label: string; hint: string }[] = [
    {
      value: 261,
      label: tr('5 days a week', '5 araw kada linggo'),
      hint: tr('2 rest days a week, 261 paid days a year', '2 rest day kada linggo, 261 na bayad na araw sa isang taon'),
    },
    {
      value: 313,
      label: tr('6 days a week', '6 araw kada linggo'),
      hint: tr('1 rest day a week, 313 paid days a year', '1 rest day kada linggo, 313 na bayad na araw sa isang taon'),
    },
    {
      value: 365,
      label: tr('Every day is paid', 'Bayad ang bawat araw'),
      hint: tr('Rest days are paid too, 365 days a year', 'Kasama pati rest day, 365 na araw sa isang taon'),
    },
  ];
  const usualDays = Math.round((input.workDaysFactor / periodsPerYear(input.period, input.workDaysFactor)) * 10) / 10;

  const scheduleValue = !daily
    ? schedules.find((s) => s.value === input.workDaysFactor)?.label
    : input.daysWorked !== undefined
      ? days(input.daysWorked)
      : tr(`Usual, ${usualDays}`, `Karaniwan, ${usualDays}`);

  const extraEntries = input.premiums.length + (daily && input.unworkedRegularHolidays > 0 ? 1 : 0);
  const absenceParts = [
    input.absences > 0 ? days(input.absences) : null,
    input.lateMinutes > 0 ? `${input.lateMinutes} min late` : null,
  ].filter(Boolean);

  const save = () => {
    setError(null);
    try {
      saveEntry('employee', buildPayslipDoc(result, input.isMinimumWageEarner, tr));
      setSaved(true);
    } catch {
      setError(tr('Could not save this payslip. Please try again.', 'Hindi na-save ang payslip. Subukan ulit.'));
    }
  };

  const share = async () => {
    setError(null);
    setSharing(true);
    try {
      await sharePayslip(buildPayslipDoc(result, input.isMinimumWageEarner, tr));
    } catch {
      setError(tr('Could not share this payslip. Please try again.', 'Hindi na-share ang payslip. Subukan ulit.'));
    }
    setSharing(false);
  };

  const closeLoans = () => {
    update({ loans: input.loans.filter((l) => l.amount > 0) });
    setSheet(null);
  };
  const updateLoan = (index: number, patch: Partial<EmployeeInput['loans'][number]>) =>
    update({ loans: input.loans.map((l, i) => (i === index ? { ...l, ...patch } : l)) });

  return (
    <>
      <Screen
        panel={
          <ResultPanel
            label={tr('Take-home pay', 'Maiuuwing sahod')}
            amount={ready ? result.netPay : 0}
            slices={
              ready
                ? [
                    { key: 'net', label: tr('Yours', 'Sa iyo'), amount: result.netPay },
                    { key: 'sss', label: 'SSS', amount: deduction('sss') },
                    { key: 'philhealth', label: 'PhilHealth', amount: deduction('philhealth') },
                    { key: 'pagibig', label: 'Pag-IBIG', amount: deduction('pagibig') },
                    { key: 'tax', label: 'Tax', amount: deduction('tax') },
                    { key: 'other', label: tr('Loans', 'Loan'), amount: loanTotal },
                  ]
                : []
            }
            caption={
              ready && result.netPay < 0
                ? tr(
                    'Your deductions are bigger than your pay. Check your loans and absences.',
                    'Mas malaki ang kaltas kaysa sa sahod. I-check ang loan at absent mo.',
                  )
                : ready
                ? `${tr('From', 'Mula sa')} ${formatPeso(result.gross)} gross pay ${periodLabel(result.period, tr)}`
                : daily
                  ? tr('Enter your daily rate to see your pay.', 'Ilagay ang daily rate mo para makita ang sahod.')
                  : tr('Enter your monthly salary to see your pay.', 'Ilagay ang buwanang sahod mo para makita ang maiuuwi.')
            }
          />
        }>
        <Card>
          <Segmented
            value={input.payBasis}
            onChange={(payBasis) => update({ payBasis })}
            options={[
              { value: 'monthly', label: tr('Monthly salary', 'Buwanang sahod') },
              { value: 'daily', label: 'Daily rate' },
            ]}
          />
          <MoneyField
            large
            label={
              daily
                ? tr('Your pay for one day', 'Sahod mo sa isang araw')
                : tr('Your basic salary for one month', 'Basic salary mo sa isang buwan')
            }
            value={input.rate}
            onChange={(rate) => update({ rate })}
          />
          <Segmented
            label={tr('How often you get paid', 'Gaano kadalas ang sahod')}
            value={input.period}
            onChange={(period) => update({ period, daysWorked: undefined })}
            options={[
              { value: 'monthly', label: tr('Monthly', 'Buwanan') },
              { value: 'semiMonthly', label: tr('15/30', 'Kinsenas') },
              { value: 'weekly', label: 'Weekly' },
              { value: 'daily', label: tr('Daily', 'Arawan') },
            ]}
          />
        </Card>

        <Card title={tr('For this payday', 'Para sa sahod na ito')}>
          <View style={{ gap: Spacing.xs, marginVertical: -Spacing.sm }}>
            <ListRow
              icon="calendar-outline"
              label={daily ? tr('Days worked', 'Araw ng pasok') : tr('Work schedule', 'Schedule')}
              value={scheduleValue}
              onPress={() => setSheet('schedule')}
            />
            <Divider />
            <ListRow
              icon="time-outline"
              label={tr('Overtime and holidays', 'Overtime at holiday')}
              value={extraEntries ? tr(plural(extraEntries, 'entry', 'entries'), `${extraEntries} entry`) : none}
              onPress={() => setSheet('overtime')}
            />
            <Divider />
            <ListRow
              icon="remove-circle-outline"
              label={tr('Absences and lates', 'Absent at late')}
              value={absenceParts.length ? absenceParts.join(', ') : none}
              onPress={() => setSheet('absences')}
            />
            <Divider />
            <ListRow
              icon="gift-outline"
              label={tr('Allowances and bonus', 'Allowance at bonus')}
              value={allowanceTotal > 0 ? formatPeso(allowanceTotal) : none}
              onPress={() => setSheet('allowances')}
            />
            <Divider />
            <ListRow
              icon="card-outline"
              label={tr('Loans and other deductions', 'Loan at ibang kaltas')}
              value={loanTotal > 0 ? formatPeso(loanTotal) : none}
              onPress={() => setSheet('loans')}
            />
            <Divider />
            <Toggle
              label={tr('I earn minimum wage', 'Minimum wage ako')}
              hint={tr('Your basic, overtime and holiday pay are tax-free.', 'Walang tax ang basic, overtime at holiday pay mo.')}
              value={input.isMinimumWageEarner}
              onChange={(isMinimumWageEarner) => update({ isMinimumWageEarner })}
            />
          </View>
        </Card>

        {ready ? (
          <>
            <PayBreakdown result={result} annual={annual} minimumWage={input.isMinimumWageEarner} />
            <View style={{ gap: Spacing.md }}>
              {error ? <Notice>{error}</Notice> : null}
              <Button
                label={saved ? tr('Saved', 'Na-save na') : tr('Save', 'I-save')}
                icon={saved ? 'checkmark' : undefined}
                disabled={saved}
                onPress={save}
              />
              <Button
                variant="ghost"
                label={tr('Share payslip', 'I-share ang payslip')}
                disabled={sharing}
                onPress={share}
              />
            </View>
          </>
        ) : null}
      </Screen>

      <Sheet
        visible={sheet === 'schedule'}
        title={daily ? tr('Days worked', 'Araw ng pasok') : tr('Work schedule', 'Schedule')}
        onClose={() => setSheet(null)}>
        {daily ? (
          <NumberField
            label={tr('Days you worked this payday', 'Ilang araw kang pumasok')}
            value={input.daysWorked ?? 0}
            onChange={(v) => update({ daysWorked: v || undefined })}
            hint={tr(
              `Leave blank to use the usual ${usualDays}. Do not count rest days or holidays you worked, add those under overtime and holidays.`,
              `Iwanang blangko para gamitin ang karaniwang ${usualDays}. Huwag isama ang rest day o holiday na pinasukan mo, ilagay iyon sa overtime at holiday.`,
            )}
          />
        ) : null}
        <View style={{ gap: Spacing.sm }}>
          <T variant="label">{tr('Your usual week', 'Karaniwang linggo mo')}</T>
          {schedules.map((s) => (
            <Choice
              key={s.value}
              label={s.label}
              hint={s.hint}
              selected={s.value === input.workDaysFactor}
              onPress={() => update({ workDaysFactor: s.value })}
            />
          ))}
        </View>
        <T variant="small">
          {daily
            ? tr(
                'This is used to estimate your monthly pay, which sets your SSS, PhilHealth and Pag-IBIG.',
                'Ginagamit ito para tantiyahin ang buwanang sahod mo, na basehan ng SSS, PhilHealth at Pag-IBIG.',
              )
            : tr(
                'Your yearly salary is divided by the paid days to get your daily rate. Overtime, holidays and absences are based on it. Not sure? Ask your HR which one they use.',
                'Hinahati ang sahod mo sa isang taon sa bilang ng bayad na araw para makuha ang daily rate. Dito nakabase ang overtime, holiday at absent. Hindi sigurado? Tanungin ang HR ninyo.',
              )}
        </T>
        {ready ? (
          <Row
            label={daily ? tr('Estimated monthly pay', 'Tantiyang buwanang sahod') : tr('Your daily rate', 'Daily rate mo')}
            amount={daily ? result.monthlyEquivalent : result.dailyRate}
            strong
          />
        ) : null}
      </Sheet>

      <OvertimeSheet visible={sheet === 'overtime'} input={input} onChange={update} onClose={() => setSheet(null)} />

      <Sheet
        visible={sheet === 'absences'}
        title={tr('Absences and lates', 'Absent at late')}
        onClose={() => setSheet(null)}>
        <NumberField
          label={tr('Unpaid days absent', 'Araw na absent na walang bayad')}
          value={input.absences}
          onChange={(absences) => update({ absences })}
          hint={
            daily
              ? tr(
                  'Leave blank if you already entered the exact days you worked.',
                  'Iwanang blangko kung nailagay mo na ang eksaktong araw ng pasok.',
                )
              : tr('Do not count paid leave.', 'Huwag isama ang paid leave.')
          }
        />
        <NumberField
          label={tr('Minutes late or undertime', 'Minutong late o undertime')}
          value={input.lateMinutes}
          onChange={(lateMinutes) => update({ lateMinutes })}
          hint={tr('Total for this payday.', 'Kabuuan para sa sahod na ito.')}
        />
      </Sheet>

      <Sheet
        visible={sheet === 'allowances'}
        title={tr('Allowances and bonus', 'Allowance at bonus')}
        onClose={() => setSheet(null)}>
        <MoneyField
          label={tr('Tax-free allowances', 'Allowance na walang tax')}
          value={input.nonTaxableAllowances}
          onChange={(nonTaxableAllowances) => update({ nonTaxableAllowances })}
          hint={tr(
            'Small benefits within BIR limits, such as rice, uniform or laundry.',
            'Maliliit na benepisyo na pasok sa limit ng BIR, gaya ng bigas, uniform o laundry.',
          )}
        />
        <MoneyField
          label={tr('Taxable allowances', 'Allowance na may tax')}
          value={input.taxableAllowances}
          onChange={(taxableAllowances) => update({ taxableAllowances })}
          hint={tr('Other fixed allowances on your payslip.', 'Iba pang allowance na nasa payslip mo.')}
        />
        <MoneyField
          label={tr('13th month or bonus in this pay', '13th month o bonus sa sahod na ito')}
          value={input.bonus}
          onChange={(bonus) => update({ bonus })}
        />
        {input.bonus > 0 ? (
          <MoneyField
            label={tr('Bonuses you already got this year', 'Bonus na natanggap mo na ngayong taon')}
            value={input.benefitsReceivedYtd}
            onChange={(benefitsReceivedYtd) => update({ benefitsReceivedYtd })}
            hint={tr(
              `Only the yearly total above ${formatPeso(DEFAULT_RATES.incomeTax.benefitsExemptionCap)} is taxed.`,
              `Ang lampas lang sa ${formatPeso(DEFAULT_RATES.incomeTax.benefitsExemptionCap)} sa isang taon ang may tax.`,
            )}
          />
        ) : null}
      </Sheet>

      <Sheet
        visible={sheet === 'loans'}
        title={tr('Loans and other deductions', 'Loan at ibang kaltas')}
        onClose={closeLoans}>
        {input.loans.map((loan, i) => (
          <View key={i} style={{ gap: Spacing.md }}>
            <TextField
              label={tr('Name', 'Pangalan')}
              value={loan.label}
              placeholder={tr('Example: company loan', 'Halimbawa: company loan')}
              onChange={(label) => updateLoan(i, { label })}
            />
            <MoneyField
              label={tr('Amount taken from this pay', 'Kaltas sa sahod na ito')}
              value={loan.amount}
              onChange={(amount) => updateLoan(i, { amount })}
            />
            <Button
              variant="danger"
              label={tr('Remove', 'Alisin')}
              onPress={() => update({ loans: input.loans.filter((_, idx) => idx !== i) })}
            />
            <Divider />
          </View>
        ))}
        <View style={{ gap: Spacing.sm }}>
          <T variant="label">{tr('Add a deduction', 'Magdagdag ng kaltas')}</T>
          <Chips
            value=""
            options={[
              { value: 'SSS loan', label: 'SSS loan' },
              { value: 'Pag-IBIG loan', label: 'Pag-IBIG loan' },
              { value: 'Cash advance', label: 'Cash advance' },
              { value: 'other', label: tr('Other', 'Iba pa') },
            ]}
            onChange={(v) => update({ loans: [...input.loans, { label: v === 'other' ? '' : v, amount: 0 }] })}
          />
        </View>
      </Sheet>
    </>
  );
}
