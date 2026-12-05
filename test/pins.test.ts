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
      // getSVG writes `y` with at most 3 decimals; on the diagonal grid it
      // has more (setkernel/dotted-map-next#51).
      const drawn = map
        .getSVG({})
        .split(`cx="${pin.x}" cy="${Number(pin.y.toFixed(3))}"`);
      expect(drawn).toHaveLength(2);
      expect(drawn[1]).toMatch(new RegExp(`^ r="0.6" fill="${PIN_COLOR}"`));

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
        new DottedMap(settings).getPoints().length + 1,
      );
      expect(
        new DottedMapWithoutCountries({ map: data }).getSVG({}),
      ).not.toContain(PIN_COLOR);
    });
  },
);

// setkernel/dotted-map-next#82: a pin with no radius of its own is drawn at
// twice the map's radius, so that it can be told from a dot.
describe.each([
  ['the main entry', (settings: Settings) => new DottedMap(settings)],
  [
    'the precomputed entry',
    (settings: Settings) =>
      new DottedMapWithoutCountries({ map: JSON.parse(getMapJSON(settings)) }),
  ],
])('The size of a pin, on %s', (_entry, build) => {
  // The element drawn for a point of radius `r`, as getSVG writes it: each
  // number with at most 3 decimals, and a `fill` only for a pin's own colour,
  // since the map's colour is on the group (setkernel/dotted-map-next#51).
  // `index` is a pin's `data-index`: a dot has none.
  const short = (value: number) => Number(value.toFixed(3));
  const drawn = (
    shape: 'circle' | 'hexagon',
    { x, y }: { x: number; y: number },
    r: number,
    fill?: string,
    index?: number,
  ) => {
    const attribute =
      (fill === undefined ? '' : ` fill="${fill}"`) +
      (index === undefined ? '' : ` data-index="${index}"`);
    if (shape === 'circle') {
      return `<circle cx="${short(x)}" cy="${short(y)}" r="${short(r)}"${attribute}/>`;
    }
    const h = r / Math.sqrt(3);
    const corners = [
      [x + r, y - h],
      [x + r, y + h],
      [x, y + 2 * h],
      [x - r, y + h],
      [x - r, y - h],
      [x, y - 2 * h],
    ];
    return `<polygon points="${corners
      .map((corner) => corner.map(short).join(','))
      .join(' ')}"${attribute}/>`;
  };

  it.each(['circle', 'hexagon'] as const)(
    'is twice the map radius by default, and its own when it has one: %s',
    (shape) => {
      const map = build({ height: 24 });
      const dot = map.getPoints()[0];
      const plain = map.addPin(PARIS)!;
      const coloured = map.addPin({
        ...ATLANTIC,
        svgOptions: { color: PIN_COLOR },
      })!;
      const own = map.addPin({
        lat: -23.55,
        lng: -46.63,
        svgOptions: { radius: 0.1 },
      })!;
      const zero = map.addPin({
        lat: 40.4168,
        lng: -3.7038,
        svgOptions: { radius: 0 },
      })!;

      // No setting: dots of 0.3 and pins of 0.6, in currentColor.
      const svg = map.getSVG({ shape });
      expect(svg).toContain('<g fill="currentColor">');
      expect(svg).toContain(drawn(shape, dot, 0.3));
      expect(svg).toContain(drawn(shape, plain, 0.6, undefined, 0));
      expect(svg).toContain(drawn(shape, coloured, 0.6, PIN_COLOR, 1));
      expect(svg).toContain(drawn(shape, own, 0.1, undefined, 2));
      expect(svg).toContain(drawn(shape, zero, 0, undefined, 3));

      // The default follows the map's radius, and the pin takes its colour.
      const small = map.getSVG({ shape, radius: 0.22, color: '#123' });
      expect(small).toContain('<g fill="#123">');
      expect(small).toContain(drawn(shape, dot, 0.22));
      expect(small).toContain(drawn(shape, plain, 0.44, undefined, 0));
      expect(small).toContain(drawn(shape, coloured, 0.44, PIN_COLOR, 1));
      expect(small).toContain(drawn(shape, own, 0.1, undefined, 2));
      expect(small).toContain(drawn(shape, zero, 0, undefined, 3));
    },
  );
});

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

