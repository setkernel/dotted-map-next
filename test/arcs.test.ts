// Arcs: each one a curve whose ends are where its two places fall on the map,
// in the map's projection, drawn after the pins (setkernel/dotted-world-map#175).
import { describe, expect, expectTypeOf, it } from 'vitest';
import DottedMap, { getMapJSON } from '../src/with-countries.js';
import DottedMapWithoutCountries from '../src/without-countries.js';
import type {
  Arc,
  DottedMapInstance,
  PlacedArc,
  Point,
  Settings,
} from '../src/with-countries.js';

type Place = { lat: number; lng: number };

const GRIDS = ['vertical', 'diagonal'] as const;
const MAPS: [string, Settings][] = [
  ['the world', { height: 24 }],
  ['France', { height: 12, countries: ['FRA'] }],
  [
    'a region',
    {
      height: 12,
      region: { lat: { min: 36, max: 42 }, lng: { min: -9, max: -1 } },
    },
  ],
];
const CASES = GRIDS.flatMap((grid) =>
  MAPS.map(([name, settings]) => [name, grid, { ...settings, grid }] as const),
);

// Through a string, as a precomputed map is stored.
const precomputed = (settings: Settings) =>
  new DottedMapWithoutCountries({ map: JSON.parse(getMapJSON(settings)) });

// Places from far south to far north, inside each map above and outside it.
const PLACES: Place[] = [
  { lat: -80, lng: -170 },
  { lat: -33.8688, lng: 151.2093 }, // Sydney
  { lat: -23.5505, lng: -46.6333 }, // São Paulo
  { lat: 0, lng: 0 },
  { lat: 6.5244, lng: 3.3792 }, // Lagos
  { lat: 38.7223, lng: -9.1393 }, // Lisbon
  { lat: 48.8566, lng: 2.3522 }, // Paris
  { lat: 64.1466, lng: -21.9426 }, // Reykjavík
  { lat: 80, lng: 100 },
  { lat: 85.0511287798066, lng: 180 },
  { lat: -85.0511287798066, lng: -180 },
];

// Web Mercator as the textbook writes it, apart from src/projection.ts: the
// x of a place is its longitude, and its y is ln(tan(π/4 + φ/2)). A map spans
// its region in each, from 0 to its width and from its height to 0.
const mercatorY = (lat: number) =>
  Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const projected = (map: DottedMapInstance, { lat, lng }: Place) => {
  const { region, width, height } = map.image;
  const top = mercatorY(region.lat.max);
  return {
    x: (width * (lng - region.lng.min)) / (region.lng.max - region.lng.min),
    y: (height * (top - mercatorY(lat))) / (top - mercatorY(region.lat.min)),
  };
};

// A number as the SVG writes it: with at most 3 decimals.
const short = (value: number) => Math.round(value * 1000) / 1000;

// The numbers of each arc's `d`: the start, the control point, the end.
const PATH =
  /<path d="M(\S+) (\S+)Q(\S+) (\S+) (\S+) (\S+)" pathLength="1"([^/]*)\/>/g;
const paths = (svg: string) =>
  [...svg.matchAll(PATH)].map(([, ...rest]) => ({
    numbers: rest.slice(0, 6).map(Number),
    attributes: rest[6],
  }));

