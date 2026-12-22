import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  EmptyState,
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
  computePayroll,
  emptyEmployeeInput,
  formatPeso,
  sum,
  type EmployeeInput,
  type PayBasis,
  type PayPeriod,
} from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { saveEntry } from '@/lib/history';
import { kv } from '@/lib/kv';
import { sharePayslip, type PayslipDoc } from '@/lib/payslip';
import { useTr } from '@/lib/preferences';

const KEY = 'draft.payroll';

type PayrollPeriod = Exclude<PayPeriod, 'daily'>;

interface Employee {
  id: string;
  name: string;
  payBasis: PayBasis;
  rate: number;
  isMinimumWageEarner: boolean;
  overtimeHours: number;
  absences: number;
  lateMinutes: number;
  loan: number;
}

interface Draft {
  period: PayrollPeriod;
  employees: Employee[];
}

// Time plus a random part, so ids never clash with employees saved before a restart.
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const blankEmployee = (): Employee => ({
  id: newId(),
  name: '',
  payBasis: 'monthly',
  rate: 0,
  isMinimumWageEarner: false,
  overtimeHours: 0,
  absences: 0,
  lateMinutes: 0,
  loan: 0,
});

const isBlank = (e: Employee) => !e.name.trim() && e.rate === 0;

const amountOf = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

/** Rebuilds every field, so a corrupt or outdated draft cannot crash the screen. */
function loadDraft(): Draft {
  const draft: Draft = { period: 'semiMonthly', employees: [] };
  try {
    const raw = JSON.parse(kv.get(KEY) ?? '{}');
    if (raw?.period === 'monthly' || raw?.period === 'weekly') draft.period = raw.period;
    if (Array.isArray(raw?.employees)) {
      const seen = new Set<string>();
      for (const e of raw.employees) {
        if (!e || typeof e !== 'object') continue;
        const id = typeof e.id === 'string' && e.id && !seen.has(e.id) ? e.id : newId();
        seen.add(id);
        const employee: Employee = {
          id,
          name: typeof e.name === 'string' ? e.name : '',
          payBasis: e.payBasis === 'daily' ? 'daily' : 'monthly',
          rate: amountOf(e.rate),
          isMinimumWageEarner: e.isMinimumWageEarner === true,
          overtimeHours: amountOf(e.overtimeHours),
          absences: amountOf(e.absences),
          lateMinutes: amountOf(e.lateMinutes),
          loan: amountOf(e.loan),
        };
        if (!isBlank(employee)) draft.employees.push(employee);
      }
    }
  } catch {
    // Unreadable draft: start with an empty list.
  }
  return draft;
}

function toInput(e: Employee, period: PayrollPeriod): EmployeeInput {
  return emptyEmployeeInput({
    period,
    payBasis: e.payBasis,
    rate: e.rate,
    isMinimumWageEarner: e.isMinimumWageEarner,
    absences: e.absences,
    lateMinutes: e.lateMinutes,
    premiums: e.overtimeHours
      ? [{ dayType: 'ordinary', hours: 0, overtimeHours: e.overtimeHours, nightDiffHours: 0 }]
      : [],
    loans: e.loan ? [{ label: 'Loan', amount: e.loan }] : [],
  });
}

