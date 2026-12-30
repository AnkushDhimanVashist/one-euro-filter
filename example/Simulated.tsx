// The same shaky compass heading, drawn raw and through useSmoothValue.
// The shaking is simulated, so it also works in a simulator.
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSmoothValue } from 'one-euro-filter/reanimated';

const RAW = '#e5484d';
const SMOOTH = '#12805c';
const POINTS = 110;
const GRAPH = { width: 340, height: 190 };

// 10 s loop: still at 40°, quick turn through north to 320°, still, turn back.
const heading = (s: number) => {
  'worklet';
  const ease = (x: number) => x * x * (3 - 2 * x);
  if (s < 4.2) return 40;
  if (s < 5) return 40 - 80 * ease((s - 4.2) / 0.8);
  if (s < 9.2) return -40;
  return -40 + 80 * ease((s - 9.2) / 0.8);
};

function Dial({ angle, color, title }: { angle: SharedValue<number>; color: string; title: string }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return (
    <View style={styles.center}>
      <Text style={[styles.title, { color }]}>{title}</Text>
      <View style={styles.dial}>
        <Text style={styles.north}>N</Text>
        <Animated.View style={[styles.needleBox, turn]}>
          <View style={[styles.tip, { borderBottomColor: color }]} />
          <View style={[styles.needle, { backgroundColor: color }]} />
        </Animated.View>
      </View>
    </View>
  );
}

function Dot({ points, index, color }: { points: SharedValue<number[]>; index: number; color: string }) {
  const place = useAnimatedStyle(() => {
    const v = points.value[index];
    return {
      opacity: v === undefined ? 0 : 1,
      transform: [{ translateY: GRAPH.height / 2 - ((v ?? 0) / 60) * (GRAPH.height / 2) }],
    };
  });
  const left = (index / POINTS) * GRAPH.width;
  return <Animated.View style={[styles.dot, { left, backgroundColor: color }, place]} />;
}

export default function App() {
  const raw = useSharedValue(40);
  const smooth = useSmoothValue(raw, { period: 360, minCutoff: 0.5, beta: 0.02 });
  const rawPoints = useSharedValue<number[]>([]);
  const smoothPoints = useSharedValue<number[]>([]);
  const turning = useSharedValue(0);

  useFrameCallback(({ timeSinceFirstFrame }) => {
    const s = (timeSinceFirstFrame / 1000) % 10;
    turning.value = (s > 4.2 && s < 5.6) || s > 9.2 || s < 0.6 ? 1 : 0;
    raw.value = (heading(s) + (Math.random() - 0.5) * 14 + 360) % 360;

    const signed = (v: number) => (v > 180 ? v - 360 : v);
    rawPoints.value = [...rawPoints.value, signed(raw.value)].slice(-POINTS);
    smoothPoints.value = [...smoothPoints.value, signed(smooth.value)].slice(-POINTS);
  });

  const still = useAnimatedStyle(() => ({ opacity: 1 - turning.value }));
  const moving = useAnimatedStyle(() => ({ opacity: turning.value }));
  const dots = Array.from({ length: POINTS }, (_, i) => i);

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>one-euro-filter</Text>
      <View style={styles.caption}>
        <Animated.Text style={[styles.captionText, still]}>Held still</Animated.Text>
        <Animated.Text style={[styles.captionText, moving]}>Fast turn</Animated.Text>
      </View>
      <View style={styles.row}>
        <Dial angle={raw} color={RAW} title="Raw" />
        <Dial angle={smooth} color={SMOOTH} title="Filtered" />
      </View>
      <Text style={styles.label}>Direction over the last 2 seconds</Text>
      <View style={styles.graph}>
        {dots.map((i) => <Dot key={`r${i}`} points={rawPoints} index={i} color={RAW} />)}
        {dots.map((i) => <Dot key={`s${i}`} points={smoothPoints} index={i} color={SMOOTH} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', paddingTop: 130, backgroundColor: '#fff' },
  center: { alignItems: 'center' },
  heading: { fontSize: 30, fontWeight: '700', color: '#111' },
  caption: { height: 34, width: 340, marginTop: 10, marginBottom: 30 },
  captionText: { position: 'absolute', width: '100%', textAlign: 'center', fontSize: 21, color: '#444' },
  row: { flexDirection: 'row', gap: 20 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  dial: { width: 160, height: 160, borderRadius: 80, borderWidth: 2, borderColor: '#d0d0d0' },
  north: { position: 'absolute', top: 4, width: '100%', textAlign: 'center', fontWeight: '700', color: '#999' },
  needleBox: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', paddingTop: 22 },
  tip: { borderLeftWidth: 11, borderRightWidth: 11, borderBottomWidth: 20, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  needle: { width: 6, height: 74 },
  label: { marginTop: 44, marginBottom: 10, fontSize: 15, color: '#666' },
  graph: { ...GRAPH, borderWidth: 1, borderColor: '#e2e2e2', overflow: 'hidden' },
  dot: { position: 'absolute', top: -2, width: 4, height: 4, borderRadius: 2 },
});
