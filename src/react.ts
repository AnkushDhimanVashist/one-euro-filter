import { useEffect, useState } from 'react';
import { createFilter, type Filter, type FilterOptions } from './index.js';

export type { Filter, FilterOptions };

/**
 * A filter that lives as long as the component. Call `filter.next(value, time)`
 * in the sensor or event callback, not during render. The returned object never
 * changes, so it is safe in dependency arrays.
 */
export function useOneEuroFilter(options: FilterOptions = {}): Filter {
  const { minCutoff, beta, dCutoff, period } = options;
  const [filter] = useState(() => createFilter(options));

  useEffect(() => {
    filter.setOptions({ minCutoff, beta, dCutoff, period });
  }, [filter, minCutoff, beta, dCutoff, period]);

  return filter;
}
