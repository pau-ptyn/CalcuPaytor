import type { ReactNode } from 'react';
import { Animated, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

/**
 * The P as a strip of nine boxes. Box 1 is the tail; the strip runs up, over the top and round to box 9.
 * Every box folds onto the next one until only box 9 is left, then the strip unfolds again.
 */
const FOLD = 110;
const REST = 60;
const UNFOLD = 45;
const PAUSE = 60;
/** Length of one loop in ms. Drive `progress` from 0 to 1 over this time. */
export const FOLD_LOOP = 8 * FOLD + REST + 8 * UNFOLD + PAUSE;

export const MARK_SIZE = 150;
/** The logo drawing is 240 units wide and high. */
const UNIT = MARK_SIZE / 240;

const BOXES: ImageSourcePropType[] = [
  require('../../assets/images/loading/1.png'),
  require('../../assets/images/loading/2.png'),
  require('../../assets/images/loading/3.png'),
  require('../../assets/images/loading/4.png'),
  require('../../assets/images/loading/5.png'),
  require('../../assets/images/loading/6.png'),
  require('../../assets/images/loading/7.png'),
  require('../../assets/images/loading/8.png'),
  require('../../assets/images/loading/9.png'),
];
export const BOX_COUNT = BOXES.length;

interface Crease {
  axis: 'rotateX' | 'rotateY';
  /** 1 or -1, so that the box always lifts towards the viewer. */
  turn: 1 | -1;
  /** Middle of the crease in the drawing. */
  x: number;
  y: number;
}

/** CREASES[i] is where box i + 1 folds onto box i + 2. */
const CREASES: Crease[] = [
  { axis: 'rotateX', turn: 1, x: 81, y: 158 },
  { axis: 'rotateX', turn: 1, x: 81, y: 112 },
  { axis: 'rotateX', turn: 1, x: 81, y: 68 },
  { axis: 'rotateY', turn: 1, x: 104, y: 45 },
  { axis: 'rotateY', turn: 1, x: 150, y: 45 },
  { axis: 'rotateX', turn: -1, x: 175, y: 68 },
  { axis: 'rotateX', turn: -1, x: 175, y: 112 },
  { axis: 'rotateY', turn: -1, x: 150, y: 135 },
];

/** Samples of one fold. The two in the middle sit on either side of upright, where the visible side changes. */
const SAMPLES = [0, 0.1, 0.2, 0.3, 0.4, 0.499, 0.501, 0.6, 0.7, 0.8, 0.9, 1];
const ease = (t: number) => t * t * (3 - 2 * t);
const shade = (angle: number) => Math.sin((angle * Math.PI) / 180);

/** Turns the angle (0 to 180) of one crease over time into any animated value. */
function track<V extends number | string>(progress: Animated.Value, crease: number, value: (angle: number) => V) {
  const fold = crease * FOLD;
  const unfold = 8 * FOLD + REST + (7 - crease) * UNFOLD;
  const points = [
    ...SAMPLES.map((s) => ({ at: fold + s * FOLD, angle: 180 * ease(s) })),
    ...SAMPLES.map((s) => ({ at: unfold + s * UNFOLD, angle: 180 * (1 - s) })),
  ];
  return progress.interpolate({
    inputRange: points.map((p) => p.at / FOLD_LOOP),
    outputRange: points.map((p) => value(p.angle)),
    extrapolate: 'clamp',
  });
}

function animate(progress: Animated.Value) {
  return CREASES.map(({ turn }, i) => ({
    lift: track(progress, i, (a) => `${turn * Math.min(a, 90)}deg`),
    lifting: track(progress, i, (a) => (a < 90 ? 1 : 0)),
    liftShade: track(progress, i, (a) => (a < 90 ? 0.22 * shade(a) : 0)),
    shadow: track(progress, i, (a) => (a < 90 ? 0.2 : 0.34) * shade(a)),
    land: track(progress, i, (a) => `${turn * (Math.max(a, 90) - 180)}deg`),
    landing: track(progress, i, (a) => (a > 90 && a < 180 ? 1 : 0)),
    landShade: track(progress, i, (a) => (a > 90 ? 0.5 * shade(a) : 0)),
  }));
}
export type FoldAnimation = ReturnType<typeof animate>;
export const createFoldAnimation = animate;

type AnimatedValue = FoldAnimation[number]['lifting'];

/** Android turns a view around its centre, so this one is centred on the crease. */
function Hinge({
  crease,
  angle,
  opacity,
  children,
}: {
  crease: Crease;
  angle: FoldAnimation[number]['lift'];
  opacity: AnimatedValue;
  children: ReactNode;
}) {
  const left = crease.x * UNIT - MARK_SIZE;
  const top = crease.y * UNIT - MARK_SIZE;
  const turn = crease.axis === 'rotateX' ? { rotateX: angle } : { rotateY: angle };
  return (
    <Animated.View style={[styles.hinge, { left, top, opacity, transform: [{ perspective: 160 }, turn] }]}>
      <View style={[styles.mark, { left: -left, top: -top }]}>{children}</View>
    </Animated.View>
  );
}

/** A dark copy of a box, for the shadow while paper turns. */
function Shade({ box, opacity }: { box: number; opacity: AnimatedValue }) {
  return (
    <Animated.Image source={BOXES[box]} fadeDuration={0} style={[styles.mark, styles.shade, { opacity }]} />
  );
}

export function FoldingLogo({ animation, onBoxLoad }: { animation: FoldAnimation; onBoxLoad: () => void }) {
  const last = BOX_COUNT - 1;
  return (
    <View style={styles.logo}>
      <Image source={BOXES[last]} fadeDuration={0} onLoadEnd={onBoxLoad} style={styles.mark} />
      {CREASES.map((crease, i) => (
        <Hinge key={i} crease={crease} angle={animation[i].lift} opacity={animation[i].lifting}>
          <Image source={BOXES[i]} fadeDuration={0} onLoadEnd={onBoxLoad} style={styles.mark} />
          <Shade box={i} opacity={animation[i].liftShade} />
        </Hinge>
      ))}
      {CREASES.map((crease, i) => (
        <View key={i} style={styles.mark}>
          <Shade box={i + 1} opacity={animation[i].shadow} />
          <Hinge crease={crease} angle={animation[i].land} opacity={animation[i].landing}>
            <Image source={BOXES[i + 1]} fadeDuration={0} style={styles.mark} />
            <Shade box={i + 1} opacity={animation[i].landShade} />
          </Hinge>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: MARK_SIZE, height: MARK_SIZE },
  mark: { position: 'absolute', left: 0, top: 0, width: MARK_SIZE, height: MARK_SIZE },
  hinge: { position: 'absolute', width: MARK_SIZE * 2, height: MARK_SIZE * 2 },
  shade: { tintColor: '#0E2748' },
});
