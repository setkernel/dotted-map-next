// `dotted-world-map/svg-dotted-map` and its `/countries` variant give what
// svg-dotted-map 2.1.0's `createMap` gives, and code written for it runs with
// only the import changed (setkernel/dotted-world-map#177).
//
// fixtures/svg-dotted-map-2.1.0.json is svg-dotted-map 2.1.0's own output,
// recorded from the package: for each case, its number of points, its land
// cells (a row of the grid per string, 1 for a point) and the markers that
// `addMarkers(markers)` returned.
// fixtures/svg-dotted-map-readme.tsx.txt is the code of svg-dotted-map's
// README, its blocks one after the other. fixtures/magic-ui-dotted-map.tsx.txt
// is Magic UI's `components/magicui/dotted-map.tsx`. Each is kept as published,
// importing from "svg-dotted-map"; the test changes that import and nothing
// else, compiles the file with TypeScript and runs it.
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { createMap } from '../src/svg-dotted-map.js';
import type { CreateMapOptions, Point } from '../src/svg-dotted-map.js';
import { createMap as createMapWithCountries } from '../src/svg-dotted-map-countries.js';
import recorded from './fixtures/svg-dotted-map-2.1.0.json';

// svg-dotted-map's grid for these options: its rows, columns and the place
// of each cell.
const gridOf = ({
  width,
  height,
  mapSamples = 6000,
  radius = 0.3,
}: CreateMapOptions) => {
  const aspect = width / height;
  const rows = Math.round(Math.sqrt(mapSamples / aspect));
  const columns = Math.round(rows * aspect);
  const margin = radius * 1.25;
  return {
    rows,
    columns,
    x: (col: number) => margin + (col / (columns - 1)) * (width - 2 * margin),
    y: (row: number) => margin + (row / (rows - 1)) * (height - 2 * margin),
  };
};

// The cells of `points` as "column;row", from the grid above.
const cellsOf = (options: CreateMapOptions, points: Point[]) => {
  const grid = gridOf(options);
  return points.map(({ x, y }) => {
    const col = Math.round((x - grid.x(0)) / (grid.x(1) - grid.x(0)));
    const row = Math.round((y - grid.y(0)) / (grid.y(1) - grid.y(0)));
    // The point is the cell's place, to the last bit.
    expect([x, y]).toEqual([grid.x(col), grid.y(row)]);
    return `${col};${row}`;
  });
};

const recordedCells = (land: string[]) =>
  land.flatMap((row, y) =>
    [...row].flatMap((cell, x) => (cell === '1' ? [`${x};${y}`] : [])),
  );

// Just enough of React, and of the JSX runtime that React 17 and later compile
// JSX to, to run a component: an element is its type, its props and its
// children.
type Element = {
  type: string;
  props: Record<string, any>;
  children: Element[];
};
const jsx = (
  type: string | ((props: object) => Element),
  { children = [], ...props }: Record<string, any>,
): Element =>
  typeof type === 'function'
    ? type({ ...props, children })
    : { type, props, children: [children].flat(2) };
const React = { useMemo: <T>(compute: () => T): T => compute() };

// Runs `fixture` with its svg-dotted-map import switched to `entry`, and
// returns what its export `component` renders with `props`.
const render = (
  fixture: string,
  component: string,
  props: object = {},
  entry = 'dotted-world-map/svg-dotted-map',
): Element => {
  const published = readFileSync(
    new URL(`./fixtures/${fixture}`, import.meta.url),
    'utf8',
  );
  const source = published.replace(
    /from "svg-dotted-map"/,
    `from ${JSON.stringify(entry)}`,
  );
  expect(source).not.toBe(published);
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const modules: Record<string, object> = {
    react: React,
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@/lib/utils': {
      cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    },
    'dotted-world-map/svg-dotted-map': { createMap },
    'dotted-world-map/svg-dotted-map/countries': {
      createMap: createMapWithCountries,
    },
  };
  const exports: Record<string, (props: object) => Element> = {};
  const require = (name: string) => {
    if (!(name in modules)) throw new Error(`${fixture} imports ${name}`);
    return modules[name];
  };
  new Function('require', 'exports', outputText)(require, exports);
  return exports[component](props);
};

// The number of points of a map of a box of 0.1° around a place: 4 on land,
// 0 at sea.
const landAt = (lng: number, lat: number, create = createMap) =>
  create({
    width: 10,
    height: 10,
    mapSamples: 4,
    region: {
      lat: { min: lat - 0.05, max: lat + 0.05 },
      lng: { min: lng - 0.05, max: lng + 0.05 },
    },
  }).points.length;

