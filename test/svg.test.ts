// What getSVG writes today (the 1.x output), option by option and combined.
// 2.0 changes this output, so every element is compared in full.
import { describe, expect, it } from 'vitest';
import DottedMap from '../src/with-countries.js';

// Maps with the same settings share one cached grid, and a pin is written into
// it (setkernel/dotted-map-next#42). So the tests that add a pin use settings
// that no other test in this file uses.
// On the vertical grid, the 1.x default: these tests pin its output.
const spain = () =>
  new DottedMap({ height: 5, countries: ['ESP'], grid: 'vertical' });
const madrid = { lat: 40.4, lng: -3.7 };

type Draw = (x: number, y: number, r: number, fill: string) => string;

const circle: Draw = (x, y, r, fill) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" />`;

const hexagon: Draw = (x, y, r, fill) => {
  const w = Math.sqrt(3) * r;
  const corners = [
    [x + w, y - r],
    [x + w, y + r],
    [x, y + 2 * r],
    [x - w, y + r],
    [x - w, y - r],
    [x, y - 2 * r],
  ];
  return `<polygon points="${corners.join(' ')}" fill="${fill}" />`;
};

const elements = (svg: string) =>
  svg.match(/<(circle|polygon) [^>]*\/>/g) ?? [];

describe('getSVG', () => {
  it('writes the root from the map size and one circle of radius 0.5 per point', () => {
    const map = spain();
    const svg = map.getSVG({ color: '#000' });
    expect(map.image).toMatchObject({ width: 6, height: 5 });
    expect(svg).toMatch(
      /^<svg viewBox="0 0 6 5" xmlns="http:\/\/www\.w3\.org\/2000\/svg" style="background-color: transparent">\s+<circle /,
    );
    expect(svg).toMatch(/ \/>\s+<\/svg>$/);
    expect(elements(svg)).toEqual(
      map.getPoints().map(({ x, y }) => circle(x, y, 0.5, '#000')),
    );
  });

  it('draws a hexagon √3 × radius wide to each side and 2 × radius up and down', () => {
    const map = spain();
    expect(map.getPoints()[0]).toEqual({ x: 1, y: 1 });
    expect(
      elements(map.getSVG({ shape: 'hexagon', color: '#000', radius: 1 }))[0],
    ).toBe(
      '<polygon points="2.732050807568877,0 2.732050807568877,2 1,3 -0.7320508075688772,2 -0.7320508075688772,0 1,-1" fill="#000" />',
    );
  });

  it.each([
    '#abc',
    '#a1b2c3',
    'red',
    'rgb(1, 2, 3)',
    'rgba(1, 2, 3, 0.5)',
    'hsl(120, 50%, 50%)',
    'hsla(120, 50%, 50%, 0.3)',
    'transparent',
    'currentColor',
  ])(
    'writes the colour %s as given, as color and as backgroundColor',
    (color) => {
      const map = spain();
      expect(elements(map.getSVG({ color }))).toEqual(
        map.getPoints().map(({ x, y }) => circle(x, y, 0.5, color)),
      );
      const svg = map.getSVG({ color: '#000', backgroundColor: color });
      expect(svg).toContain(`style="background-color: ${color}"`);
      expect(svg).toContain('fill="#000"');
    },
  );

  it('trims the space around a colour', () => {
    const svg = spain().getSVG({
      color: '  #123456  ',
      backgroundColor: '\tred\n',
    });
    expect(svg).toContain('style="background-color: red"');
    expect(elements(svg).every((el) => el.endsWith(' fill="#123456" />'))).toBe(
      true,
    );
  });

  // Every combination of shape, radius and backgroundColor, each one left out
  // or set. The colour is always set: its default is a known bug (below).
  const combinations = ([undefined, 'circle', 'hexagon'] as const).flatMap(
    (shape) =>
      [undefined, 0.22].flatMap((radius) =>
        [undefined, '#020300'].map((backgroundColor) => ({
          shape,
          radius,
          backgroundColor,
        })),
      ),
  );

  it.each(combinations)(
    'combines shape $shape, radius $radius and backgroundColor $backgroundColor',
    ({ shape, radius, backgroundColor }) => {
      const map = spain();
      const svg = map.getSVG({
        shape,
        radius,
        backgroundColor,
        color: '#423B38',
      });
      const draw = shape === 'hexagon' ? hexagon : circle;
      expect(svg).toContain(
        ` style="background-color: ${backgroundColor ?? 'transparent'}">`,
      );
      expect(elements(svg)).toEqual(
        map.getPoints().map(({ x, y }) => draw(x, y, radius ?? 0.5, '#423B38')),
      );
    },
  );

  // Every pin here is Madrid on this one map, so each test's pin replaces the
  // one before it in the shared grid.
  describe.each([
    ['circle', circle],
    ['hexagon', hexagon],
  ] as const)('a pin on a map of shape %s', (shape, draw) => {
    it.each([
      [{ color: '#d6ff79', radius: 0.4 }, '#d6ff79', 0.4],
      [{ color: '#d6ff79' }, '#d6ff79', 0.2],
      [{ radius: 0.4 }, '#000', 0.4],
      [{}, '#000', 0.2],
      [undefined, '#000', 0.2],
    ])(
      'with svgOptions %o is drawn in %s at radius %s',
      (svgOptions, fill, r) => {
        const map = new DottedMap({
          height: 8,
          width: 8,
          countries: ['ESP'],
          grid: 'vertical',
        });
        const pin = map.addPin({ ...madrid, svgOptions })!;
        const svg = map.getSVG({ shape, color: '#000', radius: 0.2 });
        expect(elements(svg)).toEqual(
          map
            .getPoints()
            .map(({ x, y }) =>
              x === pin.x && y === pin.y
                ? draw(x, y, r, fill)
                : draw(x, y, 0.2, '#000'),
            ),
        );
        expect(elements(svg)).toContain(draw(4, 4, r, fill));
      },
    );
  });
});

