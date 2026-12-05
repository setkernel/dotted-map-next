// The README says user input cannot put markup or script into the SVG. These
// tests give hostile input to each check in getSVG and addPin: colour, radius,
// shape and coordinates. A colour, a radius or a shape that cannot be drawn
// throws (setkernel/dotted-map-next#46); for a coordinate they pin what is
// written in its place, or the error that is thrown.
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';

const payloads = [
  'javascript:alert(1)',
  '<script>alert(1)</script>',
  '"><script>alert(1)</script>',
  'red" onload="alert(1)',
  "red' onload='alert(1)",
  'red;background:url(javascript:alert(1))',
  'url(#x)',
  'expression(alert(1))',
  '#fff" /><script>alert(1)</script><x a="',
  'rgb(0, 0, 0)" onload="alert(1)',
  '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;',
  'red\n<script>alert(1)</script>',
];

const germany = () =>
  new DottedMap({ height: 6, width: 6, countries: ['DEU'] });

// Maps with the same settings share one cached grid, pins included
// (setkernel/dotted-map-next#42). Every pin in this file is Berlin on this
// map, so each test's pin replaces the one before it.
const pinned = () => new DottedMap({ height: 7, width: 7, countries: ['DEU'] });
const berlin = { lat: 52.52, lng: 13.4 };

const elements = (svg: string) =>
  svg.match(/<(circle|polygon) [^>]*\/>/g) ?? [];

// A number as getSVG writes it: with at most 3 decimals
// (setkernel/dotted-map-next#51).
const short = (value: number) => Number(value.toFixed(3));

