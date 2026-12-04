// A map that getMapJSON precomputed, read by the `without-countries` entry, is
// the map of the main entry: the same points, pins, image and SVG
// (setkernel/dotted-map-next#32).
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type { MapData, Pin, Settings } from '../src/with-countries.js';

const GRIDS = ['vertical', 'diagonal'] as const;
const MAPS: [string, Settings][] = [
  ['the world', { height: 24 }],
  ['France', { height: 12, countries: ['FRA'] }],
  [
    'a region',
    {
      height: 12,
      region: { lat: { min: 36, max: 42 }, lng: { min: -9, max: -1 } },
    },
  ],
];
const CASES = GRIDS.flatMap((grid) =>
  MAPS.map(([name, settings]) => [name, grid, { ...settings, grid }] as const),
);

// Through a string, as a precomputed map is stored.
const precomputed = (settings: Settings) =>
  new DottedMapWithoutCountries({
    map: JSON.parse(getMapJSON(settings)),
    avoidOuterPins: settings.avoidOuterPins,
  });

// Paris and Madrid, then one pin every 15° by 20°: on land and at sea, inside
// each map above and outside it. Each has its own data, colour and radius.
const PINS: Pin[] = [
  { lat: 48.8566, lng: 2.3522 },
  { lat: 40.4168, lng: -3.7038 },
];
for (let lat = -50; lat <= 70; lat += 15) {
  for (let lng = -170; lng <= 170; lng += 20) PINS.push({ lat, lng });
}
PINS.forEach((pin, index) => {
  pin.data = { index };
  pin.svgOptions = { color: '#d6ff79', radius: 0.1 + index / 1000 };
});

const svgSettings = { shape: 'hexagon', color: '#423B38' } as const;

describe.each(CASES)(
  '%s on the %s grid, precomputed',
  (_name, grid, settings) => {
    it('has the points, the image and the SVG of the main entry', () => {
      const full = new DottedMap(settings);
      const light = precomputed(settings);

      expect(light.getPoints().length).toBeGreaterThan(0);
      expect(light.getPoints()).toEqual(full.getPoints());
      expect(light.image).toEqual(full.image);
      expect(light.getSVG(svgSettings)).toBe(full.getSVG(svgSettings));
    });

    it('holds the version, the grid, the size, the region and the dots of each row as runs (setkernel/dotted-map-next#57)', () => {
      const map = JSON.parse(getMapJSON(settings));
      const full = new DottedMap(settings);
      const ystep = grid === 'diagonal' ? Math.sqrt(3) / 2 : 1;

      // 1.x wrote each dot as `"x;y": { x, y }`, and seven numbers that follow
      // from the region and the grid.
      expect(Object.keys(map)).toEqual([
        'version',
        'grid',
        'width',
        'height',
        'region',
        'rows',
        'countries',
        'countryRuns',
      ]);
      expect(map).toMatchObject({ version: 2, grid, ...full.image });

      // One array for each row of the grid. A run is the column of its first
      // dot, then its number of dots, and a gap comes before the next run.
      expect(map.rows).toHaveLength(Math.ceil(map.height / ystep));
      const dots: { x: number; y: number }[] = [];
      map.rows.forEach((runs: number[], row: number) => {
        const shift = grid === 'diagonal' && row % 2 === 0 ? 0.5 : 0;
        expect(runs.length % 2).toBe(0);
        let end = -1;
        for (let i = 0; i < runs.length; i += 2) {
          const [start, length] = [runs[i], runs[i + 1]];
          expect(start).toBeGreaterThan(end);
          expect(length).toBeGreaterThanOrEqual(1);
          end = start + length;
          for (let column = start; column < end; column += 1) {
            dots.push({ x: column + shift, y: row * ystep });
          }
        }
        expect(end).toBeLessThanOrEqual(Math.ceil(map.width));
      });
      expect(dots).toEqual(full.getPoints());
    });

    it('places each pin on the cell the main entry places it on', () => {
      const full = new DottedMap(settings);
      const light = precomputed(settings);
      const cells = PINS.map((pin) => light.getPin(pin));

      expect(cells).toEqual(PINS.map((pin) => full.getPin(pin)));
      expect(cells.every((cell) => Number.isFinite(cell?.x))).toBe(true);
    });

    it('holds the same points after the same pins, and no pin of another map (setkernel/dotted-map-next#42)', () => {
      const full = new DottedMap(settings);
      const dots = full.getPoints();
      for (const pin of PINS) full.addPin(pin);
      expect(full.getPoints().length).toBeGreaterThan(dots.length);

      // 1.x: the pins above were in the grid that getMapJSON writes.
      const light = precomputed(settings);
      expect(light.getPoints()).toEqual(dots);

      for (const pin of PINS) light.addPin(pin);
      expect(light.getPoints()).toEqual(full.getPoints());
      expect(light.getSVG(svgSettings)).toBe(full.getSVG(svgSettings));
      expect(precomputed(settings).getPoints()).toEqual(dots);
    });

    it('with avoidOuterPins, stores the pins the main entry stores and no other (setkernel/dotted-map-next#43)', () => {
      const strict = { ...settings, avoidOuterPins: true };
      const full = new DottedMap(strict);
      const light = precomputed(strict);

      const placed = PINS.map((pin) => light.addPin(pin));
      expect(placed).toEqual(PINS.map((pin) => full.addPin(pin)));
      // Paris is on land in each map, and most of the other pins are at sea.
      expect(placed[0]).toMatchObject({ data: { index: 0 } });
      expect(
        placed.filter((point) => point === undefined).length,
      ).toBeGreaterThan(PINS.length / 2);

      // 1.x stored a rejected pin as a point with no position.
      expect(light.getPoints()).toEqual(full.getPoints());
      for (const { x, y } of light.getPoints()) {
        expect([typeof x, typeof y]).toEqual(['number', 'number']);
      }
      expect(light.getSVG(svgSettings)).toBe(full.getSVG(svgSettings));
    });
  },
);

