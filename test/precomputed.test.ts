// A map that getMapJSON precomputed, read by the `without-countries` entry, is
// the map of the main entry: the same points, pins, image and SVG
// (setkernel/dotted-map-next#32).
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type { Pin, Settings } from '../src/with-countries.js';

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

    it('is keyed by column and row, and carries the size, the grid and the region', () => {
      const map = JSON.parse(getMapJSON(settings));
      const { image } = new DottedMap(settings);
      const ystep = grid === 'diagonal' ? Math.sqrt(3) / 2 : 1;

      expect(map).toMatchObject({ ...image, grid, ystep });
      const keys = Object.keys(map.points);
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) {
        const [column, row] = key.split(';').map(Number);
        const shift = grid === 'diagonal' && row % 2 === 0 ? 0.5 : 0;
        expect(map.points[key]).toEqual({ x: column + shift, y: row * ystep });
      }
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

    it('reads the output of getPoints, pins included, as the points of a map', () => {
      const full = new DottedMap(settings);
      for (const pin of PINS) full.addPin(pin);
      const points = full.getPoints();

      const map = JSON.parse(getMapJSON(settings));
      const light = new DottedMapWithoutCountries({
        map: { ...map, points: JSON.parse(JSON.stringify(points)) },
      });
      expect(light.getPoints()).toEqual(points);
      expect(light.getSVG(svgSettings)).toBe(full.getSVG(svgSettings));

      // A cell that came with a pin is still one cell: a new pin replaces it.
      const again = light.addPin({ ...PINS[0], data: 'again' });
      expect(light.getPoints()).toHaveLength(points.length);
      expect(light.getPoints().filter(({ data }) => data === 'again')).toEqual([
        again,
      ]);
    });
  },
);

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
      expect(svg.match(/ r="0\.5" fill="currentColor" \/>/g)).toHaveLength(
        light.getPoints().length,
      );
    },
  );
});
