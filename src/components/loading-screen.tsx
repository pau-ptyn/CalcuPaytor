import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';

import { BlueClouds } from '@/components/blue-clouds';
import {
  createWritingAnimation,
  FIRST_WRITE,
  PICTURE_COUNT,
  WRITE_LOOP,
  WritingLogo,
} from '@/components/writing-logo';

/** Same colour as the splash screen in app.json, so the hand-over from Android is invisible. */
const START = '#1B4A8A';

const LOOPS = 2;
const HANDOVER = 120;
const INTRO = 400;
/** The logo goes first, so it never overlaps the calculator. */
const LOGO_OUT = 180;
const FADE_OUT = 260;
const TO_GET_STARTED = 600;

interface Props {
  /** The app behind this screen can be shown. Until then the pen keeps writing. */
  ready: boolean;
  /** The get-started screen comes next. It shows the same logo, so the logo stays while the rest fades in. */
  toGetStarted: boolean;
  /** The first frame is drawn, so Android's own splash screen can go. */
  onShown: () => void;
  onDone: () => void;
}

export function LoadingScreen({ ready, toGetStarted, onShown, onDone }: Props) {
  const [screen] = useState(() => new Animated.Value(1));
  const [logo] = useState(() => new Animated.Value(1));
  const [intro] = useState(() => new Animated.Value(0));
  const [progress] = useState(() => new Animated.Value(FIRST_WRITE));
  const [writing] = useState(() => createWritingAnimation(progress, intro));
  const [loaded, setLoaded] = useState(0);
  const [waited, setWaited] = useState(false);
  const started = waited || loaded >= PICTURE_COUNT;
  const readyRef = useRef(ready);
  const [stay] = useState(toGetStarted);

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
    const run = (value: Animated.Value, toValue: number, duration: number, then?: () => void, easing = Easing.linear) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: true }).start(() => {
        if (!stopped) then?.();
      });
    const leave = () => {
      if (stay) run(screen, 0, TO_GET_STARTED, onDone);
      else run(logo, 0, LOGO_OUT, () => run(screen, 0, FADE_OUT, onDone));
    };
    const wait = () => {
      if (readyRef.current) leave();
      else timer = setTimeout(wait, 100);
    };
    const write = (loop: number) => {
      const from = loop === 1 ? FIRST_WRITE : 0;
      progress.setValue(from);
      run(progress, 1, WRITE_LOOP * (1 - from), () =>
        loop >= LOOPS && readyRef.current ? leave() : write(loop + 1),
      );
    };
    let timer = setTimeout(() => {
      // People who turned animations off get the finished logo, which waits for the app.
      if (still) {
        progress.setValue(1);
        intro.setValue(1);
        timer = setTimeout(wait, 600);
      } else {
        run(intro, 1, INTRO, () => write(1), Easing.out(Easing.cubic));
      }
    }, HANDOVER);
    return () => {
      stopped = true;
      clearTimeout(timer);
      [intro, progress, logo, screen].forEach((value) => value.stopAnimation());
    };
  }, [started, stay, intro, progress, logo, screen, onShown, onDone]);

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="CalcuPaytor"
      // Fade as one picture. Without this, Android fades each part and the logo below shows through dimmed.
      needsOffscreenAlphaCompositing
      style={[StyleSheet.absoluteFill, styles.screen, { opacity: screen }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: intro }]}>
        <BlueClouds />
      </Animated.View>
      <Animated.View needsOffscreenAlphaCompositing style={{ opacity: logo }}>
        <WritingLogo animation={writing} onPictureLoad={() => setLoaded((n) => n + 1)} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: START, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
