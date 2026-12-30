// Runs the built files through the real Worklets Babel plugin, as Metro does.
import { transformSync } from '@babel/core';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);

function load(file: string, stubs: Record<string, unknown> = {}) {
  const { code } = transformSync(readFileSync(file, 'utf8'), {
    filename: file,
    babelrc: false,
    configFile: false,
    presets: [require.resolve('@react-native/babel-preset')],
    plugins: [require.resolve('react-native-worklets/plugin')],
  })!;
  const module = { exports: {} as any };
  new Function('module', 'exports', 'require', code!)(
    module,
    module.exports,
    (id: string) => stubs[id] ?? require(id)
  );
  return module.exports;
}

beforeAll(() => {
  execFileSync('node', ['build.mjs']);
}, 60_000);

describe.each(['esm', 'cjs'])('%s build', (format) => {
  it('still works after the plugin, and captures only worklets', () => {
    const core = load(`dist/${format}/index.js`);
    const filter = core.createFilter({ period: 360 });
    expect(filter.next(359, 0)).toBe(359);
    expect(filter.next(1, 16)).toBeGreaterThan(359);

    for (const fn of [core.createFilter, core.stepFilter]) {
      expect(fn.__workletHash).toBeTypeOf('number');
      for (const captured of Object.values<any>(fn.__closure)) {
        expect(captured.__workletHash).toBeTypeOf('number');
      }
    }
  });

  it('useSmoothValue settles, sleeps and wakes without a jump', () => {
    const queue: Array<(time: number) => void> = [];
    vi.stubGlobal('requestAnimationFrame', (fn: (time: number) => void) => {
      if (typeof fn !== 'function') throw new TypeError('callback is not a function');
      queue.push(fn);
    });
    let onChange!: () => void;
    let dependencies: unknown;
    const { useSmoothValue } = load(`dist/${format}/reanimated.js`, {
      react: { useState: (init: () => unknown) => [init()], useEffect: () => {} },
      'react-native-reanimated': {
        useSharedValue: (value: unknown) => ({ value }),
        useAnimatedReaction: (_: unknown, react: () => void, deps: unknown) => {
          onChange = react;
          dependencies = deps;
        },
      },
      './index.js': load(`dist/${format}/index.js`),
    });

    let time = 0;
    const run = (frames: number) => {
      for (let i = 0; i < frames; i++) queue.splice(0).forEach((fn) => fn((time += 16)));
    };
    const source = { value: 0 };
    const smooth = useSmoothValue(source);
    onChange();
    run(5);
    source.value = 42;
    onChange();
    run(1);
    expect(smooth.value).toBeGreaterThan(0);
    expect(smooth.value).toBeLessThan(10);
    run(600);
    expect(smooth.value).toBe(42);
    expect(queue).toHaveLength(0);

    time += 60_000;
    source.value = 142;
    onChange();
    run(1);
    expect(smooth.value).toBeLessThan(60);
    // Reanimated warns when native code passes dependencies.
    expect(dependencies).toBeUndefined();
    vi.unstubAllGlobals();
  });
});
