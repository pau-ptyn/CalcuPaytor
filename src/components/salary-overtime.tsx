import { useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import { Button, Divider, ListRow, NumberField, Row, Sheet, T, Toggle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { computeEmployeePay, round2, type DayType, type EmployeeInput, type PremiumEntry } from '@/engine';
import { useTr } from '@/lib/preferences';

type Tr = ReturnType<typeof useTr>;
type DayKind = 'ordinary' | 'special' | 'regularHoliday' | 'doubleHoliday';

const REST_DAY: Record<DayKind, DayType> = {
  ordinary: 'restDay',
  special: 'specialRestDay',
  regularHoliday: 'regularHolidayRestDay',
  doubleHoliday: 'doubleHolidayRestDay',
};

/** Split a day type into the kind of day and whether it fell on a rest day. */
function splitDayType(dayType: DayType): { kind: DayKind; restDay: boolean } {
  const rest = (Object.keys(REST_DAY) as DayKind[]).find((k) => REST_DAY[k] === dayType);
  return rest ? { kind: rest, restDay: true } : { kind: dayType as DayKind, restDay: false };
}

function dayKinds(tr: Tr): { value: DayKind; label: string }[] {
  return [
    { value: 'ordinary', label: tr('Not a holiday', 'Hindi holiday') },
    { value: 'regularHoliday', label: tr('Regular holiday', 'Regular holiday') },
    { value: 'special', label: tr('Special non-working day', 'Special non-working day') },
    { value: 'doubleHoliday', label: tr('Two holidays in one day', 'Dalawang holiday sa isang araw') },
  ];
}

function dayTypeLabel(dayType: DayType, tr: Tr): string {
  const { kind, restDay } = splitDayType(dayType);
  if (kind === 'ordinary') return restDay ? tr('Rest day', 'Rest day') : tr('Normal workday', 'Karaniwang araw');
  const label = dayKinds(tr).find((k) => k.value === kind)!.label;
  return restDay ? tr(`${label} on a rest day`, `${label} na rest day`) : label;
}

const paidHours = (p: PremiumEntry) => (p.dayType === 'ordinary' ? 0 : p.hours) + p.overtimeHours + p.nightDiffHours;

/** What this one entry adds to the pay, before contributions and tax. */
function entryPay(input: EmployeeInput, entry: PremiumEntry): number {
  const base = { ...input, unworkedRegularHolidays: 0 };
  return round2(
    computeEmployeePay({ ...base, premiums: [entry] }).gross - computeEmployeePay({ ...base, premiums: [] }).gross,
  );
}

export function OvertimeSheet({
  visible,
  input,
  onChange,
  onClose,
}: {
  visible: boolean;
  input: EmployeeInput;
  onChange: (patch: Partial<EmployeeInput>) => void;
  onClose: () => void;
}) {
  const tr = useTr();
  const { premiums } = input;
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const update = (index: number, patch: Partial<PremiumEntry>) =>
    onChange({ premiums: premiums.map((p, i) => (i === index ? { ...p, ...patch } : p)) });

  const close = () => {
    // Entries without hours pay nothing, so do not leave them behind.
    onChange({ premiums: premiums.filter((p) => paidHours(p) > 0) });
    setOpenIndex(null);
    onClose();
  };

  return (
    <Sheet visible={visible} title={tr('Overtime and holidays', 'Overtime at holiday')} onClose={close}>
      {premiums.length === 0 ? (
        <T variant="small">
          {tr(
            'Add each kind of day you worked extra: overtime, night shift, rest day or holiday.',
            'Idagdag ang bawat klase ng araw na may extra kang trabaho: overtime, night shift, rest day o holiday.',
          )}
        </T>
      ) : null}

      {premiums.map((p, i) => {
        if (i !== openIndex) {
          return (
            <View key={i} style={{ gap: Spacing.sm }}>
              <ListRow label={dayTypeLabel(p.dayType, tr)} value={tr('Edit', 'Baguhin')} onPress={() => setOpenIndex(i)} />
              <Row label={tr('Adds to your pay', 'Dagdag sa sahod')} amount={entryPay(input, p)} />
              <Divider />
            </View>
          );
        }
        const { kind, restDay } = splitDayType(p.dayType);
        const setDay = (nextKind: DayKind, nextRest: boolean) =>
          update(i, { dayType: nextRest ? REST_DAY[nextKind] : nextKind });
        return (
          <View key={i} style={{ gap: Spacing.lg }}>
            <View style={{ gap: Spacing.sm }}>
              <T variant="label">{tr('What kind of day was it?', 'Anong klaseng araw ito?')}</T>
              <Chips value={kind} options={dayKinds(tr)} onChange={(k) => setDay(k, restDay)} />
            </View>
            <Toggle
              label={tr('It was my rest day', 'Rest day ko ito')}
              value={restDay}
              onChange={(v) => setDay(kind, v)}
            />
            {p.dayType !== 'ordinary' ? (
              <NumberField
                label={tr('Hours worked, up to 8', 'Oras na pumasok, hanggang 8')}
                value={p.hours}
                onChange={(v) => update(i, { hours: Math.min(v, 8) })}
              />
            ) : null}
            <NumberField
              label={tr('Overtime hours, beyond 8', 'Oras ng overtime, lampas sa 8')}
              value={p.overtimeHours}
              onChange={(v) => update(i, { overtimeHours: v })}
            />
            <NumberField
              label={tr('Night hours, 10 pm to 6 am', 'Oras sa gabi, 10 pm hanggang 6 am')}
              value={p.nightDiffHours}
              onChange={(v) => update(i, { nightDiffHours: v })}
            />
            <Row label={tr('Adds to your pay', 'Dagdag sa sahod')} amount={entryPay(input, p)} strong />
            {input.payBasis === 'monthly' && kind !== 'ordinary' ? (
              <T variant="small">
                {tr(
                  'Your monthly salary already covers the holiday itself, so only the extra is added.',
                  'Kasama na sa buwanang sahod mo ang mismong holiday, kaya ang dagdag lang ang idinadagdag dito.',
                )}
              </T>
            ) : null}
            <Button
              variant="danger"
              label={tr('Remove this day', 'Alisin ang araw na ito')}
              onPress={() => {
                onChange({ premiums: premiums.filter((_, idx) => idx !== i) });
                setOpenIndex(null);
              }}
            />
            <Divider />
          </View>
        );
      })}

      <Button
        variant="ghost"
        icon="add"
        label={premiums.length ? tr('Add another day', 'Magdagdag pa ng araw') : tr('Add a day', 'Magdagdag ng araw')}
        onPress={() => {
          const kept = premiums.filter((p) => paidHours(p) > 0);
          onChange({ premiums: [...kept, { dayType: 'ordinary', hours: 8, overtimeHours: 0, nightDiffHours: 0 }] });
          setOpenIndex(kept.length);
        }}
      />

      {input.payBasis === 'daily' ? (
        <NumberField
          label={tr('Regular holidays you did not work', 'Regular holiday na hindi ka pumasok')}
          value={input.unworkedRegularHolidays}
          onChange={(v) => onChange({ unworkedRegularHolidays: v })}
          hint={tr('You are still paid your daily rate for these.', 'Bayad ka pa rin ng daily rate mo sa mga araw na ito.')}
        />
      ) : null}
    </Sheet>
  );
}