// Each `it.fails` states the fixed behaviour and fails today. The fix makes the
// test body pass, `it.fails` then reports a failure, and the fix drops `.fails`.
describe('known bugs', () => {
  it.fails(
    'the default colour is currentColor (setkernel/dotted-map-next#46)',
    () => {
      // Today: fill="current", which is not a colour.
      expect(spain().getSVG({})).toContain('fill="currentColor"');
    },
  );

  it.fails(
    'a pin with svgOptions.radius 0 is drawn with r="0" (setkernel/dotted-map-next#46)',
    () => {
      // Today: the pin gets the map's radius.
      const map = new DottedMap({ height: 9, width: 9, countries: ['ESP'] });
      const pin = map.addPin({ ...madrid, svgOptions: { radius: 0 } })!;
      expect(map.getSVG({ color: '#000', radius: 0.2 })).toContain(
        `<circle cx="${pin.x}" cy="${pin.y}" r="0" `,
      );
    },
  );

  it('a pin on a dot of the diagonal grid is drawn once (setkernel/dotted-map-next#14)', () => {
    // 1.x: the grid keyed a dot by column and row and addPin keyed it by
    // position, so the dot under the pin stayed and both were drawn.
    const map = new DottedMap({
      height: 8,
      width: 8,
      countries: ['ESP'],
      grid: 'diagonal',
    });
    const before = elements(map.getSVG({ color: '#000' })).length;
    map.addPin({ ...madrid, svgOptions: { color: '#d6ff79' } });
    expect(elements(map.getSVG({ color: '#000' }))).toHaveLength(before);
  });

  it('a pin is not drawn on another map with the same settings (setkernel/dotted-map-next#42)', () => {
    // 1.x: addPin wrote into the cached grid that both maps shared.
    const settings = { height: 7, width: 7, countries: ['ESP'] };
    new DottedMap(settings).addPin({
      ...madrid,
      svgOptions: { color: '#d6ff79' },
    });
    expect(new DottedMap(settings).getSVG({ color: '#000' })).not.toContain(
      '#d6ff79',
    );
  });

  it('a pin that avoidOuterPins rejects is not drawn (setkernel/dotted-map-next#43)', () => {
    // 1.x: addPin stored a point with no position, drawn at 0,0.
    const map = new DottedMap({
      height: 10,
      width: 10,
      countries: ['ESP'],
      avoidOuterPins: true,
    });
    const before = elements(map.getSVG({ color: '#000' })).length;
    map.addPin({ lat: 0, lng: -30 });
    expect(elements(map.getSVG({ color: '#000' }))).toHaveLength(before);
  });
});
