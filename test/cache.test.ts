// The cache of computed grids: at most 16, the least recently used one goes
// first, `clearCache()` empties it, and `getMapJSON` shares it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import inside from '@turf/boolean-point-in-polygon';
import DottedMap, { clearCache, getMapJSON } from '../src/with-countries.js';
import type { Settings } from '../src/with-countries.js';

// Computing a grid runs one point-in-polygon test for each cell, and a grid
// from the cache runs none: the calls tell the two apart, with no timing.
vi.mock('@turf/boolean-point-in-polygon', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@turf/boolean-point-in-polygon')>();
  return { ...original, default: vi.fn(original.default) };
});

// setkernel/dotted-map-next#55. Counts each time the compact outlines are
// read: the decoder reads them, and nothing else does.
const outlines = vi.hoisted(() => ({ reads: 0 }));
vi.mock('../src/countries.js', async (importOriginal) => {
  const { default: countries } =
    await importOriginal<typeof import('../src/countries.js')>();
  return {
    default: {
      ...countries,
      get outlines() {
        outlines.reads += 1;
        return countries.outlines;
      },
    },
  };
});

const computes = (build: () => unknown) => {
  vi.mocked(inside).mockClear();
  build();
  return vi.mocked(inside).mock.calls.length > 0;
};

// Distinct settings: 17 small grids, one more than the cache holds.
const settings: Settings[] = Array.from({ length: 17 }, (_, index) => ({
  height: 4,
  width: 4 + index,
}));
const [first, second, ...others] = settings;
const last = others[others.length - 1];

beforeEach(() => {
  clearCache();
});

describe('The grid cache', () => {
  it('holds 16 grids: the 17th pushes the first one out', () => {
    for (const each of settings) {
      expect(computes(() => new DottedMap(each))).toBe(true);
    }

    // The 16 newest are all held.
    for (const each of settings.slice(1)) {
      expect(computes(() => new DottedMap(each))).toBe(false);
    }

    // The first one is computed again, and that pushes the second one out.
    expect(computes(() => new DottedMap(first))).toBe(true);
    expect(computes(() => new DottedMap(first))).toBe(false);
    expect(computes(() => new DottedMap(second))).toBe(true);
  });

  it('drops the least recently used grid, not the oldest', () => {
    for (const each of settings.slice(0, 16)) {
      new DottedMap(each);
    }
    expect(computes(() => new DottedMap(first))).toBe(false);

    expect(computes(() => new DottedMap(last))).toBe(true);
    expect(computes(() => new DottedMap(first))).toBe(false);
    expect(computes(() => new DottedMap(second))).toBe(true);
  });

  it('drops nothing for settings that throw', () => {
    for (const each of settings.slice(0, 16)) {
      new DottedMap(each);
    }
    expect(() => new DottedMap({ height: 1001, width: 1000 })).toThrow(
      'above the limit',
    );
    for (const each of settings.slice(0, 16)) {
      expect(computes(() => new DottedMap(each))).toBe(false);
    }
  });
});

describe('clearCache', () => {
  it('empties the cache', () => {
    expect(computes(() => new DottedMap(first))).toBe(true);
    expect(computes(() => new DottedMap(first))).toBe(false);

    expect(clearCache()).toBeUndefined();
    expect(computes(() => new DottedMap(first))).toBe(true);
  });
});

describe('getMapJSON and the cache', () => {
  it('reads the grid that new DottedMap computed', () => {
    new DottedMap(first);
    let cached = '';
    expect(computes(() => (cached = getMapJSON(first)))).toBe(false);
    // `avoidOuterPins` changes what is written, not the grid.
    expect(computes(() => getMapJSON({ ...first, avoidOuterPins: true }))).toBe(
      false,
    );

    clearCache();
    expect(getMapJSON(first)).toBe(cached);
  });

  it('fills the cache for new DottedMap', () => {
    expect(computes(() => getMapJSON(first))).toBe(true);
    expect(computes(() => getMapJSON(first))).toBe(false);
    expect(computes(() => new DottedMap(first))).toBe(false);
  });

  it('writes no pin of a map with the same settings', () => {
    const settings = { height: 24 };
    const before = getMapJSON(settings);
    const map = new DottedMap(settings);
    expect(map.addPin({ lat: 48.8566, lng: 2.3522 })).toBeDefined();
    expect(getMapJSON(settings)).toBe(before);
  });
});

// setkernel/dotted-map-next#54. A cell is tested only against the polygons
// whose bounding box holds it: where no box reaches, no test runs.
describe('A grid over open sea', () => {
  it('runs no point-in-polygon test and has no dots', () => {
    // The South Atlantic, between Brazil and Namibia.
    const sea: Settings = {
      height: 20,
      region: { lat: { min: -40, max: -10 }, lng: { min: -30, max: -10 } },
    };
    let dots: unknown[] = [];
    expect(computes(() => (dots = new DottedMap(sea).getPoints()))).toBe(false);
    expect(dots).toEqual([]);
  });
});

// setkernel/dotted-map-next#55.
describe('The country outlines', () => {
  it('are decoded once, for the first grid that is built and not on import', async () => {
    vi.resetModules();
    outlines.reads = 0;
    const { default: FreshMap } = await import('../src/with-countries.js');
    expect(outlines.reads).toBe(0);
    // The country codes are checked without the outlines.
    expect(() => new FreshMap({ height: 4, countries: ['XX'] })).toThrow(
      'Invalid country codes: XX',
    );
    expect(outlines.reads).toBe(0);

    expect(new FreshMap(first).getPoints().length).toBeGreaterThan(0);
    expect(outlines.reads).toBe(1);
    new FreshMap(second);
    new FreshMap({ height: 4, countries: ['FRA'] });
    expect(outlines.reads).toBe(1);
  });
});
