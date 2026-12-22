import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type DimensionValue } from 'react-native';

import { Card, Panel, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTr } from '@/lib/preferences';

/** How long a skeleton stays at least, in ms. Shorter than this looks like a flicker. */
export const SKELETON_TIME = 350;

const SWEEP = 1100;
const SHINE = 160;

const Shine = createContext<Animated.Value | null>(null);

/** Moves the light through every bone inside. Screen readers hear one "Loading". */
function Skeleton({ children }: { children: ReactNode }) {
  const tr = useTr();
  const [shine] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const sweep = Animated.loop(
      Animated.timing(shine, { toValue: 1, duration: SWEEP, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    );
    let stopped = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!still && !stopped) sweep.start();
      });
    return () => {
      stopped = true;
      sweep.stop();
    };
  }, [shine]);

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={tr('Loading', 'Naglo-load')} style={styles.fill}>
      <Shine value={shine}>{children}</Shine>
    </View>
  );
}

/** One grey shape. `line` is the height of the text it stands for, so nothing moves when the text arrives. */
function Bone({
  width,
  height,
  line = height,
  onPanel,
}: {
  width: DimensionValue;
  height: number;
  line?: number;
  onPanel?: boolean;
}) {
  const t = useTheme();
  const shine = use(Shine);
  return (
    <View style={{ height: line, justifyContent: 'center' }}>
      <View
        style={{
          width,
          height,
          borderRadius: Math.min(height / 2, Radius.sm),
          overflow: 'hidden',
          backgroundColor: onPanel ? 'rgba(255,255,255,0.18)' : t.skeleton,
        }}>
        {shine ? (
          <Animated.View
            style={[
              styles.shine,
              {
                backgroundImage: `linear-gradient(90deg, ${t.skeletonClear} 0%, ${t.skeletonShine} 50%, ${t.skeletonClear} 100%)`,
                opacity: onPanel ? 0.25 : 1,
                transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-SHINE, 480] }) }],
              },
            ]}
          />
        ) : null}
      </View>
    </View>
  );
}

function BoneRow({ label, value, height }: { label: DimensionValue; value: number; height: number }) {
  return (
    <View style={[styles.row, { minHeight: height }]}>
      <Bone width={22} height={22} />
      <View style={styles.label}>
        <Bone width={label} height={14} />
      </View>
      <Bone width={value} height={14} />
    </View>
  );
}

/** The shape every calculator shares: the answer, the main amount, then a list of details. */
function CalculatorSkeleton() {
  return (
    <Skeleton>
      <Screen
        panel={
          <Panel>
            <Bone onPanel width={104} height={12} line={20} />
            <Bone onPanel width={190} height={34} line={50} />
            <Bone onPanel width={230} height={11} line={18} />
          </Panel>
        }>
        <Card>
          <Bone width="100%" height={50} />
          <View style={styles.field}>
            <Bone width={170} height={12} line={20} />
            <Bone width="100%" height={53} />
          </View>
          <Bone width="100%" height={50} />
        </Card>
        <View style={styles.section}>
          <Bone width={150} height={15} line={24} />
          <Card>
            <View style={styles.list}>
              <BoneRow label="50%" value={84} height={48} />
              <BoneRow label="68%" value={48} height={48} />
              <BoneRow label="60%" value={48} height={48} />
              <BoneRow label="64%" value={62} height={48} />
            </View>
          </Card>
        </View>
      </Screen>
    </Skeleton>
  );
}

/** Rows of saved results. */
export function SavedSkeleton() {
  return (
    <Skeleton>
      <View style={styles.section}>
        <Bone width={140} height={15} line={24} />
        <Card>
          <View style={styles.list}>
            <BoneRow label="46%" value={92} height={56} />
            <BoneRow label="60%" value={78} height={56} />
            <BoneRow label="52%" value={92} height={56} />
          </View>
        </Card>
      </View>
    </Skeleton>
  );
}

/**
 * Shows the skeleton first, so a tab answers the tap at once instead of waiting for its whole calculator.
 * Tabs stay open afterwards, so this happens once per calculator.
 */
export function CalculatorLoader({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SKELETON_TIME);
    return () => clearTimeout(timer);
  }, []);
  return ready ? children : <CalculatorSkeleton />;
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  shine: { position: 'absolute', top: 0, bottom: 0, left: 0, width: SHINE },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { flex: 1 },
  field: { gap: 6 },
  section: { gap: Spacing.sm },
  list: { gap: Spacing.xs, marginVertical: -Spacing.sm },
});
