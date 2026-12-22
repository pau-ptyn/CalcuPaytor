import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, MaxContentWidth, Radius, SliceColors, Spacing, type SliceKey } from '@/constants/theme';
import { formatPeso, type Line } from '@/engine';
import { useTheme } from '@/hooks/use-theme';
import { useTr } from '@/lib/preferences';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Scrolling screen body. `panel` stays pinned above the scroll area (use it for ResultPanel). */
export function Screen({ children, panel }: { children: ReactNode; panel?: ReactNode }) {
  const t = useTheme();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      style={{ flex: 1, backgroundColor: t.background }}>
      {panel}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function T({
  children,
  variant = 'body',
  color,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: 'title' | 'heading' | 'body' | 'label' | 'small' | 'big';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const t = useTheme();
  const fallback = variant === 'label' || variant === 'small' ? t.textSecondary : t.text;
  return (
    <Text numberOfLines={numberOfLines} style={[textStyles[variant], { color: color ?? fallback }, style]}>
      {children}
    </Text>
  );
}

export interface Slice {
  key: SliceKey;
  label: string;
  amount: number;
}

/** The blended blue area under the header. Pin it with <Screen panel={...}>. */
export function Panel({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: t.panel, backgroundImage: t.panelGradient }]}>
      <View style={styles.panelInner}>{children}</View>
    </View>
  );
}

/**
 * The signature element: the answer, plus a bar showing where each peso went.
 * Pin it with <Screen panel={...}>. Slices of 0 are hidden.
 */