describe.each(CASES)('Arcs on %s, %s grid', (_name, _grid, settings) => {
  it('end exactly where their places fall on the map', () => {
    const map = new DottedMap(settings);
    const arcs = PLACES.map((from, i) =>
      map.addArc({ from, to: PLACES[(i + 3) % PLACES.length] }),
    );
    const drawn = paths(map.getSVG());
    expect(drawn).toHaveLength(PLACES.length);
    arcs.forEach(({ from, to }, i) => {
      for (const [end, place] of [
        [from, PLACES[i]],
        [to, PLACES[(i + 3) % PLACES.length]],
      ] as const) {
        const { x, y } = projected(map, place);
        expect(end.x).toBeCloseTo(x, 9);
        expect(end.y).toBeCloseTo(y, 9);
        expect(end).toMatchObject(place);
      }
      const [x1, y1, , , x2, y2] = drawn[i].numbers;
      expect([x1, y1, x2, y2]).toEqual([from.x, from.y, to.x, to.y].map(short));
    });
  });

  it('end on the cell of a pin when they go from the point addPin returns', () => {
    const map = new DottedMap(settings);
    const [paris, lisbon] = [
      map.addPin({ lat: 48.8566, lng: 2.3522 })!,
      map.addPin({ lat: 38.7223, lng: -9.1393 })!,
    ];
    const arc = map.addArc({ from: paris, to: lisbon });
    expect(arc.from.x).toBeCloseTo(paris.x, 9);
    expect(arc.from.y).toBeCloseTo(paris.y, 9);
    expect(arc.to.x).toBeCloseTo(lisbon.x, 9);
    expect(arc.to.y).toBeCloseTo(lisbon.y, 9);
    const svg = map.getSVG();
    const [x1, y1, , , x2, y2] = paths(svg)[0].numbers;
    expect(svg).toContain(`<circle cx="${x1}" cy="${y1}" r="0.6"/>`);
    expect(svg).toContain(`<circle cx="${x2}" cy="${y2}" r="0.6"/>`);
  });

  it('are the same on the precomputed map of getMapJSON', () => {
    const map = new DottedMap(settings);
    const light = precomputed(settings);
    for (const [i, from] of PLACES.entries()) {
      const arc: Arc = {
        from,
        to: PLACES[(i + 5) % PLACES.length],
        data: { i },
        svgOptions: {
          color: '#e8590c',
          width: 0.1 * i,
          curvature: i / 10 - 0.3,
        },
      };
      expect(light.addArc(arc)).toEqual(map.addArc(arc));
    }
    for (const each of [map, light]) {
      each.addPin({ lat: 48.8566, lng: 2.3522, svgOptions: { color: 'red' } });
    }
    expect(light.getSVG({ color: '#8c959f' })).toBe(
      map.getSVG({ color: '#8c959f' }),
    );
  });
});

describe.each(GRIDS)('Arcs across the antimeridian, %s grid', (grid) => {
  it('end on each side of the world map, as the projection puts them', () => {
    const map = new DottedMap({ height: 24, grid });
    const { width } = map.image;
    const tokyo = { lat: 35.6762, lng: 139.6503 };
    const sanFrancisco = { lat: 37.7749, lng: -122.4194 };
    const cases: [Place, Place][] = [
      [
        { lat: -17.7, lng: 179.9 },
        { lat: -13.8, lng: -179.9 },
      ],
      [tokyo, sanFrancisco],
      [
        { lat: 0, lng: 180 },
        { lat: 0, lng: -180 },
      ],
    ];
    for (const [from, to] of cases) {
      const arc = map.addArc({ from, to });
      for (const [end, place] of [
        [arc.from, from],
        [arc.to, to],
      ] as const) {
        const { x, y } = projected(map, place);
        expect(end.x).toBeCloseTo(x, 9);
        expect(end.y).toBeCloseTo(y, 9);
      }
      // A flat map does not wrap: the arc crosses it, from the east to the
      // west.
      expect(arc.from.x).toBeGreaterThan(arc.to.x);
    }
    // The world map spans longitude -179 to 179, so 180 is half a degree of
    // its width past the right edge, and -180 past the left one.
    const [, , last] = paths(map.getSVG());
    expect(last.numbers[0]).toBe(short((width * 359) / 358));
    expect(last.numbers[4]).toBe(short(-width / 358));
  });

  it('end on the edge of a map whose region reaches 180°', () => {
    const map = new DottedMap({
      height: 12,
      grid,
      region: { lat: { min: -50, max: -30 }, lng: { min: 165, max: 180 } },
    });
    const arc = map.addArc({
      from: { lat: -36.8485, lng: 174.7633 }, // Auckland
      to: { lat: -30, lng: 180 },
    });
    expect(arc.to.x).toBeCloseTo(map.image.width, 9);
    expect(arc.to.y).toBeCloseTo(0, 9);
    const { x, y } = projected(map, arc.from);
    expect(arc.from.x).toBeCloseTo(x, 9);
    expect(arc.from.y).toBeCloseTo(y, 9);
  });
});

