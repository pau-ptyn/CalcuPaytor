import { Animated, Image, StyleSheet, View } from 'react-native';

/**
 * The notepad logo. A pen writes the P; in the next loop the page flips up and the pen writes it again.
 * Positions are in the units of assets/brand/mark.svg, which is 240 units wide and high.
 */
export const LOGO_SIZE = 300;
const UNIT = LOGO_SIZE / 240;
/** The splash screen shows the empty notepad at this size (imageWidth in app.json), then it grows. */
const SPLASH_SIZE = 168;
const TILT = -8;
const PIVOT = [110, 130] as const;
const INK = 13;

/** One loop in ms. Time 0 is a written page, so the first loop starts at FLIP, on an empty one. */
const FLIP = 560;
const STEM = [FLIP, FLIP + 560] as const;
const BOWL = [STEM[1] + 220, STEM[1] + 1100] as const;
const REST = BOWL[1] + 270;
export const WRITE_LOOP = REST + 450;
export const FIRST_WRITE = FLIP / WRITE_LOOP;

type Point = [x: number, y: number];

/** Points at equal distances along a line of cubic curves. */
function trace(curves: number[][], count: number): Point[] {
  const fine: Point[] = [];
  for (const [ax, ay, bx, by, cx, cy, dx, dy] of curves) {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const u = 1 - t;
      const mix = (a: number, b: number, c: number, d: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      fine.push([mix(ax, bx, cx, dx), mix(ay, by, cy, dy)]);
    }
  }
  const at = [0];
  for (let i = 1; i < fine.length; i++) {
    at.push(at[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  }
  return Array.from({ length: count + 1 }, (_, i) => {
    const goal = (i / count) * at[at.length - 1];
    return fine[at.findIndex((length) => length >= goal - 1e-6)];
  });
}

const STROKES = [
  { time: STEM, points: trace([[92, 84, 92, 120, 88, 152, 76, 184]], 18) },
  {
    time: BOWL,
    points: trace([[64, 98, 80, 74, 134, 70, 134, 100], [134, 100, 134, 128, 102, 136, 82, 128]], 30),
  },
];

/** The pen starts and ends each stroke gently. This gives the time (0 to 1) when it has drawn a share of it. */
const timeAt = (share: number) => 0.5 - Math.sin(Math.asin(1 - 2 * share) / 3);

/** The letter in short pieces that appear one by one under the pen. */
const PIECES = STROKES.flatMap(({ time: [from, to], points }) =>
  points.slice(1).map((end, i) => {
    const start = points[i];
    return {
      at: from + (to - from) * timeAt((i + 1) / (points.length - 1)),
      x: (start[0] + end[0]) / 2,
      y: (start[1] + end[1]) / 2,
      length: Math.hypot(end[0] - start[0], end[1] - start[1]) + INK,
      angle: `${(Math.atan2(end[1] - start[1], end[0] - start[0]) * 180) / Math.PI}deg`,
    };
  }),
);

/** From the tilted page to the upright drawing, where the pen is. */
function untilt([x, y]: Point): Point {
  const a = (TILT * Math.PI) / 180;
  const [dx, dy] = [x - PIVOT[0], y - PIVOT[1]];
  return [PIVOT[0] + dx * Math.cos(a) - dy * Math.sin(a), PIVOT[1] + dx * Math.sin(a) + dy * Math.cos(a)];
}

const PEN_REST: Point = [112, 188];

function penPath() {
  const [stem, bowl] = STROKES.map((s) => s.points.map(untilt));
  const path: { at: number; point: Point }[] = [];
  const lift = (from: Point, to: Point, start: number, end: number, height: number) => {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const e = t * t * (3 - 2 * t);
      const up = height * Math.sin(Math.PI * t);
      path.push({
        at: start + (end - start) * t,
        point: [from[0] + (to[0] - from[0]) * e + up / 2, from[1] + (to[1] - from[1]) * e - up],
      });
    }
  };
  const write = (points: Point[], [start, end]: readonly [number, number]) =>
    points.slice(1, -1).forEach((point, i) => {
      path.push({ at: start + (end - start) * timeAt((i + 1) / (points.length - 1)), point });
    });
  lift(PEN_REST, stem[0], 0, STEM[0], 24);
  write(stem, STEM);
  lift(stem[stem.length - 1], bowl[0], STEM[1], BOWL[0], 12);
  write(bowl, BOWL);
  lift(bowl[bowl.length - 1], PEN_REST, BOWL[1], REST, 10);
  return path;
}

export function createWritingAnimation(progress: Animated.Value, intro: Animated.Value) {
  const over = <V extends number | string>(points: [ms: number, value: V][]) =>
    progress.interpolate({
      inputRange: points.map(([ms]) => ms / WRITE_LOOP),
      outputRange: points.map(([, value]) => value),
      extrapolate: 'clamp',
    });
  const path = penPath();
  const enter = (from: number, to: number) => intro.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return {
    grow: enter(SPLASH_SIZE / LOGO_SIZE, 1),
    pieces: PIECES.map(({ at }) => over([[at - 1, 0], [at, 1]])),
    // The old page turns up over the rings, away from the pen.
    flip: over([[0, '0deg'], [FLIP * 0.3, '14deg'], [FLIP * 0.65, '58deg'], [FLIP * 0.95, '90deg'], [FLIP, '0deg']]),
    // It comes back flat over the finished letter, whose drawn outline is smoother than the pieces.
    oldPage: over([[FLIP * 0.94, 1], [FLIP * 0.95, 0], [REST, 0], [REST + 1, 1]]),
    pen: {
      opacity: intro.interpolate({ inputRange: [0, 0.35, 0.7], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
      x: Animated.add(over(path.map(({ at, point }) => [at, point[0] * UNIT])), enter(80, 0)),
      y: Animated.add(over(path.map(({ at, point }) => [at, point[1] * UNIT])), enter(-70, 0)),
      turn: over([
        [STEM[0], '46deg'],
        [STEM[1], '51deg'],
        [BOWL[0], '46deg'],
        [BOWL[0] * 0.75 + BOWL[1] * 0.25, '53deg'],
        [BOWL[0] * 0.25 + BOWL[1] * 0.75, '39deg'],
        [BOWL[1], '46deg'],
      ]),
    },
  };
}
export type WritingAnimation = ReturnType<typeof createWritingAnimation>;

export const PICTURE_COUNT = 4;

export function WritingLogo({ animation, onPictureLoad }: { animation: WritingAnimation; onPictureLoad?: () => void }) {
  const { pen } = animation;
  return (
    <Animated.View style={[styles.logo, { transform: [{ scale: animation.grow }] }]}>
      <View style={styles.tilt}>
        <Image
          source={require('../../assets/images/loading/pad.png')}
          fadeDuration={0}
          onLoadEnd={onPictureLoad}
          style={styles.picture}
        />
        {PIECES.map(({ x, y, length, angle }, i) => (
          <Animated.View
            key={i}
            style={[
              styles.ink,
              {
                left: (x - length / 2) * UNIT,
                top: (y - INK / 2) * UNIT,
                width: length * UNIT,
                opacity: animation.pieces[i],
                transform: [{ rotate: angle }],
              },
            ]}
          />
        ))}
        <Animated.Image
          source={require('../../assets/images/loading/page.png')}
          fadeDuration={0}
          onLoadEnd={onPictureLoad}
          style={[
            styles.picture,
            styles.page,
            { opacity: animation.oldPage, transform: [{ perspective: 900 }, { rotateX: animation.flip }] },
          ]}
        />
        <Image
          source={require('../../assets/images/loading/rings.png')}
          fadeDuration={0}
          onLoadEnd={onPictureLoad}
          style={styles.picture}
        />
      </View>
      <Animated.Image
        source={require('../../assets/images/loading/pen.png')}
        fadeDuration={0}
        onLoadEnd={onPictureLoad}
        style={[
          styles.pen,
          { opacity: pen.opacity, transform: [{ translateX: pen.x }, { translateY: pen.y }, { rotate: pen.turn }] },
        ]}
      />
    </Animated.View>
  );
}

/** pen.png is 40 x 150 units, with the tip at 20, 143. */
const TIP = [20, 143] as const;

const styles = StyleSheet.create({
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  tilt: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    transform: [{ rotate: `${TILT}deg` }],
    transformOrigin: [PIVOT[0] * UNIT, PIVOT[1] * UNIT, 0],
  },
  picture: { position: 'absolute', left: 0, top: 0, width: LOGO_SIZE, height: LOGO_SIZE },
  page: { transformOrigin: [103 * UNIT, 50 * UNIT, 0] },
  ink: { position: 'absolute', height: INK * UNIT, borderRadius: (INK * UNIT) / 2, backgroundColor: '#3F86E8' },
  pen: {
    position: 'absolute',
    left: -TIP[0] * UNIT,
    top: -TIP[1] * UNIT,
    width: 40 * UNIT,
    height: 150 * UNIT,
    transformOrigin: [TIP[0] * UNIT, TIP[1] * UNIT, 0],
  },
});