// What getPin, addPin and getPoints return on each grid
// (setkernel/dotted-map-next#32).

// A square in degrees around 0,0. Web Mercator is linear in longitude, so on a
// map 20 wide a column is 4° and lng 9 is x = 12.25. The equator is the middle
// of the height. The cells in the table below follow from that by hand.
const SQUARE = { lat: { min: -40, max: 40 }, lng: { min: -40, max: 40 } };
const YSTEP = Math.sqrt(3) / 2;

// The spherical Mercator projection, written out here so that the latitude of
// a row is not read from the code under test.
const mercator = (lat: number) =>
  Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const latitudeOfRow = (y: number, height: number) =>
  (Math.atan(Math.sinh(mercator(40) * (1 - (2 * y) / height))) * 180) / Math.PI;

describe('getPin returns the nearest cell, and the lat and lng of that cell', () => {
  it.each([
    // Vertical: the equator is y = 10, and whole numbers are the columns.
    ['vertical', 20, 9, 12, 10],
    ['vertical', 20, 11, 13, 10],
    // Diagonal at height 20: y = 10 is 11.55 rows down, so row 12. An even
    // row has its dots half a column further on.
    ['diagonal', 20, 9, 12.5, 12],
    ['diagonal', 20, 11, 12.5, 12],
    ['diagonal', 20, 13, 13.5, 12],
    // Diagonal at height 19: y = 9.5 is 10.97 rows down, so row 11. An odd
    // row has its dots on the whole columns.
    ['diagonal', 19, 9, 12, 11],
    ['diagonal', 19, 11, 13, 11],
  ] as const)(
    'on the %s grid at height %i, lng %i is x = %f on row %i',
    (grid, height, lng, x, row) => {
      const map = new DottedMap({ height, width: 20, region: SQUARE, grid });
      const y = grid === 'diagonal' ? row * YSTEP : row;

      const point = map.getPin({ lat: 0, lng })!;
      expect(point.x).toBe(x);
      expect(point.y).toBe(y);
      expect(point.lng).toBeCloseTo(4 * x - 40, 9);
      expect(point.lat).toBeCloseTo(latitudeOfRow(y, height), 9);

      // The cell's own lat and lng are on the same cell.
      const again = map.getPin({ lat: point.lat, lng: point.lng })!;
      expect([again.x, again.y]).toEqual([x, y]);
    },
  );
});

// A pin on land is inside a country; a pin at sea is inside none, and the
// world at height 24 has no dot on its cell on either grid.
const LAND: Pin[] = [
  PARIS,
  { lat: 40.4168, lng: -3.7038 },
  { lat: -23.55, lng: -46.63 },
];
const SEA: Pin[] = [ATLANTIC, { lat: 0, lng: -140 }, { lat: -30, lng: 80 }];

