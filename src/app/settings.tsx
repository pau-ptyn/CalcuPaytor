import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, useNavigation } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { roles } from '@/components/role-options';
import { Button, Card, Divider, ListRow, Notice, Screen, Segmented, Sheet, T } from '@/components/ui';
import { SliceColors, Spacing, type SliceKey } from '@/constants/theme';
import { DEFAULT_RATES, formatPeso } from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { clearEntries } from '@/lib/history';
import { kv } from '@/lib/kv';
import { usePreferences, useTr, type Appearance, type Language } from '@/lib/preferences';

const DRAFT_KEYS = ['draft.employee', 'draft.freelance', 'draft.thirteenth', 'draft.payroll'];

const percent = (rate: number) => `${Number((rate * 100).toFixed(2))}%`;
const peso = (amount: number) => formatPeso(amount).replace(/\.00$/, '');

type Tr = ReturnType<typeof useTr>;

/** Plain-word summary of the rates the engine uses. Every number comes from the rates file. */
function describeRates(tr: Tr): { slice: SliceKey; name: string; text: string; source: string }[] {
  const { sss, philhealth, pagibig, incomeTax } = DEFAULT_RATES;
  const taxed = incomeTax.annualBrackets.filter((b) => b.rate > 0);
  const [first, last] = [taxed[0], taxed[taxed.length - 1]];
  const half = percent(philhealth.rate / 2);
  return [
    {
      slice: 'sss',
      name: 'SSS',
      text: tr(
        `You pay ${percent(sss.employeeRate)} of your monthly salary credit and your employer pays ${percent(sss.employerRate)}. The credit goes from ${peso(sss.minMsc)} to ${peso(sss.maxMsc)}.`,
        `${percent(sss.employeeRate)} ng monthly salary credit ang bayad mo at ${percent(sss.employerRate)} ang sa employer. Mula ${peso(sss.minMsc)} hanggang ${peso(sss.maxMsc)} ang salary credit.`,
      ),
      source: sss.source,
    },
    {
      slice: 'philhealth',
      name: 'PhilHealth',
      text: tr(
        `You pay ${half} of your basic pay and your employer pays ${half}. Pay below ${peso(philhealth.floor)} counts as ${peso(philhealth.floor)}, and pay above ${peso(philhealth.ceiling)} is not counted.`,
        `${half} ng basic pay ang bayad mo at ${half} ang sa employer. Kapag mas mababa sa ${peso(philhealth.floor)} ang sahod, ${peso(philhealth.floor)} ang gagamitin. Hindi na kasama ang lampas sa ${peso(philhealth.ceiling)}.`,
      ),
      source: philhealth.source,
    },
    {
      slice: 'pagibig',
      name: 'Pag-IBIG',
      text: tr(
        `You pay ${percent(pagibig.employeeRate)} of your pay, up to ${peso(pagibig.maxFundSalary * pagibig.employeeRate)} a month. If you earn ${peso(pagibig.lowIncomeThreshold)} or less, you pay ${percent(pagibig.employeeRateLow)}.`,
        `${percent(pagibig.employeeRate)} ng sahod ang bayad mo, hanggang ${peso(pagibig.maxFundSalary * pagibig.employeeRate)} kada buwan. Kung ${peso(pagibig.lowIncomeThreshold)} pababa ang sahod, ${percent(pagibig.employeeRateLow)} lang.`,
      ),
      source: pagibig.source,
    },
    {
      slice: 'tax',
      name: tr('Income tax', 'Income tax'),
      text: tr(
        `No tax on the first ${peso(first.over)} of taxable income in a year. Above that, the rate rises from ${percent(first.rate)} to ${percent(last.rate)}.`,
        `Walang tax sa unang ${peso(first.over)} ng taxable income sa isang taon. Sa lampas doon, ${percent(first.rate)} hanggang ${percent(last.rate)} ang tax.`,
      ),
      source: incomeTax.source,
    },
  ];
}

