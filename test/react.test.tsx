// @vitest-environment happy-dom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { createFilter } from '../src/index';
import { useOneEuroFilter, type Filter } from '../src/react';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('keeps one filter across renders and applies new options to it', () => {
  const seen = new Set<Filter>();
  let filter!: Filter;
  function Probe({ minCutoff }: { minCutoff: number }) {
    filter = useOneEuroFilter({ minCutoff });
    return null;
  }
  const root = createRoot(document.createElement('div'));
  const render = (minCutoff: number) => {
    act(() => root.render(createElement(StrictMode, null, createElement(Probe, { minCutoff }))));
    seen.add(filter);
  };

  render(1);
  filter.next(0, 0);
  render(8);

  const expected = createFilter({ minCutoff: 8 });
  expected.next(0, 0);
  expect(filter.next(10, 16)).toBe(expected.next(10, 16));
  expect(seen.size).toBe(1);
  act(() => root.unmount());
});
