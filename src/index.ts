// The core: numbers and times in, numbers out. It must never import anything.
//
// Two build constraints come from the Worklets Babel plugin, which rewrites
// every function marked 'worklet' so it can run on the UI thread:
//  - helpers are `const` arrows declared before use, because rewritten
//    functions are not hoisted;
//  - everything is exported in one list at the bottom, so that inside this file
//    the CommonJS build refers to helpers by name and not through `exports`.

export interface FilterOptions {
  /** Cutoff in Hz while the value is still. Lower = steadier, more delay. Default 1. */
  minCutoff?: number;
  /** How quickly the cutoff rises with speed. Higher = less delay in fast motion. Default 0. */
  beta?: number;
  /** Cutoff in Hz for the speed estimate. Rarely needs changing. Default 1. */
  dCutoff?: number;
  /** For values that wrap around, the size of one turn: 360 for degrees, 2 * Math.PI for radians. */
  period?: number;
}

export interface FilterState {
  /** The filtered value. With `period`, always in [0, period). */
  readonly value: number;
  /** Time of the last accepted sample, in milliseconds. */
  readonly time: number;
  /** Filtered speed, in units per second. */
  readonly speed: number;
  /** Last accepted input, unwrapped so that it is continuous with `smooth`. */
  readonly raw: number;
  /** The filtered value before wrapping. */
  readonly smooth: number;
}

export interface Filter {
  /** Feed one sample and get the filtered value. `time` is in milliseconds, from any one clock. */
  next(value: number, time: number): number;
  /** Forget the past. The next sample is returned as is. */
  reset(): void;
  /** Replace the options without losing the current state. */
  setOptions(options: FilterOptions): void;
}

const smoothing = (cutoff: number, dt: number): number => {
  'worklet';
  const r = 2 * Math.PI * cutoff * dt;
  return r / (r + 1);
};

const wrap = (value: number, period: number | undefined): number => {
  'worklet';
  if (!period) return value;
  const wrapped = ((value % period) + period) % period;
  // Rounding can land exactly on `period` for tiny negative values.
  return wrapped === period ? 0 : wrapped;
};

/**
 * One filter step as a pure function: takes the previous state (null at the
 * start) and returns the next. Samples that are not finite, or not newer than
 * the last one, are ignored and the same state is returned.
 */
const stepFilter = (
  state: FilterState | null,
  value: number,
  time: number,
  options: FilterOptions = {}
): FilterState | null => {
  'worklet';
  if (!Number.isFinite(value) || !Number.isFinite(time)) return state;

  const { minCutoff = 1, beta = 0, dCutoff = 1, period } = options;
  if (state === null) {
    return { value: wrap(value, period), time, speed: 0, raw: value, smooth: value };
  }

  const dt = (time - state.time) / 1000;
  if (dt <= 0) return state;

  // Take the short way round: 359 -> 1 is +2, not -358.
  const raw = period
    ? state.smooth + wrap(value - state.smooth + period / 2, period) - period / 2
    : value;

  const speed =
    state.speed + smoothing(dCutoff, dt) * ((raw - state.smooth) / dt - state.speed);
  const cutoff = minCutoff + beta * Math.abs(speed);
  const smooth = state.smooth + smoothing(cutoff, dt) * (raw - state.smooth);

  return { value: wrap(smooth, period), time, speed, raw, smooth };
};

/** A filter that remembers its own state. Use one per number: x and y need two. */
const createFilter = (options: FilterOptions = {}): Filter => {
  'worklet';
  let current = options;
  let state: FilterState | null = null;
  return {
    next: (value, time) => {
      state = stepFilter(state, value, time, current);
      return state === null ? value : state.value;
    },
    reset: () => {
      state = null;
    },
    setOptions: (next) => {
      current = next;
    },
  };
};

export { createFilter, stepFilter };
