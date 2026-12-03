// The default grid is diagonal (setkernel/dotted-map-next#72; 1.x: vertical),
// and `grid: 'vertical'` still gives the points of 1.x. The 1.x values below
// were computed from the 1.1.2 source (commit 6703dec).
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type { Settings } from '../src/with-countries.js';

const cells = (settings: Settings) =>
  new DottedMap(settings).getPoints().map(({ x, y }) => [x, y]);

const sha256 = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

// The world at height 60 in 1.1.2: the number of dots, and the SHA-256 of
// the `[x, y]` pairs as JSON.
const WORLD = { height: 60 };
const WORLD_1X = {
  vertical: {
    dots: 2701,
    sha256: '50a2ee101da71099fb39ce3177a92064b977f423423ac2299b6a8aa80f508b7d',
  },
  diagonal: {
    dots: 3085,
    sha256: '0edc0c136792e7edb2e36f81ecc0a26daef321b584ccc359342f2248587dc5ce',
  },
};

// France at height 8 on the vertical grid in 1.1.2, as `[x, y]`.
const FRANCE = { height: 8, countries: ['FRA'] };
const FRANCE_1X_VERTICAL = [
  [4, 1],
  ...[2, 3, 4, 5, 6, 7].map((x) => [x, 2]),
  ...[1, 2, 3, 4, 5, 6].map((x) => [x, 3]),
  ...[2, 3, 4, 5, 6].map((x) => [x, 4]),
  ...[2, 3, 4, 5, 6].map((x) => [x, 5]),
  ...[2, 3, 4, 5, 6].map((x) => [x, 6]),
  [4, 7],
];

describe('The default grid', () => {
  it('is diagonal for new DottedMap({ height: 60 })', () => {
    const points = cells(WORLD);
    expect(points).toHaveLength(WORLD_1X.diagonal.dots);
    expect(sha256(points)).toBe(WORLD_1X.diagonal.sha256);
    expect(points).toEqual(cells({ ...WORLD, grid: 'diagonal' }));
  });

  it('is diagonal for getMapJSON({ height: 60 })', () => {
    const json = getMapJSON(WORLD);
    const map = JSON.parse(json);
    expect(map.grid).toBe('diagonal');
    expect(new DottedMapWithoutCountries({ map }).getPoints()).toHaveLength(
      WORLD_1X.diagonal.dots,
    );
    expect(json).toBe(getMapJSON({ ...WORLD, grid: 'diagonal' }));
  });

  // With 'vertical' as the cache key's default, the second map here would
  // get the diagonal grid that the first one cached.
  it('is the default of the cache key: a map with no grid and a vertical map do not share a grid', () => {
    const byDefault = cells(FRANCE);
    const vertical = cells({ ...FRANCE, grid: 'vertical' });
    expect(vertical).toEqual(FRANCE_1X_VERTICAL);
    expect(byDefault).toEqual(cells({ ...FRANCE, grid: 'diagonal' }));
    expect(byDefault).not.toEqual(vertical);
  });
});

describe("grid: 'vertical'", () => {
  it('gives the points of 1.x for the world at height 60', () => {
    const points = cells({ ...WORLD, grid: 'vertical' });
    expect(points).toHaveLength(WORLD_1X.vertical.dots);
    expect(sha256(points)).toBe(WORLD_1X.vertical.sha256);
  });

  it('gives the points of 1.x in getMapJSON', () => {
    const map = JSON.parse(getMapJSON({ ...FRANCE, grid: 'vertical' }));
    expect(map.grid).toBe('vertical');
    expect(
      new DottedMapWithoutCountries({ map })
        .getPoints()
        .map(({ x, y }) => [x, y]),
    ).toEqual(FRANCE_1X_VERTICAL);
  });
});

// setkernel/dotted-map-next#54. The world at height 200, recorded on main at
// b11a929, where each cell was tested against every polygon of every country.
// The bounding-box check that came after must give the same dots.
// setkernel/dotted-map-next#55. The bundle holds the outlines rounded to 3
// decimals of a degree, and each grid lost one dot on a coast by that: `gone`,
// as `[x, y]`. It lost or gained no other: with that dot put back, the grid is
// the recorded one.
const WORLD_200 = [
  {
    grid: 'vertical',
    dots: 29563,
    sha256: '3e19514a4e604d332cade9dcc07b39fb54186654b7ac05df4f3d245626270228',
    // Row 30, at 146.61° W 60.70° N: Prince William Sound, Alaska.
    gone: [38, 30],
  },
  {
    grid: 'diagonal',
    dots: 34167,
    sha256: 'd74a9d04805d19518b7fce12ad459e53e38373cc022b68fd3f2df569be706557',
    // Row 126, at 60.95° W 9.46° N: the Orinoco delta, Venezuela.
    gone: [138.5, 109.11920087683926],
  },
] as const;

describe.each(WORLD_200)(
  'The world at height 200 on a $grid grid',
  ({ grid, dots, sha256: recorded, gone }) => {
    it(`has the ${dots} dots it had before the bounding-box check, but one`, () => {
      const points = cells({ height: 200, grid });
      expect(points).toHaveLength(dots - 1);
      // The dots are in rows from the top, and from the left in a row.
      const next = points.findIndex(
        ([x, y]) => y > gone[1] || (y === gone[1] && x > gone[0]),
      );
      points.splice(next, 0, [...gone]);
      expect(sha256(points)).toBe(recorded);
    });
  },
);