export default function SettingsScreen() {
  const tr = useTr();
  const t = useTheme();
  const navigation = useNavigation();
  const { language, appearance, role, update } = usePreferences();
  const [choosingRole, setChoosingRole] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deletion, setDeletion] = useState<'idle' | 'done' | 'failed'>('idle');

  const asOf = new Date(DEFAULT_RATES.asOf).toLocaleDateString(language === 'fil' ? 'fil-PH' : 'en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

  const deleteAll = () => {
    try {
      clearEntries();
      DRAFT_KEYS.forEach((key) => kv.remove(key));
      // The calculators behind this screen still hold the old inputs and would save them again,
      // so swap in fresh ones. This screen keeps its own route, so it stays open.
      const state = navigation.getState();
      const current = state?.routes[state.index];
      if (state && current) {
        // The router needs the complete state; a route without a key is created anew.
        navigation.reset({ ...state, index: 1, routes: [{ name: '(tabs)' }, current] } as never);
      }
      setDeletion('done');
    } catch {
      setDeletion('failed');
    }
    setConfirming(false);
  };

  return (
    <Screen>
      <Card>
        <Segmented<Language>
          label={tr('Language', 'Wika')}
          value={language}
          options={[
            { value: 'en', label: 'English' },
            { value: 'fil', label: 'Filipino' },
          ]}
          onChange={(value) => update({ language: value })}
        />
        <Segmented<Appearance>
          label={tr('Appearance', 'Itsura')}
          value={appearance}
          options={[
            { value: 'system', label: tr('System', 'System') },
            { value: 'light', label: tr('Light', 'Light') },
            { value: 'dark', label: tr('Dark', 'Dark') },
          ]}
          onChange={(value) => update({ appearance: value })}
        />
        <Divider />
        <ListRow
          icon="briefcase-outline"
          label={tr('Your work', 'Trabaho mo')}
          value={roles(tr).find((r) => r.value === role)?.label}
          onPress={() => setChoosingRole(true)}
        />
      </Card>

      <Card title={tr('Rates used', 'Mga rate na ginagamit')}>
        {DEFAULT_RATES.verified ? (
          <T>
            {tr(
              `Rates as of ${asOf}, checked against the official schedules.`,
              `Mga rate noong ${asOf}, na-check na sa opisyal na schedule.`,
            )}
          </T>
        ) : (
          <Notice>
            {tr(
              `Rates as of ${asOf}. Not yet verified against the official schedules, so treat results as estimates.`,
              `Mga rate noong ${asOf}. Hindi pa verified sa opisyal na schedule, kaya estimate lang ang resulta.`,
            )}
          </Notice>
        )}
        {describeRates(tr).map((rate, i) => (
          <View key={rate.slice} style={{ gap: Spacing.lg }}>
            {i > 0 ? <Divider /> : null}
            <View style={{ gap: Spacing.xs }}>
              <View style={styles.rateName}>
                <View style={[styles.swatch, { backgroundColor: SliceColors[rate.slice] }]} />
                <T variant="heading">{rate.name}</T>
              </View>
              <T>{rate.text}</T>
              <T variant="small">{tr(`Source: ${rate.source}`, `Pinagkunan: ${rate.source}`)}</T>
            </View>
          </View>
        ))}
      </Card>

      <Card title={tr('Your data', 'Data mo')}>
        <View style={styles.privacy}>
          <Ionicons name="lock-closed-outline" size={22} color={t.primary} />
          <T style={{ flex: 1 }}>
            {tr(
              'Everything you enter stays on this phone. There is no account, and nothing leaves the app unless you share it.',
              'Nasa phone mo lang ang lahat ng nilalagay mo. Walang account, at walang lalabas sa app maliban kung i-share mo.',
            )}
          </T>
        </View>
        <Divider />
        <ListRow
          icon="trash-outline"
          label={tr('Delete all my data', 'Burahin lahat ng data ko')}
          onPress={() => {
            setDeletion('idle');
            setConfirming(true);
          }}
        />
        {deletion === 'done' ? (
          <View accessibilityLiveRegion="polite">
            <T variant="label">{tr('Your data was deleted.', 'Nabura na ang data mo.')}</T>
          </View>
        ) : null}
        {deletion === 'failed' ? (
          <Notice>
            {tr(
              'Some data could not be deleted. Please try again.',
              'May data na hindi nabura. Pakisubukan ulit.',
            )}
          </Notice>
        ) : null}
      </Card>

      <Card>
        <ListRow icon="document-text-outline" label="Terms and conditions" onPress={() => router.push('/terms')} />
      </Card>

      <T variant="small" style={{ textAlign: 'center' }}>
        {`CalcuPaytor ${Constants.expoConfig?.version ?? ''}`.trim()}
      </T>

      <Sheet
        visible={choosingRole}
        title={tr('Your work', 'Trabaho mo')}
        onClose={() => setChoosingRole(false)}>
        <T>
          {tr(
            'This decides which calculator opens first the next time you open the app.',
            'Ito ang magpapasya kung aling calculator ang unang bubukas sa susunod na buksan mo ang app.',
          )}
        </T>
        {roles(tr).map(({ value, picture, label, hint }) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === role }}
            onPress={() => update({ role: value })}
            style={styles.role}>
            <Image source={picture} fadeDuration={0} accessible={false} style={styles.picture} />
            <View style={{ flex: 1 }}>
              <T>{label}</T>
              <T variant="small">{hint}</T>
            </View>
            <Ionicons
              name={value === role ? 'radio-button-on' : 'radio-button-off'}
              size={24}
              color={value === role ? t.primary : t.textSecondary}
            />
          </Pressable>
        ))}
      </Sheet>

      <Sheet
        visible={confirming}
        title={tr('Delete all my data?', 'Burahin lahat ng data mo?')}
        onClose={() => setConfirming(false)}
        doneLabel={tr('Cancel', 'Kanselahin')}>
        <T>
          {tr(
            'This removes every saved computation and everything typed in the calculators. You cannot undo this. Your language and appearance stay the same.',
            'Mabubura ang lahat ng na-save na computation at lahat ng nilagay sa mga calculator. Hindi na ito maibabalik. Hindi magbabago ang wika at itsura.',
          )}
        </T>
        <Button
          variant="danger"
          icon="trash-outline"
          label={tr('Delete everything', 'Burahin lahat')}
          onPress={deleteAll}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rateName: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  picture: { width: 40, height: 40 },
  role: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  privacy: { flexDirection: 'row', gap: Spacing.md },
});
