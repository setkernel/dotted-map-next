// `DottedMap` is a class in both entries, exported by name and by default, and
// the type of a pin's `data` is the type argument of its map
// (setkernel/dotted-map-next#60). `npm run typecheck` checks the types here.
import { describe, expect, expectTypeOf, it } from 'vitest';
import DottedMap, {
  DottedMap as NamedDottedMap,
  getMapJSON,
} from '../src/with-countries.js';
import DottedMapWithoutCountries, {
  DottedMap as NamedDottedMapWithoutCountries,
} from '../src/without-countries.js';
import type { GridDot, MapData, Pin, Point } from '../src/with-countries.js';

const PARIS = { lat: 48.8566, lng: 2.3522 };
const settings = { height: 12 };
const map: MapData = JSON.parse(getMapJSON(settings));

interface Office {
  name: string;
}

describe('DottedMap is a class', () => {
  it('is exported by name and by default, in both entries', () => {
    expect(NamedDottedMap).toBe(DottedMap);
    expect(NamedDottedMapWithoutCountries).toBe(DottedMapWithoutCountries);
  });

  it('builds instances of itself, in both entries', () => {
    expect(new DottedMap(settings)).toBeInstanceOf(DottedMap);
    expect(new DottedMapWithoutCountries({ map })).toBeInstanceOf(
      DottedMapWithoutCountries,
    );
  });

  // 1.x built a plain object, whose methods needed no `this`.
  it.each([
    ['the main entry', () => new DottedMap(settings)],
    ['the precomputed entry', () => new DottedMapWithoutCountries({ map })],
  ])('has methods that work when read off a map of %s', (_entry, build) => {
    const { addPin, getPin, getPoints, getSVG } = build();
    const whole = build();

    expect(addPin(PARIS)).toEqual(whole.addPin(PARIS));
    expect([PARIS].map(getPin)).toEqual([whole.getPin(PARIS)]);
    expect(getPoints()).toEqual(whole.getPoints());
    expect(getSVG()).toBe(whole.getSVG());
  });

  it('can be extended: an override is called, and can call the method it overrides', () => {
    class OfficeMap extends DottedMap<Office> {
      override addPin(pin: Pin<Office>) {
        return super.addPin({ data: { name: 'unnamed' }, ...pin });
      }
    }
    const offices = new OfficeMap(settings);
    const { addPin } = offices;

    expect(offices).toBeInstanceOf(OfficeMap);
    expect(offices).toBeInstanceOf(DottedMap);
    expect(offices.addPin(PARIS)?.data).toEqual({ name: 'unnamed' });
    expect(addPin({ ...PARIS, data: { name: 'Paris' } })).toEqual(
      offices.getPoints().find((point) => point.data),
    );
  });
});

describe("The type of a pin's data", () => {
  it('is the type argument of the map, in both entries', () => {
    const offices = new DottedMap<Office>(settings);
    const light = new DottedMapWithoutCountries<Office>({ map });
    const point = offices.addPin({ ...PARIS, data: { name: 'Paris' } });

    expectTypeOf(point).toEqualTypeOf<Point<Office> | undefined>();
    expectTypeOf(point!.data).toEqualTypeOf<Office | undefined>();
    expectTypeOf(offices.getPin(PARIS)).toEqualTypeOf(point);
    expectTypeOf(offices.getPoints()).toEqualTypeOf<
      (GridDot | Point<Office>)[]
    >();
    expectTypeOf(light.addPin(PARIS)).toEqualTypeOf(point);
    expect(point?.data?.name).toBe('Paris');
    expect(offices.getPoints()).toContainEqual(point);

    // @ts-expect-error -- `nmae` is not a field of `Office`
    offices.addPin({ ...PARIS, data: { nmae: 'Paris' } });
    // @ts-expect-error -- nor in the precomputed entry
    light.addPin({ ...PARIS, data: { nmae: 'Paris' } });
  });

  it('is `unknown` for a map with no type argument, which takes any data', () => {
    const plain = new DottedMap(settings);
    const point = plain.addPin({ ...PARIS, data: { name: 'Paris' } });

    expectTypeOf(point!.data).toBeUnknown();
    expect(plain.addPin({ ...PARIS, data: 'Paris' })?.data).toBe('Paris');

    // A function that takes any map takes a map with a type argument.
    const count = (any: DottedMap) => any.getPoints().length;
    expect(count(new DottedMap<Office>(settings))).toBeGreaterThan(0);
  });
});

// A dot of the grid is `{ x, y }` alone; only a pin has `lat`, `lng`, `data`
// and `svgOptions` (setkernel/dotted-map-next#156).
describe('A point of getPoints()', () => {
  it.each([
    ['the main entry', () => new DottedMap<Office>(settings)],
    [
      'the precomputed entry',
      () => new DottedMapWithoutCountries<Office>({ map }),
    ],
  ])('has `lat` and `lng` only once it is checked, in %s', (_entry, build) => {
    const offices = build();
    offices.addPin({ ...PARIS, data: { name: 'Paris' } });
    const points = offices.getPoints();
    const [dot] = points;

    expect(Object.keys(dot)).toEqual(['x', 'y']);
    // @ts-expect-error -- a dot of the grid has no `lat`
    expect(() => dot.lat.toFixed(2)).toThrow(TypeError);

    const pin = points.find((point) => point.lat !== undefined);
    expect(pin?.data).toEqual({ name: 'Paris' });
    if (pin?.lat !== undefined) {
      expectTypeOf(pin).toEqualTypeOf<Point<Office>>();
      expect(pin.lat.toFixed(2)).toMatch(/^-?\d+\.\d\d$/);
      expect(Number.isFinite(pin.lng)).toBe(true);
    }
  });

  it('is a pin point from addPin() and getPin(), with `lat` and `lng`', () => {
    const offices = new DottedMap<Office>(settings);

    expectTypeOf(offices.addPin(PARIS)!.lat).toBeNumber();
    expectTypeOf(offices.getPin(PARIS)!.lng).toBeNumber();
  });
});
