// The README says user input cannot put markup or script into the SVG. These
// tests give hostile input to each sanitizer in getSVG: colour, radius, shape
// and coordinates. They pin what is written in its place, or the error that
// is thrown.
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
      /^<(\/svg|svg( (viewBox|xmlns|style)="[^"]*"){3}|(circle|polygon)( (cx|cy|r|points|fill)="[^"]*")+ \/)>$/,
    );
  }
  expect(svg.replace(/<[^<>]*>/g, '').trim()).toBe('');
};

describe('colour', () => {
  it.each(payloads)('color %j is written as #000000', (color) => {
    const svg = germany().getSVG({ color });
    assertClean(svg);
    expect(elements(svg)).not.toHaveLength(0);
    expect(elements(svg).every((el) => el.endsWith(' fill="#000000" />'))).toBe(
      true,
    );
  });

  it.each(payloads)(
    'backgroundColor %j is written as #000000',
    (backgroundColor) => {
      const svg = germany().getSVG({ color: '#fff', backgroundColor });
      assertClean(svg);
      expect(svg).toContain(' style="background-color: #000000">');
    },
  );

  it.each(payloads)(
    "a pin's svgOptions.color %j is written as #000000",
    (color) => {
      const map = pinned();
      const pin = map.addPin({ ...berlin, svgOptions: { color } })!;
      const svg = map.getSVG({ color: '#fff' });
      assertClean(svg);
      expect(svg).toContain(
        `<circle cx="${pin.x}" cy="${pin.y}" r="0.5" fill="#000000" />`,
      );
    },
  );

  it.each([[{ toString: () => 'red' }], [['red']], [123], [true], [null]])(
    'a color that is not a string (%j) is written as #000000',
    (color) => {
      const svg = germany().getSVG({
        color: color as never,
        backgroundColor: color as never,
      });
      expect(svg).toContain(' style="background-color: #000000">');
      expect(
        elements(svg).every((el) => el.endsWith(' fill="#000000" />')),
      ).toBe(true);
    },
  );
});

// A value is read with `Number`, whole or not at all
// (setkernel/dotted-map-next#45). What is not a number from 0 to 1000 is
// written as 0.5.
const radii = [
  ['1" onload="alert(1)', 0.5],
  ['<script>alert(1)</script>', 0.5],
  ['abc', 0.5],
  [-1, 0.5],
  [1001, 0.5],
  [Infinity, 0.5],
] as const;

describe('radius', () => {
  it.each(radii)('radius %s is written as %s', (radius, expected) => {
    const svg = germany().getSVG({ color: '#000', radius: radius as number });
    assertClean(svg);
    expect(elements(svg)).not.toHaveLength(0);
    expect(elements(svg).every((el) => el.includes(` r="${expected}" `))).toBe(
      true,
    );
  });

  it.each(radii)(
    "a pin's svgOptions.radius %s is written as %s",
    (radius, expected) => {
      const map = pinned();
      const pin = map.addPin({
        ...berlin,
        svgOptions: { radius: radius as number },
      })!;
      const svg = map.getSVG({ color: '#000', radius: 0.2 });
      assertClean(svg);
      expect(svg).toContain(
        `<circle cx="${pin.x}" cy="${pin.y}" r="${expected}" fill="#000" />`,
      );
    },
  );

  it.each(radii)('radius %s sizes a hexagon as %s', (radius, expected) => {
    const map = germany();
    const [{ x, y }] = map.getPoints();
    const svg = map.getSVG({
      shape: 'hexagon',
      color: '#000',
      radius: radius as number,
    });
    assertClean(svg);
    expect(elements(svg)[0]).toContain(
      ` ${x},${y + 2 * expected} ${x - Math.sqrt(3) * expected},`,
    );
  });
});

describe('shape', () => {
  it.each([
    '<script>alert(1)</script>',
    'hexagon" onload="alert(1)',
    'square',
    null,
  ])('shape %j draws circles', (shape) => {
    const map = germany();
    const svg = map.getSVG({ shape: shape as never, color: '#000' });
    assertClean(svg);
    expect(elements(svg)).toEqual(
      map
        .getPoints()
        .map(
          ({ x, y }) => `<circle cx="${x}" cy="${y}" r="0.5" fill="#000" />`,
        ),
    );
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
      d,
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
      '<circle cx="4" cy="5" r="0.5" fill="#000000" />',
    ]);
  });

  it('changed after the map is built are read as numbers, or written as 0, in hexagons', () => {
    const svg = changed().getSVG({ shape: 'hexagon', color: '#000' });
    assertClean(svg);
    expect(elements(svg)[0]).toContain(' 0,3 ');
    expect(elements(svg)[1]).toContain(' 3,1 ');
    expect(elements(svg)[2]).toContain(' 0,1 ');
    expect(elements(svg)[3]).toMatch(/ 4,6 .* fill="#000000" \/>$/);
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