describe('Arcs from the point of a pin on the edge of the map', () => {
  // Each pin snaps to a cell past the edge of the world. The `lat` and `lng`
  // of its point, turned back from that cell, are a place on the far side of
  // the map, or just outside the range a place is checked against.
  const EDGES: [string, Settings, Place, Place, (pin: Point) => boolean][] = [
    [
      'past 180°, whose lng is on the far side of the map',
      { height: 60 },
      { lat: -16.4167, lng: 179.3833 }, // Labasa, Fiji
      { lat: 51.5072, lng: -0.1276 }, // London
      (pin) => pin.lng < -179,
    ],
    [
      'past 180°, whose lng is over 180',
      {
        height: 12,
        grid: 'vertical',
        region: { lat: { min: -50, max: -30 }, lng: { min: 165, max: 180 } },
      },
      { lat: -40, lng: 179.5 },
      { lat: -36.8485, lng: 174.7633 }, // Auckland
      (pin) => pin.lng > 180,
    ],
    [
      'past the latitude limit, whose lat is under it',
      {
        height: 12,
        region: {
          lat: { min: -85.0511287798066, max: -60 },
          lng: { min: 0, max: 40 },
        },
      },
      { lat: -85.0511287798066, lng: 20 },
      { lat: -70, lng: 10 },
      (pin) => pin.lat < -85.0511287798066,
    ],
  ];

  it.each(EDGES)('end on a pin %s', (_name, settings, place, other, isEdge) => {
    for (const map of [new DottedMap(settings), precomputed(settings)]) {
      const pin = map.addPin(place)!;
      expect(isEdge(pin)).toBe(true);
      const [away, back] = [
        map.addArc({ from: pin, to: other }),
        map.addArc({ from: other, to: pin }),
      ];
      const { x, y, lat, lng } = pin;
      expect(away.from).toEqual({ x, y, lat, lng });
      expect(back.to).toEqual({ x, y, lat, lng });
      const svg = map.getSVG();
      expect(svg).toContain(`<circle cx="${short(x)}" cy="${short(y)}" r="0.6"/>`);
      const [first, second] = paths(svg);
      expect(first.numbers.slice(0, 2)).toEqual([short(x), short(y)]);
      expect(second.numbers.slice(4)).toEqual([short(x), short(y)]);
    }
  });
});

