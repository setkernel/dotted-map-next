// Pins belong to the map they were added to. The grid a map is built from is
// shared with every map of the same settings (the cache), or is the caller's
// own object (the precomputed entry), and no map writes into it.
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type {
  DottedMapInstance,
  Pin,
  Settings,
} from '../src/with-countries.js';

// At height 24 the world has a dot on Paris and none in the mid-Atlantic, on
// both grids; `dotsAt` checks that before each test relies on it.
const PARIS: Pin = { lat: 48.8566, lng: 2.3522 };
const ATLANTIC: Pin = { lat: 0, lng: -30 };
const PIN_COLOR = '#abcdef';

const dotsAt = (map: DottedMapInstance, pin: Pin) => {
  const { x, y } = map.getPin(pin)!;
  return map.getPoints().filter((point) => point.x === x && point.y === y);
};

describe.each(['vertical', 'diagonal'] as const)(
  'Pins on a %s grid',
  (grid) => {
    const settings = { height: 24, grid };

    it('A pin does not show on another map with the same settings', () => {
      const first = new DottedMap(settings);
      const before = first.getPoints();
      expect(dotsAt(first, ATLANTIC)).toHaveLength(0);

      first.addPin({ ...ATLANTIC, svgOptions: { color: PIN_COLOR } });
      first.addPin({ ...PARIS, svgOptions: { color: PIN_COLOR } });
      expect(first.getPoints()).toHaveLength(before.length + 1);
      expect(first.getSVG({})).toContain(PIN_COLOR);

      const second = new DottedMap(settings);
      expect(second.getPoints()).toEqual(before);
      expect(second.getSVG({})).not.toContain(PIN_COLOR);
    });

    it('A pin replaces the dot on its cell, and a second pin the first', () => {
      const map = new DottedMap(settings);
      const count = map.getPoints().length;
      expect(dotsAt(map, PARIS)).toHaveLength(1);

      const pin = map.addPin({ ...PARIS, svgOptions: { color: PIN_COLOR } })!;
      expect(map.getPoints()).toHaveLength(count);
      expect(dotsAt(map, PARIS)).toEqual([pin]);
      const drawn = map.getSVG({}).split(`cx="${pin.x}" cy="${pin.y}"`);
      expect(drawn).toHaveLength(2);
      expect(drawn[1]).toMatch(new RegExp(`^ r="0.5" fill="${PIN_COLOR}"`));

      const second = map.addPin({ ...PARIS, data: 'second' });
      expect(map.getPoints()).toHaveLength(count);
      expect(dotsAt(map, PARIS)).toEqual([second]);
    });

    it('Changing a point from getPoints(), or image.region, changes no other map', () => {
      const first = new DottedMap(settings);
      const points = structuredClone(first.getPoints());
      const region = structuredClone(first.image.region);

      for (const point of first.getPoints()) {
        point.x = -1;
        point.svgOptions = { color: PIN_COLOR };
      }
      first.image.region.lat.min = 0;
      first.image.region.lng = { min: 0, max: 1 };

      const second = new DottedMap(settings);
      expect(second.getPoints()).toEqual(points);
      expect(second.getSVG({})).not.toContain(PIN_COLOR);
      expect(second.image.region).toEqual(region);
    });

    it('The precomputed entry leaves the map it was given as it was', () => {
      const data = JSON.parse(getMapJSON(settings));
      const original = structuredClone(data);

      const map = new DottedMapWithoutCountries({ map: data });
      for (const point of map.getPoints()) point.x = -1;
      map.image.region.lat.min = 0;
      map.addPin({ ...ATLANTIC, svgOptions: { color: PIN_COLOR } });
      map.addPin({ ...PARIS, svgOptions: { color: PIN_COLOR } });

      expect(data).toEqual(original);
      expect(map.getPoints()).toHaveLength(
        Object.keys(original.points).length + 1,
      );
      expect(
        new DottedMapWithoutCountries({ map: data }).getSVG({}),
      ).not.toContain(PIN_COLOR);
    });

    it('A pin replaces its dot when the precomputed points are an array', () => {
      const data = JSON.parse(getMapJSON(settings));
      data.points = Object.values(data.points);

      const map = new DottedMapWithoutCountries({ map: data });
      const pin = map.addPin(PARIS);
      expect(map.getPoints()).toHaveLength(data.points.length);
      expect(dotsAt(map, PARIS)).toEqual([pin]);
    });
  },
);

describe('Region of a cached grid', () => {
  it('A map keeps no reference to the region object it was given', () => {
    const region = () => ({
      lat: { min: 35, max: 60 },
      lng: { min: -10, max: 30 },
    });
    const given = region();

    const first = new DottedMap({ height: 10, region: given });
    first.image.region.lat.min = 0;
    expect(given).toEqual(region());

    given.lat.max = 50;
    const second = new DottedMap({ height: 10, region: region() });
    expect(second.image.region).toEqual(region());
  });
});

// setkernel/dotted-map-next#43. France at height 40 has 759 dots on the
// vertical grid, and New York is outside it.
const NEW_YORK: Pin = { lat: 40.7, lng: -74 };
const FRANCE: Settings = { height: 40, countries: ['FRA'], grid: 'vertical' };