describe.each([
  ['vertical', 432],
  ['diagonal', 490],
] as const)('getPin, addPin and getPoints on a %s grid', (grid, dotCount) => {
  const settings = { height: 24, grid };
  const ystep = grid === 'diagonal' ? YSTEP : 1;
  const position = ({ x, y }: { x: number; y: number }) => `${x};${y}`;

  it('getPoints returns one { x, y } for each dot, on a cell inside the image', () => {
    const map = new DottedMap(settings);
    const points = map.getPoints();
    expect(points).toHaveLength(dotCount);
    expect(new Set(points.map(position)).size).toBe(dotCount);

    for (const point of points) {
      expect(Object.keys(point)).toEqual(['x', 'y']);
      const row = Math.round(point.y / ystep);
      expect(point.y).toBe(row * ystep);
      expect(point.x % 1).toBe(grid === 'diagonal' && row % 2 === 0 ? 0.5 : 0);
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThan(map.image.width);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThan(map.image.height);
    }
  });

  it('addPin returns the point of getPin with the data and svgOptions of the pin, and only addPin stores it', () => {
    const map = new DottedMap(settings);
    const dots = map.getPoints();
    const data = { name: 'mid-Atlantic' };
    const svgOptions = { color: PIN_COLOR, radius: 0.4 };

    const cell = map.getPin({ ...ATLANTIC, data, svgOptions });
    expect(cell).toEqual({
      x: expect.any(Number),
      y: expect.any(Number),
      lat: expect.any(Number),
      lng: expect.any(Number),
    });
    expect(map.getPoints()).toEqual(dots);

    const point = map.addPin({ ...ATLANTIC, data, svgOptions });
    expect(point).toEqual({ ...cell, data, svgOptions });
    expect(map.getPoints()).toEqual([...dots, point]);
  });

  it('a pin replaces the dot of its cell on every row, and no cell holds two points (setkernel/dotted-map-next#14)', () => {
    // 1.x: on the diagonal grid a pin was keyed by its position and a dot by
    // its column and row, so the dot under a pin stayed.
    const map = new DottedMap(settings);
    const dots = new Set(map.getPoints().map(position));

    // One pin every 6° by 7°: the last pin on a cell is the one it keeps.
    const pinned = new Map<string, unknown>();
    for (let lat = -50; lat <= 70; lat += 6) {
      for (let lng = -175; lng <= 175; lng += 7) {
        const pin = map.addPin({ lat, lng, data: `${lat};${lng}` })!;
        pinned.set(position(pin), pin);
      }
    }
    const onDots = [...pinned.keys()].filter((key) => dots.has(key));
    const rows = onDots.map((key) => Math.round(+key.split(';')[1] / ystep));
    expect(rows.some((row) => row % 2 === 0)).toBe(true);
    expect(rows.some((row) => row % 2 === 1)).toBe(true);

    const points = map.getPoints();
    expect(points).toHaveLength(dotCount + pinned.size - onDots.length);
    const byPosition = new Map(points.map((point) => [position(point), point]));
    expect(byPosition.size).toBe(points.length);
    for (const [key, pin] of pinned) {
      expect(byPosition.get(key)).toEqual(pin);
    }
  });

  it('with avoidOuterPins a pin at sea has no point and is not stored (setkernel/dotted-map-next#43), and a pin on land is placed as without it', () => {
    const plain = new DottedMap(settings);
    const strict = new DottedMap({ ...settings, avoidOuterPins: true });
    const dots = strict.getPoints();

    for (const pin of SEA) {
      expect(strict.getPin(pin)).toBeUndefined();
      expect(strict.addPin({ ...pin, data: 'sea' })).toBeUndefined();
    }
    expect(strict.getPoints()).toEqual(dots);

    for (const pin of LAND) {
      expect(strict.getPin(pin)).toEqual(plain.getPin(pin));
      const placed = strict.addPin({ ...pin, data: 'land' });
      expect(placed).toEqual(plain.addPin({ ...pin, data: 'land' }));
      expect(placed).toBeDefined();
    }
    expect(strict.getPoints()).toEqual(plain.getPoints());

    // Without avoidOuterPins the pins at sea are stored, each on its own cell.
    const before = plain.getPoints().length;
    for (const pin of SEA) {
      expect(plain.addPin({ ...pin, data: 'sea' })).toMatchObject({
        data: 'sea',
      });
    }
    expect(plain.getPoints()).toHaveLength(before + SEA.length);
  });
});