describe('Arc markup', () => {
  const LONDON = { lat: 51.5072, lng: -0.1276 };
  const NEW_YORK = { lat: 40.7128, lng: -74.006 };
  // Two places on the equator: their chord is level.
  const WEST = { lat: 0, lng: -10 };
  const EAST = { lat: 0, lng: 10 };

  it('is absent from a map with no arc, which draws as before', () => {
    const map = new DottedMap({ height: 24 });
    map.addPin(LONDON);
    expect(map.getSVG()).not.toContain('data-arc');
    expect(map.getSVG()).not.toContain('<path');
  });

  it('is one <g data-arc=""> after the pins, with one <path> per arc, in order', () => {
    const map = new DottedMap({ height: 24 });
    map.addPin(LONDON);
    const arcs = [
      map.addArc({ from: LONDON, to: NEW_YORK }),
      map.addArc({ from: NEW_YORK, to: WEST }),
      map.addArc({ from: EAST, to: LONDON }),
    ];
    const svg = map.getSVG({ color: '#8c959f' });
    const group = svg.match(
      /<g data-pin="">(?:<circle [^>]*\/>)*<\/g>(<g data-arc="" fill="none" stroke="#8c959f" stroke-width="0.3" stroke-linecap="round">(?:<path [^>]*\/>)*<\/g>)<\/g><\/svg>$/,
    );
    expect(group).not.toBeNull();
    expect(svg.match(/data-arc/g)).toHaveLength(1);
    expect(group![1].match(/<path /g)).toHaveLength(3);
    expect(group![1].match(/ pathLength="1"/g)).toHaveLength(3);
    expect(paths(svg).map(({ numbers }) => numbers[0])).toEqual(
      arcs.map(({ from }) => short(from.x)),
    );
  });

  it("writes an arc's own colour and width on its path, and no others", () => {
    const map = new DottedMap({ height: 24 });
    map.addArc({ from: LONDON, to: NEW_YORK });
    map.addArc({
      from: LONDON,
      to: NEW_YORK,
      svgOptions: { color: ' oklch(60% 0.15 50) ', width: 0.12345 },
    });
    map.addArc({ from: LONDON, to: NEW_YORK, svgOptions: { width: 0 } });
    expect(paths(map.getSVG()).map(({ attributes }) => attributes)).toEqual([
      '',
      ' stroke="oklch(60% 0.15 50)" stroke-width="0.123"',
      ' stroke-width="0"',
    ]);
  });

  it('bows toward the top of the map by 0.2 of its length, whichever way it goes', () => {
    const map = new DottedMap({ height: 24 });
    map.addArc({ from: WEST, to: EAST });
    map.addArc({ from: EAST, to: WEST });
    const [eastward, westward] = paths(map.getSVG());
    const [x1, y1, cx, cy, x2] = eastward.numbers;
    const length = x2 - x1;
    expect(cx).toBeCloseTo((x1 + x2) / 2, 2);
    // The control point is twice as far as the middle of the curve.
    expect(cy).toBeCloseTo(y1 - 0.4 * length, 2);
    expect(westward.numbers.slice(2, 4)).toEqual([cx, cy]);
  });

  it.each([
    [0.5, 0.5],
    [0, 0],
    [-0.25, -0.25],
  ])(
    'has its middle at curvature × length from the chord, for %s',
    (curvature, expected) => {
      const map = new DottedMap({ height: 24 });
      map.addArc({ from: LONDON, to: NEW_YORK, svgOptions: { curvature } });
      const [x1, y1, cx, cy, x2, y2] = paths(map.getSVG())[0].numbers;
      // The middle of a quadratic curve is (start + 2 × control + end) / 4.
      const [mx, my] = [(x1 + 2 * cx + x2) / 4, (y1 + 2 * cy + y2) / 4];
      const length = Math.hypot(x2 - x1, y2 - y1);
      // The signed distance from the chord, positive toward the top: the
      // chord goes from New York in the west to London in the east.
      const [dx, dy] = [(x1 - x2) / length, (y1 - y2) / length];
      const offset = (mx - x2) * dy - (my - y2) * dx;
      expect(offset / length).toBeCloseTo(expected, 2);
    },
  );

  it('bows to the right when it goes straight up or down', () => {
    const map = new DottedMap({ height: 24 });
    const north = { lat: 40, lng: 0 };
    const south = { lat: -40, lng: 0 };
    map.addArc({ from: north, to: south });
    map.addArc({ from: south, to: north });
    for (const { numbers } of paths(map.getSVG())) {
      const [x1, y1, cx, cy, , y2] = numbers;
      expect(cx).toBeCloseTo(x1 + 0.4 * Math.abs(y2 - y1), 2);
      expect(cy).toBeCloseTo((y1 + y2) / 2, 2);
    }
  });
});

