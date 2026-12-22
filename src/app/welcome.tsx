import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlueClouds, ProgressLine } from '@/components/blue-clouds';
import { RoleOptions } from '@/components/role-options';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePreferences, useTr, type Language, type Role } from '@/lib/preferences';
import { terms, TERMS_VERSION } from '@/lib/terms';

const INK = '#0E2748';
const STEPS = 3;
const LANGUAGES: { value: Language; label: string; name: string }[] = [
  { value: 'en', label: 'EN', name: 'English' },
  { value: 'fil', label: 'FIL', name: 'Filipino' },
];

/** Get started: a short intro, the kind of work, then the terms. Shown until the terms are accepted. */
export default function WelcomeScreen() {
  const tr = useTr();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { language, role: savedRole, update } = usePreferences();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role | null>(savedRole);
  const [agreed, setAgreed] = useState(false);
  const [position] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(position, {
      toValue: step,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [position, step]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setStep(step - 1);
      return true;
    });
    return () => back.remove();
  }, [step]);

  const blocked = (step === 1 && !role) || (step === 2 && !agreed);
  const next = () => {
    if (step < STEPS - 1) setStep(step + 1);
    // The root layout swaps this screen for the calculators once the terms are accepted.
    else update({ role, acceptedTerms: TERMS_VERSION });
  };
  const action = [
    tr('Get started', 'Magsimula'),
    tr('Continue', 'Magpatuloy'),
    tr('Agree and continue', 'Sumang-ayon at magpatuloy'),
  ][step];

  const agreement = tr('I have read and agree to the terms', 'Nabasa ko at sumasang-ayon ako sa terms');

  const slide = (index: number, children: ReactNode) => (
    <View
      aria-hidden={index !== step}
      importantForAccessibility={index === step ? 'auto' : 'no-hide-descendants'}
      style={{ width, alignItems: 'center' }}>
      <View style={styles.slide}>{children}</View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <BlueClouds />
      <View style={[styles.top, { marginTop: insets.top }]}>
        {step > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Back', 'Bumalik')}
            onPress={() => setStep(step - 1)}
            style={styles.back}>
            <Ionicons name="arrow-back" size={26} color="#FFFFFF" />
          </Pressable>
        ) : (
          <Text accessibilityRole="header" style={styles.brand}>
            CalcuPaytor
          </Text>
        )}
        <View accessibilityRole="radiogroup" accessibilityLabel={tr('Language', 'Wika')} style={styles.languages}>
          {LANGUAGES.map(({ value, label, name }) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: value === language }}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => update({ language: value })}
              style={[styles.language, value === language ? { backgroundColor: '#FFFFFF' } : null]}>
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.languageText, { color: value === language ? INK : '#FFFFFF' }]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Animated.View
        style={[
          styles.slides,
          { width: width * STEPS },
          { transform: [{ translateX: Animated.multiply(position, -width) }] },
        ]}>
        {slide(
          0,
          <>
            <Image
              source={require('../../assets/images/welcome.png')}
              resizeMode="contain"
              accessible={false}
              style={styles.picture}
            />
            <View
              accessible
              accessibilityRole="header"
              accessibilityLabel={tr('Know your real take-home pay', 'Alamin ang totoong maiuuwing sahod')}
              style={styles.headline}>
              <Text maxFontSizeMultiplier={1.2} style={styles.headlineText}>
                {tr('Know your real', 'Alamin ang totoong')}
              </Text>
              <View style={styles.highlight}>
                <Text maxFontSizeMultiplier={1.2} style={styles.headlineText}>
                  {tr('take-home pay', 'maiuuwing sahod')}
                </Text>
              </View>
            </View>
          </>,
        )}
        {slide(
          1,
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>
              {tr('What kind of work do you do?', 'Ano ang trabaho mo?')}
            </Text>
            <Text style={styles.lead}>
              {tr(
                'We will open the right calculator first. You can change this in Settings.',
                'Bubuksan namin agad ang tamang calculator. Puwede itong baguhin sa Settings.',
              )}
            </Text>
            <RoleOptions value={role} onChange={setRole} />
          </ScrollView>,
        )}
        {slide(
          2,
          <>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>
              {tr('Terms and conditions', 'Terms and conditions')}
            </Text>
            <View style={styles.paper}>
              <ScrollView contentContainerStyle={styles.terms}>
                {terms(language).map(({ title, text }) => (
                  <View key={title} style={{ gap: Spacing.xs }}>
                    <Text style={styles.termTitle}>{title}</Text>
                    <Text style={styles.termText}>{text}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={agreement}
              accessibilityState={{ checked: agreed }}
              onPress={() => setAgreed(!agreed)}
              style={styles.agree}>
              <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={28} color="#FFFFFF" />
              <Text style={styles.agreeText}>
                {agreement}
              </Text>
            </Pressable>
          </>,
        )}
      </Animated.View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + ProgressLine.bottom }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: blocked }}
          disabled={blocked}
          onPress={next}
          style={styles.button}>
          <Text style={[styles.buttonText, blocked ? { color: '#8DA3C0' } : null]}>{action}</Text>
        </Pressable>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={tr(`Step ${step + 1} of ${STEPS}`, `Hakbang ${step + 1} sa ${STEPS}`)}
          style={styles.progress}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={styles.track}>
              <Animated.View
                style={[
                  styles.filled,
                  {
                    // The first part is already full: it is the line from the loading screen.
                    opacity: i === 0 ? 1 : position.interpolate({
                      inputRange: [i - 1, i - 0.9],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
                    transform: [
                      {
                        translateX: i === 0 ? 0 : position.interpolate({
                          inputRange: [i - 1, i],
                          outputRange: [-width / STEPS, 0],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                  },
                ]}
              />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1B4A8A', overflow: 'hidden' },
  top: {
    height: 60,
    paddingHorizontal: ProgressLine.side,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { fontFamily: Fonts.display, fontSize: 24, color: '#FFFFFF' },
  back: { width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  languages: { flexDirection: 'row', padding: 3, borderRadius: 99, backgroundColor: 'rgba(14,39,72,0.45)' },
  language: { minWidth: 48, height: 32, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  languageText: { fontFamily: Fonts.bold, fontSize: 13 },
  slides: { flex: 1, flexDirection: 'row' },
  slide: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: ProgressLine.side },
  picture: { flex: 1, width: '100%', minHeight: 120, marginVertical: Spacing.md },
  headline: {
    alignItems: 'flex-start',
    gap: Spacing.xs,
    padding: Spacing.xl,
    borderRadius: 28,
    backgroundColor: '#A9CDFB',
  },
  headlineText: { fontFamily: Fonts.display, fontSize: 32, lineHeight: 42, color: INK },
  highlight: { marginLeft: -Spacing.sm, paddingHorizontal: Spacing.md, borderRadius: Radius.md, backgroundColor: '#FFFFFF' },
  scroll: { flexGrow: 1, paddingBottom: Spacing.lg },
  title: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 38, color: '#FFFFFF', marginTop: Spacing.sm },
  lead: {
    fontFamily: Fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: '#E3EFFE',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  paper: {
    flex: 1,
    marginTop: Spacing.lg,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  terms: { padding: Spacing.xl, gap: Spacing.lg },
  termTitle: { fontFamily: Fonts.display, fontSize: 17, lineHeight: 24, color: INK },
  termText: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 23, color: '#3B4F6B' },
  agree: { minHeight: 56, marginTop: Spacing.sm, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  agreeText: { flex: 1, fontFamily: Fonts.medium, fontSize: 16, lineHeight: 22, color: '#FFFFFF' },
  bottom: { width: '100%', paddingHorizontal: ProgressLine.side, paddingTop: Spacing.md, gap: Spacing.xl },
  button: {
    minHeight: 60,
    paddingHorizontal: Spacing.lg,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: INK,
  },
  buttonText: { fontFamily: Fonts.display, fontSize: 18, textAlign: 'center', color: '#FFFFFF' },
  progress: { flexDirection: 'row', gap: ProgressLine.gap },
  track: {
    flex: 1,
    height: ProgressLine.height,
    borderRadius: ProgressLine.height / 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  filled: { flex: 1, borderRadius: ProgressLine.height / 2, backgroundColor: '#FFFFFF' },
});
