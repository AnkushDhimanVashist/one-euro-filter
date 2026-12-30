import { OneEuroFilter } from '1eurofilter';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFilter, stepFilter } from '../src/index';

// Repeatable noise, so a failure can be reproduced.
function noise(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
}
function deviation(xs: number[]) {
  const mean = xs.reduce((a, b) => a + b) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
}

describe('core', () => {
  it('imports nothing', () => {
    expect(readFileSync('src/index.ts', 'utf8')).not.toMatch(/^import |require\(/m);
  });

  it('matches the original authors\' package on uneven sample times', () => {
    const random = noise(7);
    const ours = createFilter({ minCutoff: 1.2, beta: 0.05, dCutoff: 0.9 });
    const theirs = new OneEuroFilter(60, 1.2, 0.05, 0.9);
    let t = 1000;
    for (let i = 0; i < 500; i++) {
      t += 10 + 10 * Math.abs(random());
      const x = 50 * Math.sin(i / 40) + random();
      expect(ours.next(x, t)).toBeCloseTo(theirs.filter(x, t / 1000), 8);
    }
  });

  it('removes most of the jitter from a still value', () => {
    const random = noise(3);
    const filter = createFilter();
    const input: number[] = [];
    const output: number[] = [];
    for (let i = 0; i < 2000; i++) {
      input.push(90 + random());
      output.push(filter.next(input[i], i * 16));
    }
    // In theory a 1 Hz cutoff at this rate leaves 22% of white noise.
    const left = deviation(output.slice(100)) / deviation(input.slice(100));
    expect(left).toBeLessThan(0.3);
  });

  it('beta reduces the delay in fast motion', () => {
    const lag = (beta: number) => {
      const filter = createFilter({ beta });
      let out = 0;
      for (let i = 0; i <= 60; i++) out = filter.next(i * 5, i * 16);
      return 300 - out;
    };
    expect(lag(0.1)).toBeLessThan(lag(0) / 4);
  });

  it('ignores bad, repeated and late samples', () => {
    const filter = createFilter();
    filter.next(10, 100);
    const value = filter.next(12, 116);
    expect(filter.next(NaN, 132)).toBe(value);
    expect(filter.next(500, 116)).toBe(value);
    expect(filter.next(500, 50)).toBe(value);
  });

  it('starts again after reset and keeps state across setOptions', () => {
    const filter = createFilter();
    filter.next(0, 0);
    filter.setOptions({ minCutoff: 5 });
    const value = filter.next(100, 16);
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThan(100);
    filter.reset();
    expect(filter.next(40, 1)).toBe(40);
  });
});

describe('period', () => {
  it('goes from 359 to 1 the short way', () => {
    const filter = createFilter({ period: 360 });
    filter.next(359, 0);
    for (let i = 1; i < 200; i++) {
      const v = filter.next(1, i * 16);
      expect(v >= 359 || v <= 1.0001).toBe(true);
    }
  });

  it('follows several full turns both ways and stays in range', () => {
    for (const direction of [1, -1]) {
      const filter = createFilter({ period: 360, minCutoff: 20 });
      for (let i = 0; i < 1000; i++) {
        const angle = ((direction * i * 3) % 360 + 360) % 360;
        const v = filter.next(angle, i * 16);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(360);
        const gap = Math.abs(((v - angle + 540) % 360) - 180);
        expect(gap).toBeLessThan(6);
      }
    }
  });

  it('accepts negative input such as -180..180', () => {
    expect(createFilter({ period: 360 }).next(-90, 0)).toBe(270);
    expect(stepFilter(null, -1e-20, 0, { period: 360 })!.value).toBe(0);
  });
});