// The SVG holds only the tags and attributes the library writes, so no value
// has closed its quote or its tag.
const assertClean = (svg: string) => {
  expect(svg).not.toMatch(/script|alert|onload|javascript|url\(|expression/i);
  for (const tag of svg.match(/<[^<>]*>/g) ?? []) {
    expect(tag).toMatch(
      /^<(\/svg|svg( (viewBox|xmlns|aria-hidden)="[^"]*"){3}|\/g|g (fill|data-country|data-pin)="[^"]*"|rect( (width|height|fill)="[^"]*"){3}\/|(circle|polygon)( (cx|cy|r|points|fill|data-index)="[^"]*")+\/)>$/,
    );
  }
  expect(svg.replace(/<[^<>]*>/g, '').trim()).toBe('');
};

describe('colour', () => {
  it.each(payloads)(
    'color %j throws a RangeError that names color',
    (color) => {
      const draw = () => germany().getSVG({ color });
      expect(draw).toThrow(RangeError);
      expect(draw).toThrow(/^color must be a CSS colour, got /);
    },
  );

  it.each(payloads)(
    'backgroundColor %j throws a RangeError that names backgroundColor',
    (backgroundColor) => {
      const draw = () => germany().getSVG({ color: '#fff', backgroundColor });
      expect(draw).toThrow(RangeError);
      expect(draw).toThrow(/^backgroundColor must be a CSS colour, got /);
    },
  );

  it.each(payloads)(
    "a pin's svgOptions.color %j stops addPin with a RangeError, and no pin is drawn",
    (color) => {
      const map = pinned();
      const add = () => map.addPin({ ...berlin, svgOptions: { color } });
      expect(add).toThrow(RangeError);
      expect(add).toThrow(/^svgOptions\.color must be a CSS colour, got /);
      const svg = map.getSVG({ color: '#fff' });
      assertClean(svg);
      expect(svg).toBe(pinned().getSVG({ color: '#fff' }));
    },
  );

  it.each([[{ toString: () => 'red' }], [['red']], [123], [true], [null]])(
    'a color that is not a string (%j) throws a TypeError that names the option',
    (color) => {
      const draw = () => germany().getSVG({ color: color as never });
      expect(draw).toThrow(TypeError);
      expect(draw).toThrow(/^color must be a CSS colour, got /);
      const drawBackground = () =>
        germany().getSVG({ backgroundColor: color as never });
      expect(drawBackground).toThrow(TypeError);
      expect(drawBackground).toThrow(
        /^backgroundColor must be a CSS colour, got /,
      );
    },
  );
});

// A radius is a finite number of 0 or more (setkernel/dotted-map-next#46).
// Anything else throws: no string is read as a number, and nothing is written
// in its place.
const radii = [
  ['1" onload="alert(1)', TypeError, 'a finite number'],
  ['<script>alert(1)</script>', TypeError, 'a finite number'],
  ['abc', TypeError, 'a finite number'],
  [-1, RangeError, '0 or more'],
  [Infinity, TypeError, 'a finite number'],
] as const;

describe('radius', () => {
  it.each(radii)(
    'radius %s throws an error that names radius',
    (radius, type, rule) => {
      const draw = () =>
        germany().getSVG({ color: '#000', radius: radius as number });
      expect(draw).toThrow(type);
      expect(draw).toThrow(new RegExp(`^radius must be ${rule}, got `));
    },
  );

  it.each(radii)(
    "a pin's svgOptions.radius %s stops addPin, and no pin is drawn",
    (radius, type, rule) => {
      const map = pinned();
      const add = () =>
        map.addPin({ ...berlin, svgOptions: { radius: radius as number } });
      expect(add).toThrow(type);
      expect(add).toThrow(
        new RegExp(`^svgOptions\\.radius must be ${rule}, got `),
      );
      const svg = map.getSVG({ color: '#000', radius: 0.2 });
      assertClean(svg);
      expect(svg).toBe(pinned().getSVG({ color: '#000', radius: 0.2 }));
    },
  );

  it.each(radii)('radius %s throws for a hexagon too', (radius, type, rule) => {
    const draw = () =>
      germany().getSVG({
        shape: 'hexagon',
        color: '#000',
        radius: radius as number,
      });
    expect(draw).toThrow(type);
    expect(draw).toThrow(new RegExp(`^radius must be ${rule}, got `));
  });

  // 1.x wrote 0.5 for a radius above 1000.
  it('radius 1001 is written as given: a radius has no upper limit', () => {
    const map = germany();
    const [{ x, y }] = map.getPoints();
    const svg = map.getSVG({ color: '#000', radius: 1001 });
    assertClean(svg);
    expect(elements(svg)).not.toHaveLength(0);
    expect(elements(svg).every((el) => el.endsWith(' r="1001"/>'))).toBe(true);

    const hexagons = map.getSVG({
      shape: 'hexagon',
      color: '#000',
      radius: 1001,
    });
    assertClean(hexagons);
    expect(elements(hexagons)[0]).toContain(
      ` ${short(x)},${short(y + 2 * (1001 / Math.sqrt(3)))} ${short(x - 1001)},`,
    );

    const withPin = pinned();
    const pin = withPin.addPin({ ...berlin, svgOptions: { radius: 1001 } })!;
    expect(withPin.getSVG({ color: '#000', radius: 0.2 })).toContain(
      `<circle cx="${short(pin.x)}" cy="${short(pin.y)}" r="1001" data-index="0"/>`,
    );
  });
});

describe('shape', () => {
  it.each([
    ['<script>alert(1)</script>', RangeError],
    ['hexagon" onload="alert(1)', RangeError],
    ['square', RangeError],
    [null, TypeError],
  ] as const)('shape %j throws an error that names shape', (shape, type) => {
    const draw = () =>
      germany().getSVG({ shape: shape as never, color: '#000' });
    expect(draw).toThrow(type);
    expect(draw).toThrow(/^shape must be 'circle' or 'hexagon', got /);
  });
});

describe('strings that are not written', () => {
  it("a pin's data is not in the SVG", () => {
    const map = pinned();
    const pin = map.addPin({ ...berlin, data: '<script>alert(1)</script>' })!;
    const svg = map.getSVG({ color: '#000' });
    assertClean(svg);
    expect(svg).toContain(
      `<circle cx="${short(pin.x)}" cy="${short(pin.y)}" r="0.6" data-index="0"/>`,
    );
  });
});

// A precomputed map can be edited by hand, so its dots are input too. Each
// dot is a column in a run of its row (setkernel/dotted-map-next#57; 1.x held
// an `x` and a `y` for each), and the constructor refuses a run that is not
// two whole numbers after the run before (setkernel/dotted-map-next#45).
// getSVG still converts each coordinate when it writes it, for a point that
// changes after the map is built.
describe('coordinates of a precomputed map', () => {
  const hostile = {
    a: { x: '1" onload="alert(1)', y: 2 },
    b: { x: 3, y: '<script>alert(1)</script>' },
    c: { x: null, y: {} },
  };
  // The country of each dot is left out: it would not fit the rows given
  // here (setkernel/dotted-map-next#73).
  const build = (rows: unknown) => {
    const { countries, countryRuns, ...map } = JSON.parse(
      getMapJSON({ height: 5, width: 5 }),
    );
    map.rows = rows;
    return new DottedMapWithoutCountries({ map });
  };
  // The map has no dot. Its three pins, each on its own cell, then get the
  // hostile values.
  const changed = () => {
    const map = build([]);
    const [a, b, c] = [
      { lat: 60, lng: -120 },
      { lat: 0, lng: 0 },
      { lat: -40, lng: 120 },
    ].map((pin) => map.addPin(pin)!);
    Object.assign(a, hostile.a);
    Object.assign(b, hostile.b);
    Object.assign(c, hostile.c);
    return map;
  };

  it.each<[string, unknown]>([
    ['markup as its column', ['1" onload="alert(1)', 2]],
    ['markup as its number of dots', [3, '<script>alert(1)</script>']],
    ['null and an object', [null, {}]],
    ['a column in a string', ['1', 2]],
    ['a number of dots in a string', [1, '2']],
    ['true as its number of dots', [1, true]],
    ['half a column', [0.5, 2]],
    ['a column before the first', [-1, 2]],
    ['no dot', [1, 0]],
    ['no number of dots', [0, 2, 4]],
    ['a column inside the run before', [0, 3, 2, 1]],
    ['a string for the row', '0,2'],
    ['null for the row', null],
    ['a number for the row', 2],
  ])('a run with %s stops the constructor, which names its row', (_, runs) => {
    const refused = () => build([[0, 2], runs]);
    expect(refused).toThrow(TypeError);
    expect(refused).toThrow(
      'map.rows[1] must be pairs of a column and a number of dots, each run after the one before',
    );
  });

  it.each<[string, unknown]>([
    ['left out', undefined],
    ['a string', '[[0,2]]'],
    ['an object keyed by cell, as in 1.x', { '0;0': { x: 0, y: 0 } }],
  ])('rows %s stop the constructor, which names them', (_name, rows) => {
    const refused = () => build(rows);
    expect(refused).toThrow(TypeError);
    expect(refused).toThrow('map.rows must be an array');
  });

  it('runs of more than 1,000,000 dots in all stop the constructor', () => {
    // A run is two numbers whatever its length: a few bytes ask for 10 ** 15
    // dots.
    for (const rows of [[[0, 1e15]], [[0, 600_000], [], [7, 400_001]]]) {
      const refused = () => build(rows);
      expect(refused).toThrow(RangeError);
      expect(refused).toThrow('map.rows must hold at most 1000000 dots');
    }
  });

  it('changed after the map is built are read as numbers, or written as 0, in circles', () => {
    const svg = changed().getSVG({ color: '#000' });
    assertClean(svg);
    expect(elements(svg)).toEqual([
      '<circle cx="0" cy="2" r="0.6" data-index="0"/>',
      '<circle cx="3" cy="0" r="0.6" data-index="1"/>',
      '<circle cx="0" cy="0" r="0.6" data-index="2"/>',
    ]);
  });

  it('changed after the map is built are read as numbers, or written as 0, in hexagons', () => {
    const svg = changed().getSVG({ shape: 'hexagon', color: '#000' });
    assertClean(svg);
    expect(elements(svg)).toHaveLength(3);
    // Each is a pin, of radius 0.6: twice the map's. Its lowest corner is
    // 2 × 0.6 / √3 under its centre.
    const drop = 2 * (0.6 / Math.sqrt(3));
    expect(elements(svg)[0]).toContain(` 0,${short(2 + drop)} `);
    expect(elements(svg)[1]).toContain(` 3,${short(drop)} `);
    expect(elements(svg)[2]).toContain(` 0,${short(drop)} `);
  });
});

// 1.x wrote these values into the viewBox as they were. The constructor now
// refuses them, so no SVG is written (setkernel/dotted-map-next#45).
describe('width and height of a precomputed map', () => {
  it.each(['width', 'height'] as const)(
    'markup in the %s of a precomputed map stops the constructor, which names the field',
    (field) => {
      const map = JSON.parse(getMapJSON({ height: 5, width: 5 }));
      map[field] = '5"><script>alert(1)</script><svg x="';
      const refused = () => new DottedMapWithoutCountries({ map });
      expect(refused).toThrow(TypeError);
      expect(refused).toThrow(`map.${field} must be a finite number`);
    },
  );
});
