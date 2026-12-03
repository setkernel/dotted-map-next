// The 2.0 limits on map settings (#58): finite sizes, the Web Mercator
// range for `region`, and a cap on grid cells.
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import type { Region, Settings } from '../src/with-countries.js';

const region = (lat: Region['lat'], lng: Region['lng']): Settings => ({
  height: 10,
  region: { lat, lng },
});

describe('height and width', () => {
  it.each([
    ['height', NaN],
    ['height', Infinity],
    ['height', 0],
    ['width', NaN],
    ['width', -Infinity],
    ['width', '60'],
  ])('rejects %s: %s with an error that names it', (name, value) => {
    const settings = { height: 10, width: 10, [name]: value } as Settings;
    expect(() => new DottedMap(settings)).toThrow(RangeError);
    expect(() => new DottedMap(settings)).toThrow(
      `${name} must be a positive finite number`,
    );
    expect(() => getMapJSON(settings)).toThrow(name);
  });

  it('requires one of the two', () => {
    const NoArgument = DottedMap as unknown as new () => unknown;
    const getMapJSONNoArgument = getMapJSON as unknown as () => string;
    expect(() => new NoArgument()).toThrow('height or width is required');
    expect(() => new DottedMap({})).toThrow('height or width is required');
    expect(() => getMapJSONNoArgument()).toThrow('height or width is required');
    expect(() => getMapJSON({})).toThrow('height or width is required');
  });

  it('rejects a bad size when the same map is already cached', () => {
    new DottedMap({ height: 12 });
    expect(() => new DottedMap({ height: 12, width: 0 })).toThrow('width');
  });
});

describe('region', () => {
  const lng = { min: -180, max: 180 };
  const lat = { min: -85.0511, max: 85.0511 };

  it.each([
    ['region.lat.max', region({ min: 0, max: 90 }, lng)],
    ['region.lat.min', region({ min: -90, max: 0 }, lng)],
    ['region.lat.min', region({ min: NaN, max: 0 }, lng)],
    ['region.lng.max', region(lat, { min: 0, max: 181 })],
    ['region.lng.min', region(lat, { min: -181, max: 0 })],
  ])('rejects %s outside the Web Mercator range', (field, settings) => {
    expect(() => new DottedMap(settings)).toThrow(RangeError);
    expect(() => new DottedMap(settings)).toThrow(`${field} must be between`);
  });

  it('accepts the whole Web Mercator range', () => {
    const map = new DottedMap(region(lat, lng));
    expect(map.image.width).toBe(10);
    expect(map.getPoints().length).toBeGreaterThan(0);
  });

  it('accepts a country whose own box passes the latitude limit', () => {
    const map = new DottedMap({ height: 10, countries: ['ATA'] });
    expect(map.getPoints().length).toBeGreaterThan(0);
  });
});

describe('cell limit', () => {
  // Each of these would run for minutes if the grid loop started, so the
  // test timeout shows that the check comes first.
  it('rejects the world map at height 2000 with the computed size', () => {
    const settings: Settings = { height: 2000, grid: 'vertical' };
    expect(() => new DottedMap(settings)).toThrow(RangeError);
    expect(() => new DottedMap(settings)).toThrow(
      /\d+ columns × 2000 rows = \d+ cells, above the limit of 1000000/,
    );
  });

  it('counts the rows of the diagonal grid', () => {
    const settings: Settings = { height: 1000, width: 1000, grid: 'diagonal' };
    expect(() => new DottedMap(settings)).toThrow(
      '1000 columns × 1155 rows = 1155000 cells',
    );
  });

  it('applies to getMapJSON', () => {
    const settings: Settings = { height: 1001, width: 1000, grid: 'vertical' };
    expect(() => getMapJSON(settings)).toThrow(
      '1000 columns × 1001 rows = 1001000 cells',
    );
  });
});