describe('createMap of dotted-world-map/svg-dotted-map', () => {
  describe.each(recorded.cases)(
    'as svg-dotted-map 2.1.0 with $options',
    ({ options, points: count, land, markers }) => {
      const map = createMap(options);

      it('gives points of x and y only, on its grid, row by row', () => {
        expect(map.points.length).toBeGreaterThan(0);
        for (const point of map.points) {
          expect(Object.keys(point)).toEqual(['x', 'y']);
        }
        const sorted = [...map.points].sort((a, b) => a.y - b.y || a.x - b.x);
        expect(map.points).toEqual(sorted);
        cellsOf(options, map.points);
      });

      it('finds nearly all of its land, and little more', () => {
        const ours = new Set(cellsOf(options, map.points));
        const theirs = recordedCells(land);
        expect(theirs).toHaveLength(count);
        const shared = theirs.filter((cell) => ours.has(cell)).length;
        // Its outlines are simpler than ours: 97% of its points are ours, and
        // ours are 2% more.
        expect(shared / count).toBeGreaterThan(0.95);
        expect(ours.size / count).toBeLessThan(1.05);
      });

      it('puts markers where it puts them, keeping their other fields', () => {
        expect(map.addMarkers(recorded.markers)).toStrictEqual(markers);
      });
    },
  );

  it('finds the land that the outlines of the /countries entry find', () => {
    for (const mapSamples of [5000, 20000]) {
      const options = { width: 200, height: 100, mapSamples };
      const mask = new Set(cellsOf(options, createMap(options).points));
      const outlines = cellsOf(options, createMapWithCountries(options).points);
      const shared = outlines.filter((cell) => mask.has(cell)).length;
      expect(shared / outlines.length).toBeGreaterThan(0.98);
      expect(mask.size / outlines.length).toBeGreaterThan(0.99);
      expect(mask.size / outlines.length).toBeLessThan(1.01);
    }
  });

  it.each([
    ['Paris', 2.35, 48.86, 4],
    ['the Sahara', 10, 25, 4],
    ['Greenland', -40, 75, 4],
    ['Antarctica', 0, -80, 4],
    ['the Gulf of Guinea', 0, 0, 0],
    ['the Pacific', -150, 0, 0],
    ['the North Sea', 3, 56, 0],
  ])('has land at %s: %i points', (_, lng, lat, points) => {
    expect(landAt(lng, lat)).toBe(points);
    expect(landAt(lng, lat, createMapWithCountries)).toBe(points);
  });

  it('reads a longitude past the 180th meridian from the other side', () => {
    expect(landAt(-175, 66)).toBe(4);
    expect(landAt(185, 66)).toBe(4);
    expect(landAt(-150, 0)).toBe(0);
    expect(landAt(210, 0)).toBe(0);
  });

  it('keeps the last map: the same points again, in a new array', () => {
    const options = { width: 150, height: 75, mapSamples: 3000 };
    const first = createMap(options);
    const second = createMap({ ...options });
    expect(second.points).not.toBe(first.points);
    expect(second.points).toEqual(first.points);
    second.points.pop();
    expect(createMap(options).points).toEqual(first.points);
    expect(createMap({ ...options, radius: 1 }).points).not.toEqual(
      first.points,
    );
  });

  it('takes an empty countries list as the world', () => {
    const options = { width: 150, height: 75, mapSamples: 3000 };
    expect(createMap({ ...options, countries: [] }).points).toEqual(
      createMap(options).points,
    );
  });

  it('sends the countries option to the /countries entry', () => {
    expect(() =>
      createMap({ width: 150, height: 75, countries: ['FRA'] }),
    ).toThrow(
      /import \{ createMap \} from 'dotted-world-map\/svg-dotted-map\/countries'/,
    );
  });

  it.each([
    [
      { width: 0, height: 75 },
      RangeError,
      'width must be a positive finite number, got 0',
    ],
    [
      { width: 150, height: -1 },
      RangeError,
      'height must be a positive finite number, got -1',
    ],
    [
      { width: 150, height: Infinity },
      RangeError,
      'height must be a positive finite number, got Infinity',
    ],
    [
      { width: '150', height: 75 },
      RangeError,
      'width must be a positive finite number, got string',
    ],
    [
      undefined,
      RangeError,
      'height must be a positive finite number, got undefined',
    ],
    [
      { width: 150, height: 75, countries: 'FRA' },
      TypeError,
      'countries must be an array',
    ],
    [
      { width: 150, height: 75, mapSamples: 2e6 },
      RangeError,
      'above the limit of 1000000: lower mapSamples',
    ],
  ])('throws for %j', (options, type, message) => {
    expect(() => createMap(options as any)).toThrow(type);
    expect(() => createMap(options as any)).toThrow(message);
  });
});

