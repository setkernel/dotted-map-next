// No value can put markup into the SVG. Every string written into an attribute
// is escaped, every number written is a finite number, and a precomputed map
// with anything else in `width`, `height` or a point's `x` or `y` is refused
// when the map is constructed. A colour, a radius or a shape that cannot be
// drawn is not written at all: getSVG and addPin throw an error that names
// the option (setkernel/dotted-map-next#46).
import { describe, expect, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type {
  MapData,
  Pin,
  Shape,
  SvgSettings,
} from '../src/without-countries.js';

// The first is the payload of the 1.x injection through `width`. Between them
// they hold each of the five characters that are escaped.
const PAYLOADS = [
  '1"><script>alert(1)</script><svg x="',
  '1" onload="alert(1)',
  "1' onload='alert(1)",
  `&<>"'`,
];

const SHAPES: Shape[] = ['circle', 'hexagon'];
const PARIS = { lat: 48.8566, lng: 2.3522 };

// France alone keeps the country outline in the JSON small. `build` sets
// avoidOuterPins, so the outline has to be in the JSON.
const MAP_JSON = getMapJSON({
  height: 6,
  countries: ['FRA'],
  grid: 'diagonal',
  avoidOuterPins: true,
});
const precomputed = (): Record<string, any> => JSON.parse(MAP_JSON);
const DOT = Object.keys(precomputed().points)[0];

const build = (map: Record<string, any> = precomputed()) =>
  new DottedMapWithoutCountries({
    map: map as unknown as MapData,
    avoidOuterPins: true,
  });

const set = (target: Record<string, any>, path: string[], value: unknown) => {
  const parents = path.slice(0, -1);
  const parent = parents.reduce((node, key) => {
    if (typeof node[key] !== 'object' || node[key] === null) node[key] = {};
    return node[key];
  }, target);
  parent[path[path.length - 1]] = value;
};

type XmlElement = { name: string; attributes: Map<string, string> };

// A strict reader for the XML that getSVG writes: elements, attributes in
// double quotes and white space, nothing else. It throws on text, on a tag
// that is not closed or is closed twice, on a second root, on an attribute
// given twice and on a raw `<`, `&` or quote inside a value.
const readXml = (xml: string): XmlElement[] => {
  const tag =
    /\s*<(\/?)([A-Za-z][\w.-]*)((?:\s+[A-Za-z_][\w:.-]*="(?:[^<&"]|&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)*")*)\s*(\/?)>\s*/y;
  const elements: XmlElement[] = [];
  const open: string[] = [];
  let position = 0;

  while (position < xml.length) {
    tag.lastIndex = position;
    const match = tag.exec(xml);
    if (!match) {
      throw new Error(
        `Not well-formed at ${position}: ${xml.slice(position, position + 60)}`,
      );
    }
    position = tag.lastIndex;

    const [, closing, name, attributeText, selfClosing] = match;
    if (closing) {
      if (attributeText || selfClosing || open.pop() !== name) {
        throw new Error(`Unexpected </${name}> at ${match.index}`);
      }
      continue;
    }
    if (open.length === 0 && elements.length > 0) {
      throw new Error(`A second root <${name}> at ${match.index}`);
    }

    const attributes = new Map<string, string>();
    for (const [, key, value] of attributeText.matchAll(
      /\s+([^\s=]+)="([^"]*)"/g,
    )) {
      if (attributes.has(key)) {
        throw new Error(`<${name}> has the attribute ${key} twice`);
      }
      attributes.set(key, value);
    }
    elements.push({ name, attributes });
    if (!selfClosing) open.push(name);
  }

  if (elements.length === 0 || open.length > 0) {
    throw new Error(`No root, or <${open.join('>, <')}> is not closed`);
  }
  return elements;
};

const NUMBER = String.raw`-?\d+(?:\.\d+)?(?:e[+-]\d+)?`;
const numbers = (count: number) =>
  new RegExp(`^${NUMBER}(?:[ ,]${NUMBER}){${count - 1}}$`);

// Checks that the SVG is well-formed and that every number in it is a finite
// number, then returns its markup: each kind of element with the names of its
// attributes.
const markupOf = (svg: string): string[] => {
  const elements = readXml(svg);

  for (const { name, attributes } of elements) {
    if (name === 'svg') {
      expect(attributes.get('viewBox')).toMatch(numbers(4));
    } else if (name === 'circle') {
      const values = ['cx', 'cy', 'r'].map((key) => attributes.get(key));
      expect(values.join(' ')).toMatch(numbers(3));
    } else if (name === 'polygon') {
      expect(attributes.get('points')).toMatch(numbers(12));
    }
  }

  const kinds = elements.map(({ name, attributes }) =>
    [name, ...attributes.keys()].join(' '),
  );
  return [...new Set(kinds)].sort();
};