// The hooks of a pin for the page's scripts, the `dotted-world-map/interactive`
// entry among them (setkernel/dotted-world-map#176).
describe('The hooks of a pin', () => {
  // The pins' own elements, in the order they are drawn.
  const pinsOf = (svg: string) =>
    svg
      .slice(svg.indexOf('<g data-pin="">'))
      .match(/<(circle|polygon) [^>]*?(\/>|>.*?<\/\1>)/g) ?? [];

  it('data-index is the number of addPin() calls before the pin, a rejected or a replaced pin included', () => {
    const map = new DottedMap({ height: 24, avoidOuterPins: true });
    expect(map.addPin(ATLANTIC)).toBeUndefined(); // 0: at sea, not stored
    map.addPin({ lat: 35.68, lng: 139.69 }); // 1: Tokyo
    map.addPin(PARIS); // 2: replaced by 3
    map.addPin({ ...PARIS, label: 'Paris' }); // 3
    expect(pinsOf(map.getSVG())).toEqual([
      expect.stringMatching(/ data-index="3" data-label="Paris">/),
      expect.stringMatching(/ data-index="1"\/>$/),
    ]);
  });

  it.each([
    ['circle', 'circle'],
    ['hexagon', 'polygon'],
  ] as const)(
    'a label is the data-label and the <title> of a %s, escaped, and is kept on the point',
    (shape, tag) => {
      const map = new DottedMap({ height: 24 });
      const label = ' Paris & <Île> "1" \0';
      expect(map.addPin({ ...PARIS, label })!.label).toBe(label);
      const name = 'Paris &amp; &lt;Île&gt; &quot;1&quot;';
      expect(pinsOf(map.getSVG({ shape }))).toEqual([
        expect.stringMatching(
          new RegExp(
            `^<${tag} [^>]* data-index="0" data-label="${name}"><title>${name}</title></${tag}>$`,
          ),
        ),
      ]);
    },
  );

  it('an empty label, or one of white space, writes no data-label and no <title>', () => {
    const map = new DottedMap({ height: 24 });
    map.addPin({ ...PARIS, label: ' \n' });
    expect(pinsOf(map.getSVG())).toEqual([
      expect.stringMatching(/ data-index="0"\/>$/),
    ]);
  });

  it('a label that is not a string throws a TypeError from addPin, and from getSVG when it changed after', () => {
    const map = new DottedMap({ height: 24 });
    const add = () => map.addPin({ ...PARIS, label: 5 as unknown as string });
    expect(add).toThrow(TypeError);
    expect(add).toThrow('label must be a string, got 5');
    expect(map.getPoints().some(({ lat }) => lat !== undefined)).toBe(false);

    const point = map.addPin(PARIS)!;
    point.label = {} as string;
    expect(() => map.getSVG()).toThrow('label must be a string, got object');
  });

  it('interactive: true makes each pin a button the keyboard reaches, and the root a group', () => {
    const map = new DottedMap({ height: 24 });
    map.addPin({ ...PARIS, label: 'Paris' });
    const svg = map.getSVG({ interactive: true, title: 'Offices' });
    expect(pinsOf(svg)).toEqual([
      expect.stringMatching(
        / data-index="0" data-label="Paris" tabindex="0" role="button"><title>Paris<\/title><\/circle>$/,
      ),
    ]);
    expect(svg).toMatch(
      /^<svg [^>]* role="group" aria-label="Offices"><title>/,
    );
    expect(map.getSVG({ interactive: true })).toMatch(
      /^<svg [^>]*xmlns="[^"]*" role="group">/,
    );
    // Without it, as before: no tabindex, and an image or a hidden root.
    expect(map.getSVG({ title: 'Offices' })).not.toContain('tabindex');
    expect(map.getSVG({ title: 'Offices' })).toContain('role="img"');
    expect(map.getSVG({ interactive: false })).toContain('aria-hidden="true"');
  });

  it('interactive that is not a boolean throws a TypeError that names it', () => {
    const draw = () =>
      new DottedMap({ height: 24 }).getSVG({
        interactive: 'yes' as unknown as boolean,
      });
    expect(draw).toThrow(TypeError);
    expect(draw).toThrow('interactive must be a boolean, got "yes"');
  });
});
