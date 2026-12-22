import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/** Same colour as the splash screen in app.json, so the hand-over from Android is invisible. */
const START = '#1B4A8A';
const GRADIENT = 'linear-gradient(160deg, #0E2748 0%, #1B4A8A 38%, #3F86E8 74%, #9CC8FC 100%)';

const FADE_IN = 450;
const HOLD = 450;
const FADE_OUT = 400;

interface Props {
  /** The first frame is ready, so Android's own splash screen can go. */
  onReady: () => void;
  onDone: () => void;
}

/** Android's splash screen can only be one flat colour, so this fades a gradient in behind the logo. */
export function LoadingScreen({ onReady, onDone }: Props) {
  const [gradient] = useState(() => new Animated.Value(0));
  const [screen] = useState(() => new Animated.Value(1));
  const [started, setStarted] = useState(false);

  // Never keep someone waiting for a picture.
  useEffect(() => {
    const timer = setTimeout(() => setStarted(true), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!started) return;
    onReady();
    const animation = Animated.sequence([
      Animated.timing(gradient, {
        toValue: 1,
        duration: FADE_IN,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.delay(HOLD),
      Animated.timing(screen, {
        toValue: 0,
        duration: FADE_OUT,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
  }, [started, gradient, screen, onReady, onDone]);

  return (
    <Animated.View style={[styles.fill, styles.start, { opacity: screen }]}>
      <Animated.View style={[styles.fill, { opacity: gradient }]}>
        <View style={[styles.fill, styles.gradient]} />
      </Animated.View>
      <Animated.Image
        source={require('../../assets/images/splash-icon.png')}
        accessibilityLabel="CalcuPaytor"
        fadeDuration={0}
        onLoadEnd={() => setStarted(true)}
        style={styles.logo}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  start: { backgroundColor: START, alignItems: 'center', justifyContent: 'center' },
  gradient: { backgroundImage: GRADIENT },
  // Matches imageWidth in app.json.
  logo: { width: 160, height: 160 },
});