// The markup must be that of the same map drawn from ordinary values: no
// element and no attribute more, and none less.
const expectNoNewMarkup = (svg: string, shape: Shape) => {
  const ordinary = build();
  ordinary.addPin(PARIS);
  expect(markupOf(svg)).toEqual(markupOf(ordinary.getSVG({ shape })));
};

describe('The reader these tests check the SVG with', () => {
  it('reads each kind of element with the names of its attributes', () => {
    const xml = `<svg viewBox="0 0 5 2.5" class="a&amp;b &#39;c&#39;">
      <circle cx="1" cy="-2.5" r="1e-7" fill="red" />
      <circle cx="2" cy="0" r="0.5" fill="red" />
      <polygon points="1,2 3,4 5,6 7,8 9,10 11,12" fill="red" />
    </svg>`;
    expect(markupOf(xml)).toEqual([
      'circle cx cy r fill',
      'polygon points fill',
      'svg viewBox class',
    ]);
  });

  it.each([
    // What 1.x wrote for the first payload in `width`.
    '<svg viewBox="0 0 1"><script>alert(1)</script><svg x=" 5" xmlns="http://www.w3.org/2000/svg"><circle cx="0" cy="0" r="0.5" fill="current" /></svg>',
    '<svg viewBox="0 0 5 5">text</svg>',
    '<svg viewBox="0 0 5 5"><circle cx="1"></svg>',
    '<svg viewBox="0 0 5 5"></svg><svg></svg>',
    '<svg viewBox="0 0 5 5" viewBox="0 0 1 1"></svg>',
    '<svg fill="a"b"></svg>',
    '<svg fill="a<b"></svg>',
    '<svg fill="a&b"></svg>',
    '',
  ])('refuses %j', (xml) => {
    expect(() => readXml(xml)).toThrow();
  });

  it('finds a number that is not finite', () => {
    expect(() => markupOf('<svg viewBox="0 0 NaN 5"></svg>')).toThrow();
    expect(() =>
      markupOf(
        '<svg viewBox="0 0 5 5"><circle cx="Infinity" cy="0" r="1" /></svg>',
      ),
    ).toThrow();
  });
});