describe('createMap of dotted-world-map/svg-dotted-map/countries', () => {
  it('gives the map of the world without countries', () => {
    const options = recorded.cases[0].options;
    const map = createMapWithCountries(options);
    const theirs = recordedCells(recorded.cases[0].land);
    const ours = new Set(cellsOf(options, map.points));
    expect(
      theirs.filter((cell) => ours.has(cell)).length / theirs.length,
    ).toBeGreaterThan(0.95);
    expect(map.addMarkers(recorded.markers)).toStrictEqual(
      recorded.cases[0].markers,
    );
  });

  it('draws only the countries, in their box', () => {
    const options = { width: 100, height: 60, mapSamples: 3000 };
    const france = createMapWithCountries({ ...options, countries: ['FRA'] });
    // The box runs from Brittany's west to Corsica's east.
    const [brest, paris, ajaccio, bern, brussels] = france
      .addMarkers([
        { lat: 48.39, lng: -4.49 },
        { lat: 48.86, lng: 2.35 },
        { lat: 41.93, lng: 8.74 },
        { lat: 46.95, lng: 7.45 },
        { lat: 50.85, lng: 4.35 },
      ])
      .map(({ x, y }) => ({ x, y }));
    expect(france.points).toEqual(
      expect.arrayContaining([brest, paris, ajaccio]),
    );
    expect(brest.x).toBeLessThan(1);
    expect(ajaccio.x).toBeGreaterThan(90);
    // Switzerland and Belgium, in the box, are not drawn.
    expect(france.points).not.toContainEqual(bern);
    expect(france.points).not.toContainEqual(brussels);

    const region = { lat: { min: 41, max: 52 }, lng: { min: -5, max: 10 } };
    const mainland = createMapWithCountries({
      ...options,
      countries: ['FRA'],
      region,
    });
    // A region a little larger than France's box: fewer points on France.
    expect(mainland.points.length).toBeLessThan(france.points.length);
    expect(mainland.points.length).toBeGreaterThan(france.points.length * 0.7);
    expect(
      createMapWithCountries({ ...options, region }).points.length,
    ).toBeGreaterThan(mainland.points.length);
  });

  it('throws for a code that is not a country', () => {
    expect(() =>
      createMapWithCountries({
        width: 10,
        height: 10,
        countries: ['FRA', 'XYZ'],
      }),
    ).toThrow('Invalid country codes: XYZ');
  });
});

describe('code written for svg-dotted-map, with only the import changed', () => {
  it("runs svg-dotted-map's README example", () => {
    const svg = render('svg-dotted-map-readme.tsx.txt', 'DottedMap');
    const { options, markers } = recorded.cases[0];
    const map = createMap(options);
    expect(svg.type).toBe('svg');
    expect(svg.props.viewBox).toBe('0 0 150 75');
    expect(svg.children).toHaveLength(map.points.length + markers.length);
    expect(svg.children.map(({ type }) => type)).toEqual(
      svg.children.map(() => 'circle'),
    );
    expect(
      svg.children.slice(0, map.points.length).map(({ props }) => props),
    ).toEqual(
      map.points.map(({ x }) => expect.objectContaining({ cx: x, r: 0.25 })),
    );
    expect(
      svg.children.slice(map.points.length).map(({ props }) => props),
    ).toEqual(
      markers.map((marker: { x: number; y: number; size?: number }) =>
        expect.objectContaining({
          cx: marker.x,
          cy: marker.y,
          r: marker.size ?? 0.25,
          fill: '#000',
        }),
      ),
    );
  });

  it("renders Magic UI's DottedMap, rows staggered by half a step", () => {
    const markers = [
      { lat: 40.7128, lng: -74.006, size: 0.6 },
      { lat: 51.5074, lng: -0.1278 },
    ];
    const svg = render('magic-ui-dotted-map.tsx.txt', 'DottedMap', {
      markers,
      className: 'w-full',
    });
    const options = { width: 150, height: 75, mapSamples: 5000 };
    const map = createMap(options);
    const grid = gridOf(options);
    expect(svg.props.viewBox).toBe('0 0 150 75');
    expect(svg.props.className).toBe('text-gray-500 dark:text-gray-500 w-full');
    expect(svg.children).toHaveLength(map.points.length + markers.length);

    // Its stagger finds the grid's step and the rows of the points.
    const rows = [...new Set(map.points.map(({ y }) => y))];
    const step = grid.x(1) - grid.x(0);
    const circles = svg.children.map(({ props }) => props);
    map.points.forEach(({ x, y }, i) => {
      const offset = rows.indexOf(y) % 2 ? step / 2 : 0;
      expect(circles[i]).toMatchObject({ cy: y, r: 0.2 });
      // Its step is a difference of two points' x: equal to the last digits.
      expect(circles[i].cx).toBeCloseTo(x + offset, 9);
    });
    expect(circles.slice(map.points.length)).toMatchObject(
      map.addMarkers(markers).map(({ y, size }) => ({
        cy: y,
        r: size ?? 0.2,
        fill: '#FF6900',
      })),
    );
  });

  it('runs with the /countries entry too', () => {
    const svg = render(
      'svg-dotted-map-readme.tsx.txt',
      'DottedMap',
      {},
      'dotted-world-map/svg-dotted-map/countries',
    );
    const map = createMapWithCountries(recorded.cases[0].options);
    expect(svg.children).toHaveLength(map.points.length + 4);
  });
});
