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
import DottedMapWithoutCountries, {
  equalEarth,
  equirectangular,
  gallPeters,
  mercator,
  miller,
  mollweide,
  orthographic,
  robinson,
  sinusoidal,
  vanDerGrinten,
} from '../src/without-countries.js';
import type {
  Grid,
  MapSettings,
  Pin,
  Point,
  ProjectionName,
} from '../src/with-countries.js';
import dottedMap from './fixtures/dotted-map-3.1.0-projections.json';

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

// dotted-map 3.x's `projection` (setkernel/dotted-world-map#174). The fixture
// is dotted-map 3.1.0's own output, written by
// scripts/projection-fixtures.mjs: for each of its ten projections and three
// settings, the map's width and, for each city, the cell that `getPin` gives,
// the `lat` and `lng` of that cell, and whether the cell has a dot. Ours puts
// every city in the same cell, from the main entry and from a precomputed
// map. `lat` and `lng` are compared to 1e-7 of a degree: proj4's inverse of
// Equal Earth is a series, 2e-8 of a degree off.
const MATHS = {
  mercator,
  equirectangular,
  robinson,
  equalEarth,
  mollweide,
  miller,
  sinusoidal,
  orthographic,
  gallPeters,
  vanDerGrinten,
};

// The cell of a dot or a pin, its column and row, on the map's grid.
const cellOf = (grid: string, { x, y }: { x: number; y: number }) =>
  `${Math.floor(x)};${Math.round(y / (grid === 'diagonal' ? Math.sqrt(3) / 2 : 1))}`;

describe.each(
  dottedMap.maps.map((recorded) => ({
    ...recorded,
    settings: recorded.settings as MapSettings & { grid: Grid },
    name: recorded.settings.projection.name,
    center: JSON.stringify(recorded.settings.projection.center ?? 'none'),
  })),
)(
  'The $name projection with centre $center on the $settings.grid grid, as dotted-map 3.1.0 draws it',
  ({ settings, width, cities }) => {
    const map = new DottedMap(settings);
    const precomputed = new DottedMapWithoutCountries({
      map: JSON.parse(getMapJSON(settings)),
      projection: MATHS[settings.projection!.name],
    });
    const dots = new Set(
      map.getPoints().map((point) => cellOf(settings.grid, point)),
    );

    it(`is ${width} columns wide`, () => {
      expect(map.image.width).toBe(width);
      expect(precomputed.image.width).toBe(width);
    });

    it.each(Object.entries(cities))(
      'puts %s in the same cell',
      (city, cell) => {
        const place = dottedMap.cities[city as keyof typeof dottedMap.cities];
        for (const pin of [map.getPin(place), precomputed.getPin(place)]) {
          if (cell === null) {
            expect(pin).toBeUndefined();
            continue;
          }
          expect([pin?.x, pin?.y]).toEqual([cell.x, cell.y]);
          expect(pin?.lat).toBeCloseTo(cell.lat, 7);
          expect(pin?.lng).toBeCloseTo(cell.lng, 7);
          expect(dots.has(cellOf(settings.grid, cell))).toBe(cell.dot);
        }
      },
    );
  },
);

