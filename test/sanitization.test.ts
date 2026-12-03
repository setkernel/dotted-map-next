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

// The SVG holds only the tags and attributes the library writes, so no value
// has closed its quote or its tag.
const assertClean = (svg: string) => {
  expect(svg).not.toMatch(/script|alert|onload|javascript|url\(|expression/i);
  for (const tag of svg.match(/<[^<>]*>/g) ?? []) {
    expect(tag).toMatch(
      /^<(\/svg|svg( (viewBox|xmlns|aria-hidden)="[^"]*"){3}|rect( (width|height|fill)="[^"]*"){3} \/|(circle|polygon)( (cx|cy|r|points|fill)="[^"]*")+ \/)>$/,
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
    expect(elements(svg).every((el) => el.includes(' r="1001" '))).toBe(true);

    const hexagons = map.getSVG({
      shape: 'hexagon',
      color: '#000',
      radius: 1001,
    });
    assertClean(hexagons);
    expect(elements(hexagons)[0]).toContain(
      ` ${x},${y + 2 * 1001} ${x - Math.sqrt(3) * 1001},`,
    );

    const withPin = pinned();
    const pin = withPin.addPin({ ...berlin, svgOptions: { radius: 1001 } })!;
    expect(withPin.getSVG({ color: '#000', radius: 0.2 })).toContain(
      `<circle cx="${pin.x}" cy="${pin.y}" r="1001" fill="#000" />`,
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
      `<circle cx="${pin.x}" cy="${pin.y}" r="0.5" fill="#000" />`,
    );
  });
});

// A precomputed map can be edited by hand, so its points are input too. The
// constructor refuses a coordinate that is not a finite number
// (setkernel/dotted-map-next#45). getSVG still converts each coordinate when
// it writes it, for a point that changes after the map is built.
describe('coordinates of a precomputed map', () => {
  const hostile = {
    a: { x: '1" onload="alert(1)', y: 2 },
    b: { x: 3, y: '<script>alert(1)</script>' },
    c: { x: null, y: {} },
  };
  // Numbers in x and y, so the constructor takes it with its svgOptions.
  const d = {
    x: 4,
    y: 5,
    svgOptions: { color: '"><script>', radius: '2" x="' },
  };
  const build = (points: Record<string, unknown>) => {
    const map = JSON.parse(getMapJSON({ height: 5, width: 5 }));
    map.points = points;
    return new DottedMapWithoutCountries({ map });
  };
  // The map is built from ordinary points, which then get the hostile values.
  const changed = () => {
    const points = {
      a: { x: 0, y: 0 },
      b: { x: 0, y: 0 },
      c: { x: 0, y: 0 },
    };
    const map = build(points);
    Object.assign(points, hostile);
    return map;
  };

  it.each([
    ['a', 'x'],
    ['b', 'y'],
    ['c', 'x'],
  ] as const)(
    'point %s stops the constructor, which names its %s',
    (key, field) => {
      const refused = () => build({ d, [key]: hostile[key] });
      expect(refused).toThrow(TypeError);
      expect(refused).toThrow(
        `map.points["${key}"].${field} must be a finite number`,
      );
    },
  );

  it('changed after the map is built are read as numbers, or written as 0, in circles', () => {
    const svg = changed().getSVG({ color: '#000' });
    assertClean(svg);
    expect(elements(svg)).toEqual([
      '<circle cx="0" cy="2" r="0.5" fill="#000" />',
      '<circle cx="3" cy="0" r="0.5" fill="#000" />',
      '<circle cx="0" cy="0" r="0.5" fill="#000" />',
    ]);
  });

  it('changed after the map is built are read as numbers, or written as 0, in hexagons', () => {
    const svg = changed().getSVG({ shape: 'hexagon', color: '#000' });
    assertClean(svg);
    expect(elements(svg)).toHaveLength(3);
    expect(elements(svg)[0]).toContain(' 0,3 ');
    expect(elements(svg)[1]).toContain(' 3,1 ');
    expect(elements(svg)[2]).toContain(' 0,1 ');
  });

  // The constructor takes a point's svgOptions as they are. getSVG checks them
  // when it writes the point, and throws (setkernel/dotted-map-next#46); 1.x
  // wrote #000000 and 0.5.
  it.each([
    ['color', RangeError],
    ['radius', TypeError],
  ] as const)(
    "a point's svgOptions.%s stops getSVG, which names it",
    (option, type) => {
      const map = build({
        d: { ...d, svgOptions: { [option]: d.svgOptions[option] } },
      });
      for (const shape of ['circle', 'hexagon'] as const) {
        const draw = () => map.getSVG({ shape, color: '#000' });
        expect(draw).toThrow(type);
        expect(draw).toThrow(new RegExp(`^svgOptions\\.${option} must be `));
      }
    },
  );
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