export default function PayrollScreen() {
  const t = useTheme();
  const tr = useTr();
  const [draft, setDraft] = useState(loadDraft);
  // The id stays set while the sheet slides away, so its content does not vanish mid-animation.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      kv.set(KEY, JSON.stringify(draft));
    } catch {
      // Storage is full or unavailable: the screen still works for this session.
    }
  }, [draft]);

  const { period, employees } = draft;
  const nameOf = (e: Employee) =>
    e.name.trim() || `${tr('Employee', 'Empleyado')} ${employees.findIndex((x) => x.id === e.id) + 1}`;

  const paid = employees.filter((e) => e.rate > 0);
  const payroll = computePayroll(paid.map((e) => ({ id: e.id, name: nameOf(e), input: toInput(e, period) })));
  const { rows, totals } = payroll;
  const resultOf = (id: string) => rows.find((r) => r.id === id)?.result;

  /** Employee plus employer share. SSS includes the employer's EC. */
  const remit = (...keys: string[]) =>
    sum(
      rows.flatMap(({ result }) =>
        [...result.deductions, ...result.employerShare].filter((l) => keys.includes(l.key)).map((l) => l.amount),
      ),
    );
  const sss = remit('sss', 'ec');
  const philhealth = remit('philhealth');
  const pagibig = remit('pagibig');
  const contributions = sum([sss, philhealth, pagibig]);
  const loans = sum(paid.map((e) => e.loan));
  const shortRows = rows.filter((r) => r.result.netPay < 0);

  const editing = employees.find((e) => e.id === editingId);
  const editingResult = editing ? resultOf(editing.id) : undefined;

  const openSheet = (id: string) => {
    setEditingId(id);
    setConfirmingDelete(false);
    setSheetOpen(true);
  };
  const addEmployee = () => {
    const employee = blankEmployee();
    setDraft((d) => ({ ...d, employees: [...d.employees, employee] }));
    openSheet(employee.id);
  };
  const closeSheet = () => {
    setSheetOpen(false);
    // Added by mistake and left empty: do not keep it.
    setDraft((d) => ({ ...d, employees: d.employees.filter((e) => !isBlank(e)) }));
  };
  const patch = (changes: Partial<Employee>) =>
    setDraft((d) => ({
      ...d,
      employees: d.employees.map((e) => (e.id === editingId ? { ...e, ...changes } : e)),
    }));
  const removeEditing = () => {
    setSheetOpen(false);
    setDraft((d) => ({ ...d, employees: d.employees.filter((e) => e.id !== editingId) }));
  };

  const periodText = {
    monthly: tr('One month', 'Isang buwan'),
    semiMonthly: tr('One cutoff (15/30)', 'Isang cutoff (15/30)'),
    weekly: tr('One week', 'Isang linggo'),
  }[period];
  const countText =
    paid.length === 1 ? tr('1 employee', '1 empleyado') : tr(`${paid.length} employees`, `${paid.length} empleyado`);

  const label = {
    cost: tr('Total payroll cost', 'Kabuuang gastos sa payroll'),
    net: tr('Net pay', 'Net pay'),
    release: tr('Net pay to release', 'Net pay na ibibigay'),
    contributions: tr('Contributions to remit', 'Contributions na ire-remit'),
    tax: tr('Tax to remit', 'Tax na ire-remit'),
    loans: tr('Loan deductions', 'Kaltas sa loan'),
  };

  const buildDoc = (): PayslipDoc => ({
    title: tr('Payroll summary', 'Buod ng payroll'),
    subtitle: `${periodText}, ${countText}`,
    headline: { label: label.cost, amount: totals.employerCost },
    sections: [
      {
        title: label.net,
        lines: rows.map((r) => ({ label: r.name, amount: r.result.netPay })),
        total: { label: label.release, amount: totals.netPay },
      },
      {
        title: tr('Contributions, employee plus employer', 'Contributions, empleyado at employer'),
        lines: [
          { label: 'SSS', amount: sss },
          { label: 'PhilHealth', amount: philhealth },
          { label: 'Pag-IBIG', amount: pagibig },
        ],
        total: { label: label.contributions, amount: contributions },
      },
      {
        title: tr('Tax and other deductions', 'Tax at iba pang kaltas'),
        lines: [
          { label: label.tax, amount: totals.withholdingTax },
          ...(loans > 0 ? [{ label: label.loans, amount: loans }] : []),
        ],
      },
    ],
    notes: [
      tr(
        'Withholding tax is an estimate. The actual tax is settled at year-end.',
        'Estimate lang ang withholding tax. Sa katapusan ng taon malalaman ang aktuwal na tax.',
      ),
    ],
  });

  const save = () => {
    setError('');
    try {
      saveEntry('payroll', buildDoc());
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError(tr('Could not save. Please try again.', 'Hindi na-save. Pakisubukan ulit.'));
    }
  };
  const share = async () => {
    setError('');
    try {
      await sharePayslip(buildDoc());
    } catch {
      setError(tr('Could not share. Please try again.', 'Hindi na-share. Pakisubukan ulit.'));
    }
  };

  return (
    <>
      <Screen
        panel={
          <ResultPanel
            label={label.cost}
            amount={totals.employerCost}
            caption={
              paid.length > 0
                ? `${periodText}, ${countText}`
                : employees.length > 0
                  ? tr('Enter a salary to see the cost', 'Ilagay ang sahod para makita ang gastos')
                  : tr('Add an employee to see the cost', 'Magdagdag ng empleyado para makita ang gastos')
            }
            slices={[
              { key: 'net', label: label.net, amount: totals.netPay },
              { key: 'sss', label: 'SSS', amount: sss },
              { key: 'philhealth', label: 'PhilHealth', amount: philhealth },
              { key: 'pagibig', label: 'Pag-IBIG', amount: pagibig },
              { key: 'tax', label: 'Tax', amount: totals.withholdingTax },
              { key: 'other', label: tr('Loans', 'Loan'), amount: loans },
            ]}
          />
        }>
        {employees.length === 0 ? (
          <View>
            <EmptyState
              icon="people-outline"
              title={tr('No employees yet', 'Wala pang empleyado')}
              message={tr(
                'Add each person you pay. Their details stay on this phone.',
                'Idagdag ang bawat taong pinapasahod mo. Dito lang sa phone mo naka-save ang detalye nila.',
              )}
            />
            <Button icon="add" label={tr('Add employee', 'Magdagdag ng empleyado')} onPress={addEmployee} />
          </View>
        ) : (
          <>
            <Segmented
              label={tr('Pay period', 'Kada kailan ang sahod')}
              value={period}
              onChange={(next) => setDraft((d) => ({ ...d, period: next }))}
              options={[
                { value: 'semiMonthly', label: tr('Twice a month', 'Kinsenas') },
                { value: 'monthly', label: tr('Monthly', 'Buwanan') },
                { value: 'weekly', label: tr('Weekly', 'Lingguhan') },
              ]}
            />

            <Card title={tr('Employees', 'Mga empleyado')}>
              <View style={{ gap: Spacing.xs }}>
                {employees.map((e, i) => {
                  const result = resultOf(e.id);
                  return (
                    <View key={e.id} style={{ gap: Spacing.xs }}>
                      {i > 0 ? <Divider /> : null}
                      <ListRow
                        label={nameOf(e)}
                        value={result ? formatPeso(result.netPay) : tr('Add salary', 'Ilagay ang sahod')}
                        onPress={() => openSheet(e.id)}
                      />
                    </View>
                  );
                })}
              </View>
              <Button
                icon="add"
                variant="ghost"
                label={tr('Add employee', 'Magdagdag ng empleyado')}
                onPress={addEmployee}
              />
            </Card>

            {shortRows.length > 0 ? (
              <Notice>
                {tr(
                  `Deductions are higher than pay for ${shortRows.map((r) => r.name).join(', ')}. The totals below include that shortfall.`,
                  `Mas malaki ang kaltas kaysa sahod ni ${shortRows.map((r) => r.name).join(', ')}. Kasama ang kulang na iyon sa mga total sa ibaba.`,
                )}
              </Notice>
            ) : null}

            {paid.length > 0 ? (
              <>
                <Card title={tr('Where the money goes', 'Saan mapupunta ang pera')}>
                  <Row slice="net" label={label.release} amount={totals.netPay} strong />
                  <Divider />
                  <View style={{ gap: Spacing.sm }}>
                    <Row slice="sss" label="SSS" amount={sss} />
                    <Row slice="philhealth" label="PhilHealth" amount={philhealth} />
                    <Row slice="pagibig" label="Pag-IBIG" amount={pagibig} />
                    <Row label={label.contributions} amount={contributions} strong />
                    <T variant="small">
                      {tr(
                        `${formatPeso(totals.employeeContributions)} from employees, ${formatPeso(totals.employerShare)} from you.`,
                        `${formatPeso(totals.employeeContributions)} galing sa empleyado, ${formatPeso(totals.employerShare)} galing sa iyo.`,
                      )}
                      {period === 'monthly'
                        ? ''
                        : tr(
                            ' This covers one pay period only.',
                            ' Para sa isang sahuran lang ito.',
                          )}
                    </T>
                  </View>
                  <Divider />
                  <Row slice="tax" label={label.tax} amount={totals.withholdingTax} strong />
                  {loans > 0 ? <Row slice="other" label={label.loans} amount={loans} /> : null}
                </Card>

                <View style={{ gap: Spacing.md }}>
                  <Button
                    label={saved ? tr('Saved', 'Na-save na') : tr('Save', 'I-save')}
                    icon={saved ? 'checkmark' : undefined}
                    disabled={saved}
                    onPress={save}
                  />
                  <Button
                    variant="ghost"
                    icon="share-outline"
                    label={tr('Share summary', 'I-share ang buod')}
                    onPress={share}
                  />
                  {error ? <Notice>{error}</Notice> : null}
                </View>
              </>
            ) : null}
          </>
        )}
      </Screen>

      <Sheet
        visible={sheetOpen}
        title={editing ? nameOf(editing) : tr('Employee', 'Empleyado')}
        onClose={closeSheet}>
        {editing ? (
          // Keyed so the number fields never show text typed for someone else.
          <View key={editing.id} style={{ gap: Spacing.lg }}>
            <View
              style={{ backgroundColor: t.primarySoft, borderRadius: Radius.sm, padding: Spacing.md }}
              accessibilityLiveRegion="polite">
              <Row label={label.net} amount={editingResult?.netPay ?? 0} strong />
              <T variant="small">{periodText}</T>
            </View>
            {editingResult && editingResult.netPay < 0 ? (
              <Notice>
                {tr('Deductions are higher than pay.', 'Mas malaki ang kaltas kaysa sahod.')}
              </Notice>
            ) : null}

            <TextField
              label={tr('Name', 'Pangalan')}
              value={editing.name}
              placeholder={tr('Juan Dela Cruz', 'Juan Dela Cruz')}
              onChange={(name) => patch({ name })}
            />
            <Segmented
              label={tr('Salary basis', 'Uri ng sahod')}
              value={editing.payBasis}
              onChange={(payBasis) => patch({ payBasis })}
              options={[
                { value: 'monthly', label: tr('Monthly salary', 'Buwanang sahod') },
                { value: 'daily', label: tr('Daily rate', 'Arawan') },
              ]}
            />
            <MoneyField
              large
              label={
                editing.payBasis === 'monthly'
                  ? tr('Monthly salary', 'Sahod kada buwan')
                  : tr('Daily rate', 'Sahod kada araw')
              }
              value={editing.rate}
              onChange={(rate) => patch({ rate })}
              hint={
                editing.payBasis === 'daily'
                  ? tr(
                      'Uses the average work days in the period (261 a year). Enter days not worked as absences.',
                      'Average na araw ng pasok ang gamit (261 kada taon). Ilagay sa absences ang mga araw na hindi pumasok.',
                    )
                  : undefined
              }
            />
            <Toggle
              label={tr('Minimum wage earner', 'Minimum wage earner')}
              hint={tr('No tax on basic pay and overtime', 'Walang tax sa basic pay at overtime')}
              value={editing.isMinimumWageEarner}
              onChange={(isMinimumWageEarner) => patch({ isMinimumWageEarner })}
            />

            <Divider />
            <T variant="heading">{tr('This pay period', 'Ngayong sahuran')}</T>
            <View style={{ flexDirection: 'row', gap: Spacing.md }}>
              <View style={{ flex: 1 }}>
                <NumberField
                  label={tr('Overtime', 'Overtime')}
                  suffix={tr('hours', 'oras')}
                  value={editing.overtimeHours}
                  onChange={(overtimeHours) => patch({ overtimeHours })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <NumberField
                  label={tr('Absences', 'Absences')}
                  suffix={tr('days', 'araw')}
                  value={editing.absences}
                  onChange={(absences) => patch({ absences })}
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: Spacing.md }}>
              <View style={{ flex: 1 }}>
                <NumberField
                  label={tr('Lates', 'Late')}
                  suffix="min"
                  value={editing.lateMinutes}
                  onChange={(lateMinutes) => patch({ lateMinutes })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <MoneyField
                  label={tr('Loan deduction', 'Kaltas sa loan')}
                  value={editing.loan}
                  onChange={(loan) => patch({ loan })}
                />
              </View>
            </View>

            {confirmingDelete ? (
              // Same height as the button it replaces, so nothing jumps under the thumb.
              <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="ghost"
                    label={tr('Keep', 'Huwag')}
                    onPress={() => setConfirmingDelete(false)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button variant="danger" label={tr('Yes, delete', 'Oo, burahin')} onPress={removeEditing} />
                </View>
              </View>
            ) : (
              <Button
                variant="danger"
                icon="trash-outline"
                label={tr('Delete employee', 'Burahin ang empleyado')}
                onPress={() => setConfirmingDelete(true)}
              />
            )}
          </View>
        ) : null}
      </Sheet>
    </>
  );
}