export function ResultPanel({
  label,
  amount,
  caption,
  slices = [],
}: {
  label: string;
  amount: number;
  caption?: string;
  slices?: Slice[];
}) {
  const t = useTheme();
  const shown = slices.filter((s) => s.amount > 0);
  return (
    <Panel>
      <T variant="label" color={t.panelMuted}>
        {label}
      </T>
      <Text
        accessibilityLiveRegion="polite"
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[textStyles.big, { color: t.panelText }]}>
        {formatPeso(amount)}
      </Text>
      {shown.length > 0 ? (
        <>
          <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {shown.map((s) => (
              <View
                key={s.key}
                style={{ flexGrow: s.amount, flexBasis: 0, minWidth: 4, backgroundColor: SliceColors[s.key] }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {shown.map((s) => (
              <View key={s.key} style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: SliceColors[s.key] }]} />
                <T variant="small" color={t.panelText}>
                  {s.label}
                </T>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {caption ? (
        <T variant="small" color={t.panelMuted}>
          {caption}
        </T>
      ) : null}
    </Panel>
  );
}

/** White group of related controls or rows. */
export function Card({ children, title }: { children: ReactNode; title?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: Spacing.sm }}>
      {title ? <T variant="heading">{title}</T> : null}
      <View style={[styles.card, { backgroundColor: t.card }]}>{children}</View>
    </View>
  );
}

/** Longest whole number a field accepts, so a slip of the finger cannot overflow the screen. */
const MAX_WHOLE_DIGITS = 9;

/** Keeps digits and one decimal point: "1,2a3.456" becomes "123.45". */
function cleanDigits(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dot = cleaned.indexOf('.');
  const whole = (dot < 0 ? cleaned : cleaned.slice(0, dot)).replace(/^0+(?=\d)/, '').slice(0, MAX_WHOLE_DIGITS);
  return dot < 0 ? whole : `${whole || '0'}.${cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
}

function groupDigits(raw: string): string {
  const [whole, cents] = cleanDigits(raw).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return cents === undefined ? grouped : `${grouped}.${cents}`;
}

const parseDigits = (text: string) => Number(text.replace(/,/g, '')) || 0;

interface FieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
  prefix?: string;
  suffix?: string;
  /** Oversized, for the one main amount on a screen. */
  large?: boolean;
}

export function MoneyField({ label, value, onChange, hint, prefix = '₱', suffix, large }: FieldProps) {
  const t = useTheme();
  const [text, setText] = useState(value ? groupDigits(String(value)) : '');
  const [focused, setFocused] = useState(false);
  // Keep what the user typed ("12.") unless the value was changed from outside.
  const shown = parseDigits(text) === value ? text : value ? groupDigits(String(value)) : '';
  const font = large ? styles.inputLarge : styles.input;
  return (
    <View style={styles.field}>
      <T variant="label">{label}</T>
      <View style={[styles.inputWrap, { borderColor: focused ? t.primary : t.border, backgroundColor: t.field }]}>
        {prefix ? <Text style={[font, styles.affix, { color: t.textSecondary }]}>{prefix}</Text> : null}
        {/* No selectTextOnFocus: on Android it can select the text after the first key, which the next key then replaces. */}
        <TextInput
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={t.textSecondary}
          style={[font, styles.inputBox, { color: t.text }]}
          value={shown}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setText(groupDigits(shown));
          }}
          onChangeText={(raw) => {
            // Commas are added on blur, so the text is not rewritten under the cursor.
            const next = cleanDigits(raw);
            setText(next);
            onChange(parseDigits(next));
          }}
        />
        {suffix ? <T color={t.textSecondary}>{suffix}</T> : null}
      </View>
      {hint ? <T variant="small">{hint}</T> : null}
    </View>
  );
}

export function NumberField(props: Omit<FieldProps, 'prefix'>) {
  return <MoneyField {...props} prefix="" />;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const t = useTheme();
  return (
    <View style={styles.field}>
      <T variant="label">{label}</T>
      <View style={[styles.inputWrap, { borderColor: t.border, backgroundColor: t.field }]}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={t.textSecondary}
          style={[styles.input, styles.inputBox, { color: t.text }]}
        />
      </View>
    </View>
  );
}

/** 2 to 4 short options. Use Chips for more. */
export function Segmented<V extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: V;
  options: { value: V; label: string }[];
  onChange: (value: V) => void;
}) {
  const t = useTheme();
  return (
    <View style={styles.field}>
      {label ? <T variant="label">{label}</T> : null}
      <View style={[styles.segment, { backgroundColor: t.field }]}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(o.value)}
              style={[styles.segmentItem, active && { backgroundColor: t.primary }]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: active ? Fonts.bold : Fonts.medium,
                  fontSize: 14,
                  textAlign: 'center',
                  color: active ? t.primaryText : t.text,
                }}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Toggle({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  hint?: string;
}) {
  const t = useTheme();
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {hint ? <T variant="small">{hint}</T> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: t.primary, false: t.border }}
        thumbColor="#FFFFFF"
        {...Platform.select({ web: { activeThumbColor: "#FFFFFF" } as object, default: {} })}
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
}) {
  const t = useTheme();
  const bg = variant === 'primary' ? t.primary : variant === 'ghost' ? t.primarySoft : 'transparent';
  const fg = variant === 'primary' ? t.primaryText : variant === 'ghost' ? t.primary : t.negative;
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        styles.button,
        variant === 'primary' ? { backgroundImage: t.buttonGradient } : null,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}>
      {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <Text style={{ fontFamily: Fonts.bold, fontSize: 16, color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** Tappable row that shows its current value and opens a Sheet. */
export function ListRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon?: IconName;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.listRow}>
      {icon ? <Ionicons name={icon} size={22} color={t.primary} /> : null}
      <T style={{ flex: 1 }}>{label}</T>
      {value ? (
        <T color={t.textSecondary} numberOfLines={2} style={{ maxWidth: '52%', textAlign: 'right' }}>
          {value}
        </T>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={t.textSecondary} />
    </Pressable>
  );
}

/** Slide-up sheet for secondary inputs. Android back and tapping outside close it. */
export function Sheet({
  visible,
  title,
  onClose,
  doneLabel,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Text of the closing button. Defaults to "Done". */
  doneLabel?: string;
  children: ReactNode;
}) {
  const t = useTheme();
  const tr = useTr();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.scrim }}>
        <Pressable
          accessibilityLabel={tr('Close', 'Isara')}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View style={[styles.sheet, { backgroundColor: t.card, paddingBottom: insets.bottom + Spacing.lg }]}>
          <T variant="title">{title}</T>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1, marginHorizontal: -Spacing.lg }}
            contentContainerStyle={{ gap: Spacing.lg, paddingHorizontal: Spacing.lg }}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <Button label={doneLabel ?? tr('Done', 'Tapos na')} onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Row({
  label,
  amount,
  strong,
  slice,
}: {
  label: string;
  amount: number;
  strong?: boolean;
  slice?: SliceKey;
}) {
  const t = useTheme();
  const variant = strong ? 'heading' : 'body';
  return (
    <View style={styles.row}>
      {slice ? <View style={[styles.swatch, { backgroundColor: SliceColors[slice] }]} /> : null}
      <T variant={variant} style={{ flex: 1 }}>
        {label}
      </T>
      <T variant={variant} color={amount < 0 ? t.negative : t.text} style={{ fontVariant: ['tabular-nums'] }}>
        {formatPeso(amount)}
      </T>
    </View>
  );
}

export function Lines({ lines }: { lines: Line[] }) {
  return (
    <View style={{ gap: Spacing.sm }}>
      {lines.map((l) => (
        <Row key={l.key} label={l.label} amount={l.amount} />
      ))}
    </View>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border }} />;
}

export function Notice({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: t.warningSoft }]}>
      <T variant="small" color={t.warningText}>
        {children}
      </T>
    </View>
  );
}

export function EmptyState({ icon, title, message }: { icon: IconName; title: string; message: string }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={40} color={t.primary} />
      <T variant="heading">{title}</T>
      <T color={t.textSecondary} style={{ textAlign: 'center' }}>
        {message}
      </T>
    </View>
  );
}

const textStyles = StyleSheet.create({
  title: { fontFamily: Fonts.bold, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: Fonts.regular, fontSize: 13, lineHeight: 18 },
  big: { fontFamily: Fonts.heavy, fontSize: 42, lineHeight: 50, fontVariant: ['tabular-nums'] },
});

const styles = StyleSheet.create({
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.xl },
  panel: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  panelInner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.xs },
  bar: { flexDirection: 'row', height: 14, gap: 2, borderRadius: 4, overflow: 'hidden', marginTop: Spacing.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.md, rowGap: 2, marginTop: Spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  card: { borderRadius: Radius.md, padding: Spacing.lg, gap: Spacing.lg },
  field: { gap: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    gap: 6,
  },
  affix: { minHeight: 0 },
  input: { fontFamily: Fonts.medium, fontSize: 17 },
  inputLarge: { fontFamily: Fonts.bold, fontSize: 30 },
  inputBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    paddingVertical: Spacing.sm,
    ...Platform.select({ web: { outlineStyle: 'none' } as object, default: {} }),
  },
  segment: { flexDirection: 'row', borderRadius: Radius.sm, padding: 3, gap: 3 },
  segmentItem: { flex: 1, minHeight: 44, paddingHorizontal: 4, borderRadius: 6, justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48 },
  button: {
    flexDirection: 'row',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48 },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '88%',
    alignSelf: 'center',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    paddingTop: Spacing.xl,
    gap: Spacing.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  notice: { borderRadius: Radius.sm, padding: Spacing.md },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: 64, paddingHorizontal: Spacing.xl },
});
