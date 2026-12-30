import { useEffect, useState } from 'react';
import {
  useAnimatedReaction,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { stepFilter, type FilterOptions, type FilterState } from './index.js';

export type { FilterOptions };

/**
 * A shared value that follows `source` smoothly. The filter runs on the UI
 * thread, once per frame while the value is moving, and stops once it settles.
 */
export function useSmoothValue(
  source: SharedValue<number>,
  options: FilterOptions = {}
): SharedValue<number> {
  const { minCutoff, beta, dCutoff, period } = options;
  const [initial] = useState(() => source.value);
  const output = useSharedValue(initial);
  const state = useSharedValue<FilterState | null>(null);
  const running = useSharedValue(false);
  const settings = useSharedValue<FilterOptions>({ minCutoff, beta, dCutoff, period });

  useEffect(() => {
    settings.value = { minCutoff, beta, dCutoff, period };
  }, [settings, minCutoff, beta, dCutoff, period]);

  useEffect(
    () => () => {
      running.value = false;
    },
    [running]
  );

  const read = () => {
    'worklet';
    return source.value;
  };
  // Reanimated needs dependencies only where its Babel plugin did not run (some
  // web setups), and warns about them everywhere else.
  const compiled = '__workletHash' in read;

  useAnimatedReaction(
    read,
    () => {
      'worklet';
      if (running.value) return;
      running.value = true;
      let first = true;

      // Not marked 'worklet': it already runs inside one, and the Babel plugin
      // would capture `frame` before it exists, which crashes the app.
      const frame = (time: number) => {
        if (!running.value) return;

        let previous = state.value;
        if (first && previous !== null) {
          // The loop was asleep because nothing moved. Without this, the filter
          // would see one huge time step and jump straight to the new value.
          previous = { ...previous, time: time - 1000 / 60 };
        }
        first = false;

        let next = stepFilter(previous, source.value, time, settings.value);
        if (next === null) {
          running.value = false;
          return;
        }
        const settled =
          Math.abs(next.raw - next.smooth) <= 1e-9 * Math.max(1, Math.abs(next.raw));
        // Finish exactly on the input by starting the filter afresh from it.
        if (settled) next = stepFilter(null, source.value, time, settings.value) ?? next;

        state.value = next;
        output.value = next.value;
        if (settled) running.value = false;
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    compiled ? undefined : [source, state, running, settings, output]
  );

  return output;
}
