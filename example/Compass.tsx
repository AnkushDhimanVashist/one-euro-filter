// The phone's real compass, drawn raw and through useSmoothValue.
// Needs expo-sensors and a real phone. Lay the phone flat.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Magnetometer } from 'expo-sensors';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSmoothValue } from 'one-euro-filter/reanimated';

export default function Compass() {
  const raw = useSharedValue(0);
  const smooth = useSmoothValue(raw, { period: 360, minCutoff: 0.5, beta: 0.02 });
  const [message, setMessage] = useState('Arrows point to magnetic north');

  useEffect(() => {
    let stopped = false;
    let subscription: { remove(): void } | undefined;

    const start = async () => {
      const available = await Magnetometer.isAvailableAsync();
      const { granted } = await Magnetometer.requestPermissionsAsync();
      if (stopped) return;
      if (!available || !granted) {
        setMessage('This phone has no compass, or permission was refused');
        return;
      }
      Magnetometer.setUpdateInterval(16);
      subscription = Magnetometer.addListener(({ x, y }) => {
        raw.value = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
      });
    };
    start().catch((e) => setMessage(String(e)));

    return () => {
      stopped = true;
      subscription?.remove();
    };
  }, [raw]);

  return (
    <View style={styles.screen}>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.row}>
        <Arrow angle={raw} color="#e5484d" title="Raw" />
        <Arrow angle={smooth} color="#12805c" title="Filtered" />
      </View>
    </View>
  );
}

function Arrow({ angle, color, title }: { angle: SharedValue<number>; color: string; title: string }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return (
    <View style={styles.center}>
      <Text style={[styles.title, { color }]}>{title}</Text>
      <Animated.View style={[styles.arrow, turn]}>
        <View style={[styles.tip, { borderBottomColor: color }]} />
        <View style={[styles.line, { backgroundColor: color }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 40, backgroundColor: '#fff' },
  message: { fontSize: 17, color: '#444', textAlign: 'center', paddingHorizontal: 24 },
  row: { flexDirection: 'row', gap: 24 },
  center: { alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  arrow: { width: 160, height: 160, borderRadius: 80, borderWidth: 2, borderColor: '#d0d0d0', alignItems: 'center', paddingTop: 22 },
  tip: { borderLeftWidth: 11, borderRightWidth: 11, borderBottomWidth: 20, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  line: { width: 6, height: 90 },
});
