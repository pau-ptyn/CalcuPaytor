import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlueClouds, ProgressLine } from '@/components/blue-clouds';
import { BOX_COUNT, createFoldAnimation, FOLD_LOOP, FoldingLogo } from '@/components/folding-logo';
import { Fonts } from '@/constants/theme';

/** Same colour as the splash screen in app.json, so the hand-over from Android is invisible. */
const START = '#1B4A8A';
const NAME = [...'CalcuPaytor'];

const HANDOVER = 120;
const FADE_IN = 400;
const FADE_OUT = 300;

/** The ending, in ms: the line draws, the letters land on it, sink through it, and the line leaves last. */
const LINE_IN = 200;
const DROP = { at: 150, stagger: 22, length: 280, height: 60 };
const SINK = { at: 950, stagger: 12, length: 170, depth: 44 };
const LINE_OUT = SINK.at + SINK.stagger * (NAME.length - 1) + SINK.length;
const ENDING = LINE_OUT + 330;

const LINE_WIDTH = 220;
/** Distances from the middle of the screen, where the logo is. */
const LINE_TOP = 115;
const NAME_TOP = 77;
/** The tail of the "y" hangs below the line. It is cut off just before the letters sink. */
const TAIL = 14;

/** A fall with one small bounce: 0 is up in the air, 1 is on the line. */
function fall(t: number) {
  if (t < 0.5) return (t / 0.5) ** 2;
  const v = (t - 0.5) / 0.5;
  return 1 - 0.52 * v * (1 - v) * (1 - v * 0.5);
}

function animateEnding(ending: Animated.Value) {
  const over = (points: [ms: number, value: number][]) =>
    ending.interpolate({
      inputRange: points.map(([ms]) => ms / ENDING),
      outputRange: points.map(([, value]) => value),
      extrapolate: 'clamp',
    });
  const steps = Array.from({ length: 13 }, (_, i) => i / 12);
  return {
    letters: NAME.map((_, i) => {
      const drop = DROP.at + i * DROP.stagger;
      const sink = SINK.at + i * SINK.stagger;
      return {
        opacity: over([[drop, 0], [drop + DROP.length * 0.3, 1]]),
        y: over([
          ...steps.map((s): [number, number] => [drop + s * DROP.length, DROP.height * (fall(s) - 1)]),
          ...[0, 0.25, 0.5, 0.75, 1].map((s): [number, number] => [sink + s * SINK.length, SINK.depth * s * s]),
        ]),
      };
    }),
    clip: over([[SINK.at - 60, 0], [SINK.at, -TAIL]]),
    unclip: over([[SINK.at - 60, 0], [SINK.at, TAIL]]),
    lineIn: over([[0, 0], [LINE_IN * 0.4, 0.7], [LINE_IN, 1]]),
    leave: over([[LINE_OUT, 0], [LINE_OUT + 80, 0.1], [LINE_OUT + 250, 0.9], [ENDING, 1]]),
  };
}

interface Props {
  /** The app behind this screen can be shown. Until then the logo keeps folding. */
  ready: boolean;
  /** The get-started screen comes next, so the line becomes its progress line. */
  toGetStarted: boolean;
  /** The first frame is drawn, so Android's own splash screen can go. */
  onShown: () => void;
  onDone: () => void;
}

export function LoadingScreen({ ready, toGetStarted, onShown, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const [background] = useState(() => new Animated.Value(0));
  const [screen] = useState(() => new Animated.Value(1));
  const [progress] = useState(() => new Animated.Value(0));
  const [ending] = useState(() => new Animated.Value(0));
  const [folds] = useState(() => createFoldAnimation(progress));
  const [end] = useState(() => animateEnding(ending));
  const [loaded, setLoaded] = useState(0);
  const [waited, setWaited] = useState(false);
  const started = waited || loaded >= BOX_COUNT;
  const readyRef = useRef(ready);

  useEffect(() => {
    readyRef.current = ready;
  }, [ready]);

  // Never keep someone waiting for a picture.
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!started) return;
    let stopped = false;
    let still = false;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (on) => (still = on),
      () => {},
    );
    onShown();
    const run = (value: Animated.Value, toValue: number, duration: number, then?: () => void) =>
      Animated.timing(value, { toValue, duration, easing: Easing.linear, useNativeDriver: true }).start(() => {
        if (!stopped) then?.();
      });
    const leave = () => run(screen, 0, FADE_OUT, onDone);
    const fold = () => {
      // People who turned animations off get a still logo that waits for the app.
      if (still) {
        if (readyRef.current) leave();
        else timer = setTimeout(fold, 100);
        return;
      }
      progress.setValue(0);
      run(progress, 1, FOLD_LOOP, () => (readyRef.current ? run(ending, 1, ENDING, leave) : fold()));
    };
    run(background, 1, FADE_IN);
    let timer = setTimeout(fold, HANDOVER);
    return () => {
      stopped = true;
      clearTimeout(timer);
      [background, progress, ending, screen].forEach((value) => value.stopAnimation());
    };
  }, [started, background, progress, ending, screen, onShown, onDone]);

  const middle = size.height / 2;
  const progressTop = size.height - insets.bottom - ProgressLine.bottom - ProgressLine.height / 2 - 1;
  const lineMove = toGetStarted
    ? [
        { translateY: end.leave.interpolate({ inputRange: [0, 1], outputRange: [0, progressTop - middle - LINE_TOP] }) },
        {
          scaleX: end.leave.interpolate({
            inputRange: [0, 1],
            outputRange: [1, (size.width - ProgressLine.side * 2) / LINE_WIDTH],
          }),
        },
        { scaleY: end.leave.interpolate({ inputRange: [0, 1], outputRange: [1, ProgressLine.height / 2] }) },
      ]
    : [{ scaleX: end.leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }];
  // The logo leaves with the line, to make room for the first slide.
  const logoOpacity = toGetStarted
    ? end.leave.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' })
    : 1;

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="CalcuPaytor"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ width, height });
      }}
      style={[StyleSheet.absoluteFill, styles.screen, { opacity: screen }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: background }]}>
        <BlueClouds />
      </Animated.View>
      <Animated.View style={[styles.clip, { top: middle, transform: [{ translateY: end.clip }] }]}>
        <Animated.View style={[styles.name, { transform: [{ translateY: end.unclip }] }]}>
          {NAME.map((letter, i) => (
            <Animated.View
              key={i}
              style={{ opacity: end.letters[i].opacity, transform: [{ translateY: end.letters[i].y }] }}>
              <Text allowFontScaling={false} style={styles.letter}>
                {letter}
              </Text>
            </Animated.View>
          ))}
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ opacity: logoOpacity }}>
        <FoldingLogo animation={folds} onBoxLoad={() => setLoaded((n) => n + 1)} />
      </Animated.View>
      <Animated.View style={[styles.lineBox, { top: middle + LINE_TOP, transform: lineMove }]}>
        <Animated.View style={[styles.line, { transform: [{ scaleX: end.lineIn }] }]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: START, alignItems: 'center', justifyContent: 'center' },
  clip: { position: 'absolute', width: 260, height: LINE_TOP + TAIL, overflow: 'hidden' },
  name: { position: 'absolute', left: 0, right: 0, top: NAME_TOP, flexDirection: 'row', justifyContent: 'center' },
  letter: {
    fontFamily: Fonts.display,
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -0.4,
    includeFontPadding: false,
    color: '#FFFFFF',
  },
  lineBox: { position: 'absolute', width: LINE_WIDTH, height: 2 },
  line: { width: LINE_WIDTH, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF' },
});