// setkernel/dotted-map-next#57: the four maps the format was measured on. A
// grid at height 200 takes about 3 s to compute, and over 30 s under coverage.
describe.each(GRIDS)(
  'the world on the %s grid, in the compact format',
  (grid) => {
    it.each([60, 200])(
      'at height %d has the points of the main entry',
      (height) => {
        const settings = { height, grid };
        const points = new DottedMap(settings).getPoints();

        expect(points.length).toBeGreaterThan(2000);
        expect(precomputed(settings).getPoints()).toEqual(points);
      },
      300_000,
    );

    it('at height 60 is under 7,000 B without the polygons', () => {
      // 1.x, points only: 64,135 B on the vertical grid, 124,200 B on the
      // diagonal one. Without the country of each dot
      // (setkernel/dotted-map-next#73): under 3,000 B.
      const json = getMapJSON({ height: 60, grid });
      expect(json).not.toContain('Polygon');
      expect(Buffer.byteLength(json)).toBeLessThan(7000);
    });
  },
);

// What getMapJSON wrote before the format had a version (1.x, and main up to
// b11a929) for the world at `height: 2, width: 2` on the vertical grid,
// without its polygons.
const MAP_OF_1X = {
  points: { '0;0': { x: 0, y: 0 }, '1;1': { x: 1, y: 1 } },
  X_MIN: -19926188.85199597,
  Y_MIN: -7558415.656081783,
  X_MAX: 19926188.85199597,
  Y_MAX: 11402272.159297233,
  X_RANGE: 39852377.70399194,
  Y_RANGE: 18960687.815379016,
  region: { lat: { min: -56, max: 71 }, lng: { min: -179, max: 179 } },
  grid: 'vertical',
  height: 2,
  width: 2,
  ystep: 1,
};
const REGENERATE = 'regenerate the map with getMapJSON from 2.x';

describe('A map in a format that is not version 2 (setkernel/dotted-map-next#57)', () => {
  const build = (map: unknown) => () =>
    new DottedMapWithoutCountries({ map: map as MapData });

  it('made by 1.x, with no version and a points object, throws the regenerate error', () => {
    expect(build(MAP_OF_1X)).toThrow(
      `map.version must be 2, got undefined: ${REGENERATE}`,
    );
  });

  it.each<[string, unknown, string]>([
    ['an older version', 1, '1'],
    ['a newer version', 3, '3'],
    ['the version as a string', '2', '"2"'],
    ['a version that is not a number', null, 'object'],
  ])('with %s throws the regenerate error', (_name, version, got) => {
    const map = { ...JSON.parse(getMapJSON({ height: 12 })), version };
    expect(build(map)).toThrow(
      `map.version must be 2, got ${got}: ${REGENERATE}`,
    );
  });
});

