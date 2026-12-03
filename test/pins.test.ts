// Pins belong to the map they were added to. The grid a map is built from is
// shared with every map of the same settings (the cache), or is the caller's
// own object (the precomputed entry), and no map writes into it.
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type { DottedMapInstance, Pin } from '../src/with-countries.js';

// At height 24 the world has a dot on Paris and none in the mid-Atlantic, on
// both grids; `dotsAt` checks that before each test relies on it.
const PARIS: Pin = { lat: 48.8566, lng: 2.3522 };
const ATLANTIC: Pin = { lat: 0, lng: -30 };
const PIN_COLOR = '#abcdef';

const dotsAt = (map: DottedMapInstance, pin: Pin) => {
  const { x, y } = map.getPin(pin);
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

      const pin = map.addPin({ ...PARIS, svgOptions: { color: PIN_COLOR } });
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