describe.each(PAYLOADS)('The value %j', (payload) => {
  it.each(['shape', 'color', 'backgroundColor', 'radius'])(
    'adds no markup through the getSVG option %s, which throws an error that names it',
    (option) => {
      for (const shape of SHAPES) {
        const map = build();
        map.addPin(PARIS);
        expect(() =>
          map.getSVG({ shape, [option]: payload } as SvgSettings),
        ).toThrow(new RegExp(`^${option} must be `));
      }
    },
  );

  it.each(['color', 'radius'])(
    'adds no markup through the addPin option svgOptions.%s, which throws an error that names it',
    (option) => {
      const map = build();
      expect(() =>
        map.addPin({ ...PARIS, svgOptions: { [option]: payload } } as Pin),
      ).toThrow(new RegExp(`^svgOptions\\.${option} must be `));
      for (const shape of SHAPES) {
        expectNoNewMarkup(map.getSVG({ shape }), shape);
      }
    },
  );

  it.each<[string, Record<string, unknown>]>([
    ['svgOptions', { svgOptions: payload }],
    ['data', { data: payload }],
  ])('adds no markup through the addPin option %s', (_name, options) => {
    const map = build();
    map.addPin({ ...PARIS, ...options } as Pin);
    for (const shape of SHAPES) {
      expectNoNewMarkup(map.getSVG({ shape }), shape);
    }
  });

  it.each(['lat', 'lng'])(
    'adds no markup through the addPin option %s, which throws',
    (option) => {
      const map = build();
      expect(() =>
        map.addPin({ ...PARIS, [option]: payload } as unknown as Pin),
      ).toThrow();
      for (const shape of SHAPES) {
        expectNoNewMarkup(map.getSVG({ shape }), shape);
      }
    },
  );

  it('adds no markup through the x and y of a point changed after the map was built', () => {
    const map = build();
    Object.assign(map.addPin(PARIS)!, { x: payload, y: payload });
    for (const shape of SHAPES) {
      expectNoNewMarkup(map.getSVG({ shape }), shape);
    }
  });

  // Each field that getMapJSON writes, and each field of a point.
  const fields: string[][] = [
    ...Object.keys(precomputed()).map((key) => [key]),
    ['region', 'lat'],
    ['region', 'lat', 'min'],
    ['region', 'lat', 'max'],
    ['region', 'lng'],
    ['region', 'lng', 'min'],
    ['region', 'lng', 'max'],
    ['poly', 'type'],
    ['poly', 'geometry'],
    ['poly', 'geometry', 'type'],
    ['poly', 'geometry', 'coordinates'],
    ['poly', 'geometry', 'coordinates', '0', '0', '0', '0'],
    ['points', DOT],
    ['points', DOT, 'x'],
    ['points', DOT, 'y'],
    ['points', DOT, 'lat'],
    ['points', DOT, 'lng'],
    ['points', DOT, 'data'],
    ['points', DOT, 'svgOptions'],
    ['points', DOT, 'svgOptions', 'color'],
    ['points', DOT, 'svgOptions', 'radius'],
    // The value as the key of a point.
    ['points', payload],
  ];

  // These go into the viewBox and into every dot, so the constructor throws.
  const refused: Record<string, string> = {
    width: 'map.width must be a finite number',
    height: 'map.height must be a finite number',
    points: 'map.points must be an object',
    [`points.${DOT}`]: `map.points["${DOT}"].x must be a finite number`,
    [`points.${DOT}.x`]: `map.points["${DOT}"].x must be a finite number`,
    [`points.${DOT}.y`]: `map.points["${DOT}"].y must be a finite number`,
  };

  // These are read when the point is drawn, so getSVG throws.
  const refusedWhenDrawn: Record<string, string> = {
    [`points.${DOT}.svgOptions.color`]: 'svgOptions.color must be a CSS colour',
    [`points.${DOT}.svgOptions.radius`]:
      'svgOptions.radius must be a finite number',
  };

  it.each(fields.map((path) => [path.join('.'), path] as const))(
    'adds no markup through the precomputed field %s',
    (name, path) => {
      const data = precomputed();
      set(
        data,
        path,
        name === `points.${payload}` ? data.points[DOT] : payload,
      );

      if (refused[name]) {
        expect(() => build(data)).toThrow(TypeError);
        expect(() => build(data)).toThrow(refused[name]);
        return;
      }

      const map = build(data);
      try {
        map.addPin(PARIS);
      } catch {
        // Some of these fields stop getPin; the map is then drawn without
        // the pin.
      }
      for (const shape of SHAPES) {
        if (refusedWhenDrawn[name]) {
          expect(() => map.getSVG({ shape })).toThrow(refusedWhenDrawn[name]);
        } else {
          expectNoNewMarkup(map.getSVG({ shape }), shape);
        }
      }
    },
  );
});

describe('Numbers in a precomputed map', () => {
  it.each<[string, unknown]>([
    ['a numeric string', '5'],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['null', null],
    ['a missing value', undefined],
    ['a boolean', true],
    ['an array', [5]],
  ])('throws a TypeError that names the field for %s', (_name, value) => {
    for (const [path, field] of [
      [['width'], 'map.width'],
      [['height'], 'map.height'],
      [['points', DOT, 'x'], `map.points["${DOT}"].x`],
      [['points', DOT, 'y'], `map.points["${DOT}"].y`],
    ] as const) {
      const data = precomputed();
      set(data, [...path], value);
      expect(() => build(data)).toThrow(TypeError);
      expect(() => build(data)).toThrow(`${field} must be a finite number`);
    }
  });
});

describe('Numbers written into the SVG', () => {
  it.each([Infinity, -Infinity, NaN])(
    'are finite for a point whose x and y became %s after the map was built',
    (value) => {
      const map = build();
      Object.assign(map.addPin(PARIS)!, { x: value, y: value });
      for (const shape of SHAPES) {
        expectNoNewMarkup(map.getSVG({ shape }), shape);
      }
    },
  );

  it('are not read from a string: the radius "5px" throws, and is not read as 5', () => {
    const draw = () => build().getSVG({ radius: '5px' as unknown as number });
    expect(draw).toThrow(TypeError);
    expect(draw).toThrow('radius must be a finite number, got "5px"');
  });

  it('are still written for a second map from the cached grid, after a pin that avoidOuterPins rejected', () => {
    const settings = { height: 12, avoidOuterPins: true };
    // The middle of the Atlantic.
    new DottedMap(settings).addPin({ lat: 0, lng: -30 });

    expectNoNewMarkup(new DottedMap(settings).getSVG({}), 'circle');
  });
});