describe('Arcs and their map', () => {
  const PARIS = { lat: 48.8566, lng: 2.3522 };
  const ATLANTIC = { lat: 0, lng: -30 };

  it('are drawn at sea with avoidOuterPins, which is for pins', () => {
    const map = new DottedMap({ height: 24, avoidOuterPins: true });
    expect(map.addPin(ATLANTIC)).toBeUndefined();
    const arc = map.addArc({ from: ATLANTIC, to: PARIS });
    expect(arc.from).toMatchObject(ATLANTIC);
    expect(paths(map.getSVG())).toHaveLength(1);
  });

  it('stay on the map they were added to', () => {
    const map = new DottedMap({ height: 24 });
    map.addArc({ from: ATLANTIC, to: PARIS });
    expect(new DottedMap({ height: 24 }).getSVG()).not.toContain('data-arc');
    expect(map.getPoints()).toEqual(new DottedMap({ height: 24 }).getPoints());
  });

  it('are returned with their data and svgOptions, as given', () => {
    const map = new DottedMap<{ route: string }>({ height: 24 });
    const svgOptions = { color: '#e8590c' };
    const arc = map.addArc({
      from: PARIS,
      to: ATLANTIC,
      data: { route: '<script>alert(1)</script>' },
      svgOptions,
    });
    expect(arc.data).toEqual({ route: '<script>alert(1)</script>' });
    expect(arc.svgOptions).toBe(svgOptions);
    // `data` is not drawn.
    expect(map.getSVG()).not.toContain('script');
  });

  it('works when addArc is read off the map', () => {
    const map = new DottedMap({ height: 24 });
    const { addArc } = map;
    const light = precomputed({ height: 24 });
    expect(addArc({ from: PARIS, to: ATLANTIC })).toEqual(
      [{ from: PARIS, to: ATLANTIC }].map(light.addArc)[0],
    );
    expect(map.getSVG()).toBe(light.getSVG());
  });

  it('have no position on a precomputed map whose region has no width', () => {
    const map = JSON.parse(getMapJSON({ height: 12 }));
    map.region.lng.max = map.region.lng.min;
    const flat = new DottedMapWithoutCountries({ map });
    expect(() => flat.addArc({ from: PARIS, to: ATLANTIC })).toThrow(
      new TypeError("the arc's position on this map must be a finite number"),
    );
    expect(flat.getSVG()).not.toContain('data-arc');
  });
});

