# one-euro-filter

Smooths noisy numbers with the [1€ filter](https://doi.org/10.1145/2207676.2208639): steady when the value is still, quick when it moves. Use it for a compass, camera points, tilt, drawing or GPS heading.

| Import | Needs | Use it in |
| --- | --- | --- |
| `one-euro-filter` | nothing | web, Node, Expo, other libraries |
| `one-euro-filter/react` | `react` | React, React Native |
| `one-euro-filter/reanimated` | `react`, `react-native-reanimated` | animations on the UI thread, Reanimated 4 |

```bash
npm install one-euro-filter
```

## Core

Numbers and times in, numbers out. Times are in milliseconds, from any one clock.

```ts
import { createFilter } from 'one-euro-filter';

const filter = createFilter({ minCutoff: 1, beta: 0.01 });
const smooth = filter.next(value, timeMs);
```

One filter handles one number. For an x-y point, make two.

Samples that are `NaN`, or not newer than the last one, are ignored. If your clock restarts, call `filter.reset()`.

## Angles

Set `period` for values that wrap around, so that 359° to 1° is a 2° move. Results are always from 0 up to `period`.

```ts
createFilter({ period: 360 });         // degrees
createFilter({ period: 2 * Math.PI }); // radians
```

## React

Call the filter where the data arrives, not during render.

```tsx
import { useOneEuroFilter } from 'one-euro-filter/react';

const filter = useOneEuroFilter({ period: 360 });
const onHeading = (e) => setHeading(filter.next(e.heading, e.timestampMs));
```

## Reanimated

```tsx
import { useSmoothValue } from 'one-euro-filter/reanimated';

const heading = useSharedValue(0); // write sensor values here
const smooth = useSmoothValue(heading, { period: 360 });
const style = useAnimatedStyle(() => ({
  transform: [{ rotate: `${smooth.value}deg` }],
}));
```

It runs once per frame while the value moves, and stops when it settles.

To write your own worklet, use `stepFilter(state, value, timeMs, options)` and keep the state in a shared value. A filter made by `createFilter` on the JS thread cannot be used inside a worklet.

## Does it help?

Measured on readings from a real iPhone compass, 66 a second, with `{ period: 360, minCutoff: 0.5, beta: 0.02 }`:

| | Shake when still | Delay in a fast turn |
| --- | --- | --- |
| Raw | 0.46° | 0 |
| Plain low-pass (`beta: 0`) | 0.07° | 220 ms |
| 1€ filter | 0.10° | 15 ms |

Shake is the RMS movement around a half-second average. This is one phone, so expect other sensors to differ.

Try it on yours with [Compass.tsx](example/Compass.tsx). [Simulated.tsx](example/Simulated.tsx) needs no sensor and works in a simulator, but its shaking is much stronger than that phone's.

## Tuning

1. Set `beta: 0`. Hold the input still and lower `minCutoff` until it stops shaking.
2. Move fast and raise `beta` until the delay is gone.

`beta` depends on your units, so pixels, degrees and 0-1 values each need their own number.

## Using it inside another library

Put `one-euro-filter` in `dependencies`, so your users install nothing extra. If you import `/react` or `/reanimated`, list `react` or `react-native-reanimated` in your own `peerDependencies`.

## Credit

The algorithm is by Géry Casiez, Nicolas Roussel and Daniel Vogel, [1€ Filter: A Simple Speed-based Low-pass Filter for Noisy Input in Interactive Systems](https://doi.org/10.1145/2207676.2208639), CHI 2012. The tests check the core against the authors' [`1eurofilter`](https://www.npmjs.com/package/1eurofilter) package.

## License

MIT