describe('The projection setting', () => {
  it('is stored in the precomputed map, with its centre in full', () => {
    const json = JSON.parse(
      getMapJSON({ height: 10, projection: { name: 'robinson' } }),
    );
    expect(json.projection).toEqual({
      name: 'robinson',
      center: { lat: 0, lng: 0 },
    });
    // A map with no projection is spherical Web Mercator, as in 2.0, and
    // says nothing of one.
    expect(JSON.parse(getMapJSON({ height: 10 }))).not.toHaveProperty(
      'projection',
    );
  });

  it("draws 'mercator' on the ellipsoid, as dotted-map does, and none in spherical Web Mercator", () => {
    const rows = (settings: MapSettings) =>
      JSON.parse(getMapJSON(settings)).rows;
    const region = {
      lat: { min: -80, max: 80 },
      lng: { min: -179, max: 179 },
    };
    expect(rows({ height: 60, region })).not.toEqual(
      rows({ height: 60, region, projection: { name: 'mercator' } }),
    );
  });

  it.each([
    [{ name: 'robinson' }, { name: 'robinson', center: { lat: 0, lng: 0 } }],
    // Only the orthographic globe has a centre latitude.
    [
      { name: 'mollweide', center: { lat: 0, lng: 30 } },
      { name: 'mollweide', center: { lng: 30 } },
    ],
  ])('reads %o as %o', (short, full) => {
    const svg = (projection: object) =>
      new DottedMap({
        height: 20,
        projection: projection as MapSettings['projection'],
      }).getSVG();
    expect(svg(short)).toBe(svg(full));
  });

  it.each([
    ['a name it does not know', { name: 'mercator3857' }, RangeError],
    ['no name', {}, RangeError],
    ['a string', 'robinson', TypeError],
    ['null', null, TypeError],
    [
      'a centre that is not an object',
      { name: 'robinson', center: 10 },
      TypeError,
    ],
    [
      'a centre latitude past a pole',
      { name: 'orthographic', center: { lat: 91, lng: 0 } },
      RangeError,
    ],
    [
      'a centre longitude past 180',
      { name: 'robinson', center: { lat: 0, lng: 181 } },
      RangeError,
    ],
    [
      'a centre longitude that is a string',
      { name: 'robinson', center: { lat: 0, lng: '10' } },
      RangeError,
    ],
  ])(
    'throws for %s, from the constructor and getMapJSON',
    (_case, projection, Kind) => {
      const settings = { height: 10, projection } as unknown as MapSettings;
      expect(() => new DottedMap(settings)).toThrow(Kind);
      expect(() => getMapJSON(settings)).toThrow(Kind);
    },
  );

  it('names every projection when the name is unknown', () => {
    expect(
      () =>
        new DottedMap({
          height: 10,
          projection: { name: 'robinsom' as ProjectionName },
        }),
    ).toThrow(
      `projection.name must be one of 'mercator', 'equirectangular', 'robinson', 'equalEarth', 'mollweide', 'miller', 'sinusoidal', 'orthographic', 'gallPeters', 'vanDerGrinten', got "robinsom"`,
    );
  });

  it('takes a region and pins up to the poles, but in Mercator', () => {
    const region = {
      lat: { min: -90, max: 90 },
      lng: { min: -180, max: 180 },
    };
    const map = new DottedMap({
      height: 20,
      region,
      projection: { name: 'equalEarth' },
    });
    expect(map.getPin({ lat: 90, lng: 0 })).toMatchObject({ y: 0 });
    for (const projection of [undefined, { name: 'mercator' as const }]) {
      expect(() => new DottedMap({ height: 20, region, projection })).toThrow(
        RangeError,
      );
      expect(() =>
        new DottedMap({ height: 20, projection }).getPin({ lat: 90, lng: 0 }),
      ).toThrow(RangeError);
    }
  });

  it("gives a pin its own lat and lng when its cell's centre is past the map's edge", () => {
    // Centred on 30°, the map's edge is at -150°. Anchorage, 0.1° east of
    // it, falls in a cell left of the first column, whose centre is west of
    // the edge. dotted-map gives that cell the lat and lng of the other side
    // of the edge, proj4's wrapped longitude; the cell is the same.
    const anchorage = { lat: 61.2181, lng: -149.9003 };
    const map = new DottedMap({
      height: 60,
      projection: { name: 'miller', center: { lat: 0, lng: 30 } },
    });
    expect(map.getPin(anchorage)).toEqual({
      x: -1.5,
      y: 6.928203230275509,
      ...anchorage,
    });
  });

  it('draws no dot off the outline, where proj4 would move it onto the edge', () => {
    // The sinusoidal world narrows to a point at each pole. proj4 takes a
    // position past the edge of its row to the edge, at ±180°: in the rows
    // through Antarctica, that is land all the way across.
    const { rows, width } = JSON.parse(
      getMapJSON({
        height: 30,
        grid: 'vertical',
        region: { lat: { min: -90, max: 90 }, lng: { min: -180, max: 180 } },
        projection: { name: 'sinusoidal' },
      }),
    );
    const dots = (row: number[]) =>
      row.reduce((sum, value, i) => sum + (i % 2 ? value : 0), 0);
    expect(dots(rows.at(-1))).toBeLessThan(width / 4);
  });
});

describe('An orthographic globe', () => {
  const map = new DottedMap({
    height: 30,
    projection: { name: 'orthographic', center: { lat: 20, lng: 0 } },
  });

  it('places no pin on its far side, and stores none', () => {
    const count = map.getPoints().length;
    expect(map.getPin({ lat: -33.8688, lng: 151.2093 })).toBeUndefined();
    expect(map.addPin({ lat: -33.8688, lng: 151.2093 })).toBeUndefined();
    expect(map.getPoints()).toHaveLength(count);
    expect(map.addPin({ lat: 48.8566, lng: 2.3522 })).toBeDefined();
  });

  it('throws for a region it cannot see', () => {
    expect(
      () =>
        new DottedMap({
          height: 30,
          region: { lat: { min: -40, max: -10 }, lng: { min: 120, max: 160 } },
          projection: { name: 'orthographic', center: { lat: 20, lng: 0 } },
        }),
    ).toThrow(RangeError);
  });
});

describe('A precomputed map in a projection', () => {
  const json = JSON.parse(
    getMapJSON({ height: 20, projection: { name: 'robinson' } }),
  );

  it('is drawn without its maths, and needs them for a pin', () => {
    const map = new DottedMapWithoutCountries({ map: json });
    expect(map.getSVG()).toBe(
      new DottedMap({ height: 20, projection: { name: 'robinson' } }).getSVG(),
    );
    expect(() => map.addPin({ lat: 0, lng: 0 })).toThrow(
      'pass projection: robinson',
    );
  });

  it('reads a centre that is left out, or null, as 0, 0', () => {
    const paris = { lat: 48.8566, lng: 2.3522 };
    const expected = new DottedMap({
      height: 20,
      projection: { name: 'robinson' },
    }).getPin(paris);
    for (const center of [undefined, null]) {
      const map = new DottedMapWithoutCountries({
        map: { ...json, projection: { name: 'robinson', center } },
        projection: robinson,
      });
      expect(map.getPin(paris)).toEqual(expected);
    }
  });

  it('refuses the maths of another projection', () => {
    expect(
      () => new DottedMapWithoutCountries({ map: json, projection: mollweide }),
    ).toThrow('projection must be the maths of map.projection');
    expect(
      () =>
        new DottedMapWithoutCountries({
          map: JSON.parse(getMapJSON({ height: 20 })),
          projection: robinson,
        }),
    ).toThrow('none: the map is in Web Mercator');
  });

  it.each([
    ['no name', { center: { lat: 0, lng: 0 } }],
    [
      'a centre that is not a number',
      { name: 'robinson', center: { lat: 'x', lng: 0 } },
    ],
  ])('throws a TypeError for a projection with %s', (_case, projection) => {
    expect(
      () =>
        new DottedMapWithoutCountries({
          map: { ...json, projection },
          projection: robinson,
        }),
    ).toThrow(TypeError);
  });
});