describe('Arc options that cannot be drawn', () => {
  const PARIS = { lat: 48.8566, lng: 2.3522 };
  const TOKYO = { lat: 35.6762, lng: 139.6503 };

  it.each([
    [
      { to: TOKYO },
      TypeError,
      'from.lat must be a finite number, got undefined',
    ],
    [
      { from: { lat: NaN, lng: 0 }, to: TOKYO },
      TypeError,
      'from.lat must be a finite number, got NaN',
    ],
    [
      { from: { lat: '48', lng: 2 }, to: TOKYO },
      TypeError,
      'from.lat must be a finite number, got string',
    ],
    [
      { from: { lat: 90, lng: 0 }, to: TOKYO },
      RangeError,
      'from.lat must be between -85.0511287798066 and 85.0511287798066, got 90',
    ],
    [
      { from: PARIS, to: { lat: 0, lng: 181 } },
      RangeError,
      'to.lng must be between -180 and 180, got 181',
    ],
    [
      { from: PARIS, to: { lat: 0 } },
      TypeError,
      'to.lng must be a finite number, got undefined',
    ],
    [
      { from: PARIS, to: TOKYO, svgOptions: { color: 'javascript:alert(1)' } },
      RangeError,
      'svgOptions.color must be a CSS colour, got "javascript:alert(1)"',
    ],
    [
      {
        from: PARIS,
        to: TOKYO,
        svgOptions: { color: 'red" onload="alert(1)' },
      },
      RangeError,
      'svgOptions.color must be a CSS colour, got "red\\" onload=\\"alert(1)"',
    ],
    [
      { from: PARIS, to: TOKYO, svgOptions: { width: '5px' } },
      TypeError,
      'svgOptions.width must be a finite number, got "5px"',
    ],
    [
      { from: PARIS, to: TOKYO, svgOptions: { width: -1 } },
      RangeError,
      'svgOptions.width must be 0 or more, got -1',
    ],
    [
      { from: PARIS, to: TOKYO, svgOptions: { curvature: Infinity } },
      TypeError,
      'svgOptions.curvature must be a finite number, got Infinity',
    ],
    [
      { from: PARIS, to: TOKYO, svgOptions: { curvature: '0.5' } },
      TypeError,
      'svgOptions.curvature must be a finite number, got "0.5"',
    ],
  ])('addArc(%j) throws, and stores nothing', (arc, Kind, message) => {
    const map = new DottedMap({ height: 24 });
    expect(() => map.addArc(arc as any)).toThrow(new Kind(message));
    expect(map.getSVG()).not.toContain('data-arc');
  });

  it('addArc() with no argument names from.lat', () => {
    const map = new DottedMap({ height: 24 });
    expect(() => (map.addArc as any)()).toThrow(
      new TypeError('from.lat must be a finite number, got undefined'),
    );
  });

  it('getSVG checks the options of an arc that changed after it was added', () => {
    const map = new DottedMap({ height: 24 });
    const arc = map.addArc({ from: PARIS, to: TOKYO, svgOptions: {} });
    arc.svgOptions!.color = '"/><script>alert(1)</script>';
    expect(() => map.getSVG()).toThrow(
      new RangeError(
        'svgOptions.color must be a CSS colour, got "\\"/><script>alert(1)</script>"',
      ),
    );
    arc.svgOptions!.color = undefined;
    arc.svgOptions!.curvature = NaN;
    expect(() => map.getSVG()).toThrow(
      new TypeError('svgOptions.curvature must be a finite number, got NaN'),
    );
  });

  it('getSVG writes a changed position as a finite number', () => {
    const map = new DottedMap({ height: 24 });
    const arc = map.addArc({ from: PARIS, to: TOKYO });
    (arc.from as any).x = '1" onload="alert(1)';
    arc.to.y = Infinity;
    const svg = map.getSVG();
    expect(svg).not.toContain('onload');
    const [x1, , , , , y2] = paths(svg)[0].numbers;
    expect([x1, y2]).toEqual([0, 0]);
  });
});

describe('Arc types', () => {
  interface Route {
    airline: string;
  }

  it('types data by the type argument of the map, in both entries', () => {
    const map = new DottedMap<Route>({ height: 24 });
    const paris = map.addPin({ lat: 48.8566, lng: 2.3522 })!;
    // The point of a pin is a place an arc can go from.
    const arc = map.addArc({
      from: paris,
      to: { lat: 0, lng: 0 },
      data: { airline: 'AF' },
    });
    expectTypeOf(arc).toEqualTypeOf<PlacedArc<Route>>();
    expectTypeOf(arc.data).toEqualTypeOf<Route | undefined>();
    expectTypeOf(arc.from.x).toBeNumber();
    expectTypeOf(paris).toEqualTypeOf<Point<Route>>();
    expectTypeOf<Arc<Route>>().toEqualTypeOf<
      Parameters<typeof map.addArc>[0]
    >();
    const light = new DottedMapWithoutCountries<Route>({
      map: JSON.parse(getMapJSON({ height: 24 })),
    });
    expectTypeOf(light.addArc).toEqualTypeOf(map.addArc);

    // @ts-expect-error: `airlne` is not a field of Route.
    map.addArc({ from: paris, to: paris, data: { airlne: 'AF' } });
    // Each of these throws too, as JavaScript would call it.
    expect(() =>
      // @ts-expect-error: an arc needs `to`.
      map.addArc({ from: paris }),
    ).toThrow(TypeError);
    expect(() =>
      // @ts-expect-error: `curvature` is a number.
      map.addArc({ from: paris, to: paris, svgOptions: { curvature: '1' } }),
    ).toThrow(TypeError);
  });
});
