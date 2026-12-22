import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SavedSkeleton, SKELETON_TIME } from '@/components/skeleton';
import { Button, Card, Divider, EmptyState, Notice, Row, Screen, Sheet, T, type IconName } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatPeso } from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { deleteEntry, listEntries, type HistoryEntry, type HistoryKind } from '@/lib/history';
import { sharePayslip } from '@/lib/payslip';
import { usePreferences, useTr, type Language } from '@/lib/preferences';

const KIND_ICONS: Record<HistoryKind, IconName> = {
  employee: 'wallet-outline',
  freelance: 'laptop-outline',
  thirteenth: 'gift-outline',
  payroll: 'people-outline',
};

// Written out by hand: Intl is not reliably complete on every Android JS engine.
const MONTHS: Record<Language, string[]> = {
  en: 'January February March April May June July August September October November December'.split(' '),
  fil: 'Enero Pebrero Marso Abril Mayo Hunyo Hulyo Agosto Setyembre Oktubre Nobyembre Disyembre'.split(' '),
};

const monthLabel = (date: Date, language: Language) => `${MONTHS[language][date.getMonth()]} ${date.getFullYear()}`;

function dayLabel(date: Date, language: Language, withYear = false): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const month = MONTHS[language][date.getMonth()].slice(0, 3);
  const day = `${month} ${date.getDate()}${withYear ? `, ${date.getFullYear()}` : ''}`;
  return `${day}, ${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
}

function groupByMonth(entries: HistoryEntry[], language: Language) {
  const groups: { label: string; entries: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const label = monthLabel(new Date(entry.createdAt), language);
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}

interface Saved {
  entries: HistoryEntry[];
  failed: boolean;
}

function load(): Saved {
  try {
    return { entries: listEntries(), failed: false };
  } catch {
    return { entries: [], failed: true };
  }
}

export default function HistoryScreen() {
  const tr = useTr();
  const { language } = usePreferences();
  const [saved, setSaved] = useState<Saved | null>(null);
  // Kept after closing so the sheet does not go blank while it slides away.
  const [selected, setSelected] = useState<HistoryEntry | null>(null);
  const [open, setOpen] = useState(false);

  // Read after the screen has opened, so a long list never holds up the tap.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => setSaved(load()), SKELETON_TIME);
      return () => clearTimeout(timer);
    }, []),
  );

  return (
    <Screen>
      {!saved ? (
        <SavedSkeleton />
      ) : saved.failed ? (
        <Notice>
          {tr(
            'Your saved results could not be opened. Close the app and try again.',
            'Hindi mabuksan ang mga na-save mo. Isara ang app at subukan ulit.'
          )}
        </Notice>
      ) : saved.entries.length === 0 ? (
        <EmptyState
          icon="bookmark-outline"
          title={tr('Nothing saved yet', 'Wala ka pang na-save')}
          message={tr(
            'Compute your pay, then tap Save. You will find it here, even without internet.',
            'Mag-compute ng sahod, tapos i-tap ang Save. Makikita mo rito kahit walang internet.'
          )}
        />
      ) : (
        groupByMonth(saved.entries, language).map((group) => (
          <Card key={group.label} title={group.label}>
            <View style={styles.list}>
              {group.entries.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  onPress={() => {
                    setSelected(entry);
                    setOpen(true);
                  }}
                />
              ))}
            </View>
          </Card>
        ))
      )}

      <Sheet visible={open} title={selected?.doc.title ?? ''} onClose={() => setOpen(false)}>
        {selected ? (
          <EntryDetail
            key={selected.id}
            entry={selected}
            onDeleted={() => {
              setOpen(false);
              setSaved(load());
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function EntryRow({ entry, onPress }: { entry: HistoryEntry; onPress: () => void }) {
  const t = useTheme();
  const { language } = usePreferences();
  const { title, headline } = entry.doc;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.entry}>
      <Ionicons name={KIND_ICONS[entry.kind]} size={22} color={t.primary} />
      <View style={styles.entryText}>
        <T numberOfLines={1}>{title}</T>
        <T variant="small">{dayLabel(new Date(entry.createdAt), language)}</T>
      </View>
      <T variant="heading" color={headline.amount < 0 ? t.negative : t.text} style={styles.amount}>
        {formatPeso(headline.amount)}
      </T>
    </Pressable>
  );
}

function EntryDetail({ entry, onDeleted }: { entry: HistoryEntry; onDeleted: () => void }) {
  const tr = useTr();
  const { language } = usePreferences();
  const [confirming, setConfirming] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<'share' | 'delete' | null>(null);
  const { doc } = entry;

  const share = async () => {
    setError(null);
    setSharing(true);
    try {
      await sharePayslip(doc);
    } catch {
      setError('share');
    }
    setSharing(false);
  };

  const remove = () => {
    try {
      deleteEntry(entry.id);
    } catch {
      setConfirming(false);
      setError('delete');
      return;
    }
    onDeleted();
  };

  const summary = (
    <>
      <View style={styles.tight}>
        {doc.subtitle ? <T variant="small">{doc.subtitle}</T> : null}
        <T variant="small">
          {tr('Saved', 'Na-save noong')} {dayLabel(new Date(entry.createdAt), language, true)}
        </T>
      </View>

      <View>
        <T variant="label">{doc.headline.label}</T>
        <T variant="big">{formatPeso(doc.headline.amount)}</T>
      </View>
    </>
  );

  // Replaces the details, so both answers are in view without scrolling.
  if (confirming) {
    return (
      <>
        {summary}
        <T>
          {tr(
            'Delete this from your phone? You cannot undo this.',
            'Buburahin ito sa phone mo? Hindi na ito maibabalik.'
          )}
        </T>
        <View style={styles.section}>
          <Button label={tr('Yes, delete', 'Oo, burahin')} icon="trash-outline" variant="danger" onPress={remove} />
          <Button label={tr('Keep it', 'Huwag burahin')} variant="ghost" onPress={() => setConfirming(false)} />
        </View>
      </>
    );
  }

  return (
    <>
      {summary}

      {doc.sections.map((section, i) => (
        <View key={i} style={styles.section}>
          <T variant="heading">{section.title}</T>
          {section.lines.map((line, j) => (
            <Row key={j} label={line.label} amount={line.amount} />
          ))}
          {section.total ? (
            <>
              <Divider />
              <Row label={section.total.label} amount={section.total.amount} strong />
            </>
          ) : null}
        </View>
      ))}

      {doc.notes.length > 0 ? (
        <View style={styles.tight}>
          {doc.notes.map((note, i) => (
            <T key={i} variant="small">
              {note}
            </T>
          ))}
        </View>
      ) : null}

      {error ? (
        <Notice>
          {error === 'share'
            ? tr('Could not share this. Please try again.', 'Hindi ma-share. Subukan ulit.')
            : tr('Could not delete this. Please try again.', 'Hindi mabura. Subukan ulit.')}
        </Notice>
      ) : null}

      <View style={styles.section}>
        <Button
          label={tr('Share', 'I-share')}
          icon="share-social-outline"
          variant="ghost"
          disabled={sharing}
          onPress={share}
        />
        <Button
          label={tr('Delete', 'Burahin')}
          icon="trash-outline"
          variant="danger"
          onPress={() => setConfirming(true)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.xs, marginVertical: -Spacing.xs },
  entry: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 56 },
  entryText: { flex: 1, minWidth: 0 },
  amount: { fontVariant: ['tabular-nums'] },
  section: { gap: Spacing.sm },
  tight: { gap: Spacing.xs },
});