describe.each([
  ['the main entry', (settings: Settings) => new DottedMap(settings)],
  [
    'the precomputed entry',
    (settings: Settings) =>
      new DottedMapWithoutCountries({
        map: JSON.parse(getMapJSON(settings)),
        avoidOuterPins: settings.avoidOuterPins,
      }),
  ],
])('A pin outside the countries, on %s', (_entry, build) => {
  it('is not stored or drawn with avoidOuterPins: addPin and getPin return undefined', () => {
    const map = build({ ...FRANCE, avoidOuterPins: true });
    const svg = map.getSVG({});
    expect(map.getPoints()).toHaveLength(759);
    expect(svg).not.toContain('cx="0" cy="0"');

    expect(map.getPin(NEW_YORK)).toBeUndefined();
    expect(
      map.addPin({ ...NEW_YORK, svgOptions: { color: PIN_COLOR } }),
    ).toBeUndefined();
    expect(map.getPoints()).toHaveLength(759);
    expect(map.getSVG({})).toBe(svg);
  });

  it('is stored with avoidOuterPins when it is inside the countries', () => {
    const map = build({ ...FRANCE, avoidOuterPins: true });
    const pin = map.addPin({ ...PARIS, svgOptions: { color: PIN_COLOR } });
    expect(pin).toMatchObject(map.getPin(PARIS) ?? {});
    expect(map.getPoints()).toHaveLength(759);
    expect(dotsAt(map, PARIS)).toEqual([pin]);
    expect(map.getSVG({})).toContain(PIN_COLOR);
  });

  it('is stored without avoidOuterPins, at a position outside the viewBox', () => {
    const map = build(FRANCE);
    const pin = map.addPin(NEW_YORK);
    expect(pin?.x).toBeLessThan(0);
    expect(map.getPoints()).toHaveLength(760);
    expect(map.getSVG({})).toContain(`cx="${pin?.x}" cy="${pin?.y}"`);
  });
});

describe('A pin with a bad lat or lng', () => {
  const map = new DottedMap({ height: 24 });

  it.each<[string, unknown, 'lat' | 'lng', ErrorConstructor]>([
    ["lat: 'abc'", { lat: 'abc', lng: 0 }, 'lat', TypeError],
    ['lat: NaN', { lat: NaN, lng: 0 }, 'lat', TypeError],
    ['lat: Infinity', { lat: Infinity, lng: 0 }, 'lat', TypeError],
    ['lat: 90', { lat: 90, lng: 0 }, 'lat', RangeError],
    ['lat: -85.06', { lat: -85.06, lng: 0 }, 'lat', RangeError],
    ["lng: 'abc'", { lat: 0, lng: 'abc' }, 'lng', TypeError],
    ['lng: NaN', { lat: 0, lng: NaN }, 'lng', TypeError],
    ['lng: -Infinity', { lat: 0, lng: -Infinity }, 'lng', TypeError],
    ['lng: 181', { lat: 0, lng: 181 }, 'lng', RangeError],
    ['lng: -180.5', { lat: 0, lng: -180.5 }, 'lng', RangeError],
    ['no lat', { lng: 0 }, 'lat', TypeError],
    ['no lng', { lat: 0 }, 'lng', TypeError],
    ['no argument', undefined, 'lat', TypeError],
  ])(
    '%s: addPin and getPin throw an error that names the field',
    (_name, pin, field, type) => {
      const count = map.getPoints().length;
      for (const method of [map.addPin, map.getPin]) {
        expect(() => method(pin as Pin)).toThrow(type);
        expect(() => method(pin as Pin)).toThrow(
          new RegExp(`^${field} must be `),
        );
      }
      expect(map.getPoints()).toHaveLength(count);
    },
  );

  it('accepts the ends of the Web Mercator range', () => {
    for (const pin of [
      { lat: 85.0511, lng: 180 },
      { lat: -85.0511, lng: -180 },
    ]) {
      const point = map.getPin(pin);
      expect(Number.isFinite(point?.x)).toBe(true);
      expect(Number.isFinite(point?.y)).toBe(true);
    }
  });
});

// setkernel/dotted-map-next#56. Only avoidOuterPins reads the country
// polygons, and they were 79% of the world map's JSON at height 60 on the
// vertical grid.
describe('The country polygons of a precomputed map', () => {
  const WORLD: Settings = { height: 60, grid: 'vertical' };

  it('are left out by getMapJSON: the world at height 60 is under 70,000 B', () => {
    const json = getMapJSON(WORLD);
    expect(JSON.parse(json)).not.toHaveProperty('poly');
    expect(json).not.toContain('Polygon');
    expect(Buffer.byteLength(json)).toBeLessThan(70_000);
  });

  it('are written by getMapJSON with avoidOuterPins: true, and nothing else changes', () => {
    const { poly, ...grid } = JSON.parse(
      getMapJSON({ ...WORLD, avoidOuterPins: true }),
    );
    expect(poly.type).toBe('Feature');
    expect(poly.geometry.type).toBe('MultiPolygon');
    expect(poly.geometry.coordinates.length).toBeGreaterThan(0);
    expect(grid).toEqual(JSON.parse(getMapJSON(WORLD)));
  });

  it('are needed by avoidOuterPins: without them the precomputed entry throws and names the fix', () => {
    const map = JSON.parse(getMapJSON(FRANCE));
    expect(
      () => new DottedMapWithoutCountries({ map, avoidOuterPins: true }),
    ).toThrow('pass avoidOuterPins: true to getMapJSON');

    // Without avoidOuterPins the same map needs no polygons.
    for (const avoidOuterPins of [false, undefined]) {
      const plain = new DottedMapWithoutCountries({ map, avoidOuterPins });
      expect(plain.getPin(NEW_YORK)?.x).toBeLessThan(0);
    }
  });
});
