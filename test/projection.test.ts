// The Web Mercator projection behind the grid and the pins
// (setkernel/dotted-map-next#52). Every value here was recorded on main at
// 97e0473, where proj4 2.22.0 did the projection, so these tests hold the
// built-in maths to the same dots and the same pins. The default grid was
// 'vertical' then (setkernel/dotted-map-next#72 made it 'diagonal'), so a map
// whose values were recorded on the default names 'vertical' here.
//
// `x` and `y` are grid positions and are compared exactly. `lat` and `lng`
// are compared to nine decimal places of a degree, under a millimetre on the
// ground: `lat` comes out of `Math.exp` and `Math.atan`, whose last bit an
// engine may round differently.
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type { Grid, Pin, Point } from '../src/with-countries.js';

const expectPoint = (point: Point | undefined, recorded: Point) => {
  expect([point?.x, point?.y]).toEqual([recorded.x, recorded.y]);
  expect(point?.lat).toBeCloseTo(recorded.lat, 9);
  expect(point?.lng).toBeCloseTo(recorded.lng, 9);
};

const PARIS: Pin = { lat: 48.8566, lng: 2.3522 };
const NEW_YORK: Pin = { lat: 40.7128, lng: -74.006 };
const SYDNEY: Pin = { lat: -33.8688, lng: 151.2093 };

const WORLD: { grid: Grid; dots: number; cities: [string, Pin, Point][] }[] = [
  {
    grid: 'vertical',
    dots: 2701,
    cities: [
      [
        'Paris',
        PARIS,
        { x: 64, y: 16, lat: 49.418009115290204, lng: 2.841269841269842 },
      ],
      [
        'New York',
        NEW_YORK,
        { x: 37, y: 20, lat: 41.47085615081805, lng: -73.87301587301587 },
      ],
      [
        'Sydney',
        SYDNEY,
        { x: 116, y: 49, lat: -34.397405765400144, lng: 150.5873015873016 },
      ],
    ],
  },
  {
    grid: 'diagonal',
    dots: 3085,
    cities: [
      [
        'Paris',
        PARIS,
        {
          x: 64,
          y: 16.454482671904334,
          lat: 48.571516577512575,
          lng: 2.841269841269842,
        },
      ],
      [
        'New York',
        NEW_YORK,
        {
          x: 36.5,
          y: 20.784609690826528,
          lat: 39.780506988336796,
          lng: -75.2936507936508,
        },
      ],
      [
        'Sydney',
        SYDNEY,
        {
          x: 116.5,
          y: 48.49742261192856,
          lat: -33.21193984848037,
          lng: 152.0079365079365,
        },
      ],
    ],
  },
];

describe.each(WORLD)(
  'The world at height 60 on a $grid grid',
  ({ grid, dots, cities }) => {
    const map = new DottedMap({ height: 60, grid });

    it(`has ${dots} dots`, () => {
      expect(map.getPoints()).toHaveLength(dots);
    });

    it.each(cities)('getPin places %s', (_city, pin, recorded) => {
      expectPoint(map.getPin(pin), recorded);
    });
  },
);

describe('A pin on the 180th meridian', () => {
  it('snaps to a cell past the meridian, whose lng is given from the other side', () => {
    const map = new DottedMap({ height: 60, grid: 'diagonal' });
    expectPoint(map.getPin({ lat: 0, lng: 180 }), {
      x: 126.5,
      y: 36.373066958946424,
      lat: -0.8267264912075671,
      lng: -179.57936507936506,
    });
  });

  it('keeps lng: 180 for a cell on the meridian', () => {
    const map = new DottedMap({
      height: 20,
      grid: 'vertical',
      region: {
        lat: { min: -85.0511, max: 85.0511 },
        lng: { min: -180, max: 180 },
      },
    });
    // The cell's lng comes out as 180.00000000000003, and that rounding error
    // past the meridian does not send it to -180.
    expectPoint(map.getPin({ lat: 0, lng: 180 }), {
      x: 20,
      y: 10,
      lat: 0,
      lng: 180,
    });
  });
});

describe('A pin at lng: -0', () => {
  it('gets x: 0 and not -0, which toEqual tells apart', () => {
    const map = new DottedMap({
      height: 20,
      grid: 'vertical',
      region: { lat: { min: 0, max: 40 }, lng: { min: 0, max: 40 } },
    });
    expectPoint(map.getPin({ lat: 10, lng: -0 }), {
      x: 0,
      y: 15,
      lat: 10.862218244955702,
      lng: 0,
    });
  });
});

// The precomputed entry rebuilds the projection values from the region
// (setkernel/dotted-map-next#57). 1.x read `X_MIN`, `Y_MAX`, `X_RANGE`,
// `Y_RANGE` and `ystep` from the map.
describe('A pin on a precomputed map that cannot place it', () => {
  const lat = { min: 0, max: 40 };
  const lng = { min: 0, max: 40 };

  it.each([
    ['no height', { lat: { min: 10, max: 10 }, lng }],
    ['no width', { lat, lng: { min: 10, max: 10 } }],
    ['the South Pole, which has no value', { lat: { min: -90, max: 40 }, lng }],
  ])(
    'with a region of %s: addPin and getPin throw, and no pin is stored',
    (_name, region) => {
      const data = { ...JSON.parse(getMapJSON({ height: 10 })), region };

      const map = new DottedMapWithoutCountries({ map: data });
      const count = map.getPoints().length;
      for (const method of [map.addPin, map.getPin]) {
        expect(() => method(PARIS)).toThrow(TypeError);
      }
      expect(map.getPoints()).toHaveLength(count);
    },
  );

  it.each([
    ['lat', 'min'],
    ['lat', 'max'],
    ['lng', 'min'],
    ['lng', 'max'],
  ] as const)(
    'without map.region.%s.%s: the constructor throws a TypeError that names it',
    (axis, bound) => {
      const data = JSON.parse(getMapJSON({ height: 10 }));
      delete data.region[axis][bound];

      const build = () => new DottedMapWithoutCountries({ map: data });
      expect(build).toThrow(TypeError);
      expect(build).toThrow(
        `map.region.${axis}.${bound} must be a finite number`,
      );
    },
  );
});