// setkernel/dotted-map-next#73: the JSON holds the country of each dot, and
// the `without-countries` entry draws the groups of the main entry from it.
describe('The country of each dot in a precomputed map', () => {
  const paris = { lat: 48.8566, lng: 2.3522 };

  it.each<[string, Settings]>([
    ['the world', { height: 60 }],
    ['France and Germany', { height: 30, countries: ['FRA', 'DEU'] }],
  ])(
    'on %s, gives the dot of Paris the country FRA, and the SVG of the main entry',
    (_name, settings) => {
      const full = new DottedMap(settings);
      const map: MapData = JSON.parse(getMapJSON(settings));
      expect(map.countries).toContain('FRA');
      expect(map.countries).toContain('DEU');

      // The country of each dot, from the runs.
      const countryOfDot: string[] = [];
      for (let i = 0; i < map.countryRuns!.length; i += 2) {
        const country = map.countries![map.countryRuns![i]];
        for (let dot = 0; dot < map.countryRuns![i + 1]; dot += 1) {
          countryOfDot.push(country);
        }
      }
      const points = full.getPoints();
      expect(countryOfDot).toHaveLength(points.length);
      const { x, y } = full.getPin(paris)!;
      const dot = points.findIndex((point) => point.x === x && point.y === y);
      expect(dot).not.toBe(-1);
      expect(countryOfDot[dot]).toBe('FRA');

      const svg = full.getSVG();
      expect(svg).toContain('<g data-country="FRA">');
      const light = new DottedMapWithoutCountries({ map });
      expect(light.getSVG()).toBe(svg);
      // The colours of countries too (setkernel/dotted-map-next#74).
      const countryColors = { FRA: '#e11d48', DEU: 'rgb(0 0 255)' };
      expect(light.getSVG({ countryColors })).toBe(
        full.getSVG({ countryColors }),
      );
    },
  );

  // 1.x maps have no version and are refused (setkernel/dotted-map-next#57):
  // this is a map in the format of 2.0 from before the country fields.
  it('draws the dots of a map with no country data in one group with no data-country, and the pins after them', () => {
    const settings = { height: 12, countries: ['FRA', 'DEU'] };
    const { countries, countryRuns, ...map } = JSON.parse(getMapJSON(settings));
    expect(countries).toEqual(expect.any(Array));
    expect(countryRuns).toEqual(expect.any(Array));
    const light = new DottedMapWithoutCountries({ map });
    const full = new DottedMap(settings);
    for (const pin of PINS.slice(0, 2)) {
      light.addPin(pin);
      full.addPin(pin);
    }
    expect(light.getPoints()).toEqual(full.getPoints());

    const svg = light.getSVG();
    expect(svg.match(/<\/?g\b[^>]*>/g)).toEqual([
      '<g fill="currentColor">',
      '<g>',
      '</g>',
      '<g data-pin="">',
      '</g>',
      '</g>',
    ]);
    // The same dots and pins as the main entry draws, grouped otherwise.
    const shapes = (drawn: string) =>
      (drawn.match(/<circle [^>]*\/>/g) ?? []).sort();
    expect(shapes(svg)).toEqual(shapes(full.getSVG()));
    expect(shapes(svg)).toHaveLength(full.getPoints().length);
  });

  // Italy at height 5 has 4 dots: `countries: ['ITA']`, `countryRuns: [0, 4]`.
  const italy = () => JSON.parse(getMapJSON({ height: 5, countries: ['ITA'] }));

  it('of Italy at height 5 is one run of 4 dots, and two runs of the same country are read as well', () => {
    expect(italy()).toMatchObject({ countries: ['ITA'], countryRuns: [0, 4] });
    const map = { ...italy(), countryRuns: [0, 1, 0, 3] };
    expect(new DottedMapWithoutCountries({ map }).getSVG()).toBe(
      new DottedMap({ height: 5, countries: ['ITA'] }).getSVG(),
    );
  });

  it.each<[string, Record<string, unknown>]>([
    ['countries alone', { countryRuns: undefined }],
    ['countryRuns alone', { countries: undefined }],
    ['countries that is not an array', { countries: 'ITA' }],
    ['countryRuns that is not an array', { countryRuns: '0,4' }],
    ['runs that leave a dot out', { countryRuns: [0, 3] }],
    ['runs past the last dot', { countryRuns: [0, 5] }],
    ['a run with no number of dots', { countryRuns: [0, 4, 0] }],
    ['a run of no dot', { countryRuns: [0, 0, 0, 4] }],
    ['half a dot', { countryRuns: [0, 3.5, 0, 0.5] }],
    ['an index past the last country', { countryRuns: [1, 4] }],
    ['a negative index', { countryRuns: [-1, 4] }],
    ['an id with a space', { countries: ['IT A'] }],
    ['an empty id', { countries: [''] }],
    ['an id that is not a string', { countries: [380] }],
  ])('with %s, stops the constructor', (_name, fields) => {
    const refused = () =>
      new DottedMapWithoutCountries({ map: { ...italy(), ...fields } });
    expect(refused).toThrow(TypeError);
    expect(refused).toThrow(
      'map.countries and map.countryRuns must give each dot a country code',
    );
  });
});

describe('getSVG of a precomputed map', () => {
  it.each<[string, (map: DottedMap) => string]>([
    ['getSVG()', (map) => map.getSVG()],
    ['getSVG({})', (map) => map.getSVG({})],
  ])(
    '%s draws the SVG of the main entry, every dot in currentColor (setkernel/dotted-map-next#46)',
    (_call, draw) => {
      // 1.x: getSVG() threw, and getSVG({}) wrote fill="current".
      const settings = { height: 12, countries: ['FRA'] };
      const light = precomputed(settings);
      const svg = draw(light);

      expect(svg).toBe(draw(new DottedMap(settings)));
      expect(svg).toContain('<g fill="currentColor">');
      expect(svg.match(/ r="0\.3"\/>/g)).toHaveLength(light.getPoints().length);
    },
  );
});
