// What getSVG writes today (the 1.x output), option by option and combined.
// 2.0 changes this output, so every element is compared in full.
import { describe, expect, it } from 'vitest';
import DottedMap from '../src/with-countries.js';
import type { Settings } from '../src/with-countries.js';
import type { SvgSettings } from '../src/without-countries.js';

// Maps with the same settings share one cached grid, and a pin is written into
// it (setkernel/dotted-map-next#42). So the tests that add a pin use settings
// that no other test in this file uses.
// On the vertical grid, the 1.x default: these tests pin its output.
const spain = () =>
  new DottedMap({ height: 5, countries: ['ESP'], grid: 'vertical' });
const madrid = { lat: 40.4, lng: -3.7 };

// A number as getSVG writes it: with at most 3 decimals
// (setkernel/dotted-map-next#51).
const short = (value: number) => Number(value.toFixed(3));

// The group that holds every dot and every pin: the map's colour is written
// once, there.
const group = (fill: string) => `<g fill="${fill}">`;

// Inside it, the dots of each country have a group of their own, and the pins
// one group after them (setkernel/dotted-map-next#73). Every dot of `spain()`
// is in Spain.
const spanish = (dots: string[]) =>
  `<g data-country="ESP">${dots.join('')}</g>`;
const pinGroup = (pins: string[]) => `<g data-pin="">${pins.join('')}</g>`;

// `fill` is a pin's own colour. A dot has none, and neither has a pin that
// sets no colour. `index` is a pin's `data-index`: a dot has none.
type Draw = (
  x: number,
  y: number,
  r: number,
  fill?: string,
  index?: number,
) => string;

const own = (fill?: string, index?: number) =>
  (fill === undefined ? '' : ` fill="${fill}"`) +
  (index === undefined ? '' : ` data-index="${index}"`);

const circle: Draw = (x, y, r, fill, index) =>
  `<circle cx="${short(x)}" cy="${short(y)}" r="${short(r)}"${own(fill, index)}/>`;

const hexagon: Draw = (x, y, r, fill, index) => {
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
    .map((corner) => corner.map(short))
    .join(' ')}"${own(fill, index)}/>`;
};

const elements = (svg: string) =>
  svg.match(/<(circle|polygon) [^>]*\/>/g) ?? [];

// The elements of `svg`, a drawing of `map`, in the order of getPoints(). On
// a map of more than one country the SVG has the dots of each country
// together (setkernel/dotted-map-next#73). The order is found from the
// circles of the same map: it is the same for every shape.
const inPointOrder = (map: DottedMap, svg: string) => {
  const drawn = elements(map.getSVG()).map((circle) =>
    /cx="([^"]*)" cy="([^"]*)"/.exec(circle)!.slice(1).join(','),
  );
  return map
    .getPoints()
    .map(({ x, y }) => elements(svg)[drawn.indexOf(`${short(x)},${short(y)}`)]);
};

// The background: a rectangle of the viewBox's size, at its origin.
const background = (fill: string) =>
  `<rect x="-0.5" y="-0.5" width="100%" height="100%" fill="${fill}"/>`;

describe('getSVG', () => {
  it('writes the root from the map size and one circle of radius 0.3 per point', () => {
    const map = spain();
    const svg = map.getSVG({ color: '#000' });
    expect(map.image).toMatchObject({ width: 6, height: 5 });
    expect(svg).toMatch(
      /^<svg viewBox="-0\.5 -0\.5 6 5" xmlns="http:\/\/www\.w3\.org\/2000\/svg" aria-hidden="true"><g fill="#000"><g data-country="ESP"><circle /,
    );
    expect(svg).toMatch(/"\/><\/g><g data-pin=""><\/g><\/g><\/svg>$/);
    expect(elements(svg)).toEqual(
      map.getPoints().map(({ x, y }) => circle(x, y, 0.3)),
    );
  });

  it('draws a hexagon radius wide to each side and 2 × radius / √3 up and down', () => {
    const map = spain();
    expect(map.getPoints()[0]).toEqual({ x: 1, y: 1 });
    expect(
      elements(map.getSVG({ shape: 'hexagon', color: '#000', radius: 1 }))[0],
    ).toBe(
      '<polygon points="2,0.423 2,1.577 1,2.155 0,1.577 0,0.423 1,-0.155"/>',
    );
  });

  // A hexagon's `radius` is the distance from its centre to the middle of a
  // side, so the hexagon wraps the circle of the same radius
  // (setkernel/dotted-map-next#50). 1.x put the corners 2 × radius from the
  // centre: about twice the size of that circle.
  it('draws a hexagon of radius 0.5 at (10, 10) with its corners at (10 ± 0.5, 10 ± 0.289) and (10, 10 ± 0.577)', () => {
    // Every cell of this region is land, so the grid has a dot at (10, 10).
    const map = new DottedMap({
      height: 11,
      width: 11,
      region: { lat: { min: 20, max: 30 }, lng: { min: 0, max: 20 } },
      grid: 'vertical',
    });
    const index = map.getPoints().findIndex(({ x, y }) => x === 10 && y === 10);
    expect(index).not.toBe(-1);
    const polygon = inPointOrder(
      map,
      map.getSVG({ shape: 'hexagon', color: '#000', radius: 0.5 }),
    )[index];
    const corners = /^<polygon points="([^"]*)"/
      .exec(polygon)![1]
      .split(' ')
      .map((corner) => corner.split(',').map((n) => Number(n).toFixed(3)));
    // In the order they are written: from the upper right, clockwise.
    expect(corners).toEqual([
      ['10.500', '9.711'],
      ['10.500', '10.289'],
      ['10.000', '10.577'],
      ['9.500', '10.289'],
      ['9.500', '9.711'],
      ['10.000', '9.423'],
    ]);
  });

  // On the diagonal grid a dot has six neighbours, each one unit away, and a
  // hexagon's sides are `radius` from its centre. So at radius 0.5 a hexagon
  // meets each neighbour on one whole side: no gap and no overlap
  // (setkernel/dotted-map-next#71).
  it('hexagons of radius 0.5 on the diagonal grid share one whole side with each of their six neighbours', () => {
    // Every cell of this region is land, so no neighbour is missing.
    const map = new DottedMap({
      height: 11,
      width: 11,
      region: { lat: { min: 20, max: 30 }, lng: { min: 0, max: 20 } },
      grid: 'diagonal',
    });
    const points = map.getPoints();
    const polygons = inPointOrder(
      map,
      map.getSVG({ shape: 'hexagon', color: '#000', radius: 0.5 }),
    );
    const EPSILON = 1e-9;
    const cornersAt = (x: number, y: number) => {
      const index = points.findIndex(
        (point) =>
          Math.abs(point.x - x) < EPSILON && Math.abs(point.y - y) < EPSILON,
      );
      expect(index).not.toBe(-1);
      return /^<polygon points="([^"]*)"/
        .exec(polygons[index])![1]
        .split(' ')
        .map((corner) => corner.split(',').map(Number));
    };
    // The third row: its dots are half a unit to the right.
    const ystep = Math.sqrt(3) / 2;
    const [x, y] = [4.5, 2 * ystep];
    const own = cornersAt(x, y);
    const neighbours = [
      [x + 1, y],
      [x + 0.5, y + ystep],
      [x - 0.5, y + ystep],
      [x - 1, y],
      [x - 0.5, y - ystep],
      [x + 0.5, y - ystep],
    ];
    // How many neighbours meet the hexagon at each of its corners.
    const met = own.map(() => 0);
    for (const [nx, ny] of neighbours) {
      const theirs = cornersAt(nx, ny);
      const shared = own.flatMap(([cx, cy], corner) =>
        theirs.some(
          ([tx, ty]) =>
            Math.abs(cx - tx) < EPSILON && Math.abs(cy - ty) < EPSILON,
        )
          ? [corner]
          : [],
      );
      // Two corners, the two ends of one side: 2 × 0.5 / √3 apart. The two
      // centres are on each side of it, so the hexagons cannot overlap. The
      // SVG writes 3 decimals, so the side is that length to within 0.005.
      expect(shared).toHaveLength(2);
      const [[ax, ay], [bx, by]] = shared.map((corner) => own[corner]);
      expect(Math.hypot(ax - bx, ay - by)).toBeCloseTo(1 / Math.sqrt(3), 2);
      shared.forEach((corner) => (met[corner] += 1));
    }
    // Each side goes to one neighbour, so two neighbours meet at each corner.
    expect(met).toEqual([2, 2, 2, 2, 2, 2]);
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
    // CSS syntax that 1.x replaced by #000000 (setkernel/dotted-map-next#46).
    '#11223344',
    '#abcd',
    'rgb(0 0 0 / 50%)',
    'rgb(10%, 20%, 30%)',
    'hsl(210.5, 50%, 50%)',
    'var(--dot)',
    'oklch(60% 0.15 50)',
    'hwb(194 0% 0% / .5)',
    'lab(50% 40 59.5)',
    'lch(52.2% 72.2 50)',
    'oklab(59% 0.1 -0.1)',
    'color(display-p3 1 0.5 0)',
    'color-mix(in srgb, #34c9eb 25%, white)',
    'color-mix(in oklch, var(--dot, rgb(0 0 0 / 50%)) 40%, RGB(1e2 +0 0))',
    'inherit',
  ])(
    "writes the colour %s as given, as color, as backgroundColor and as a pin's svgOptions.color",
    (color) => {
      const map = spain();
      const dots = map.getPoints().map(({ x, y }) => circle(x, y, 0.3));
      expect(map.getSVG({ color })).toContain(
        `${group(color)}${spanish(dots)}`,
      );
      const svg = map.getSVG({ color: '#000', backgroundColor: color });
      // `transparent` paints nothing, so no rectangle is written for it.
      expect(svg.match(/<rect [^>]*\/>/g) ?? []).toEqual(
        color === 'transparent' ? [] : [background(color)],
      );
      expect(svg).toContain('fill="#000"');

      const pin = map.addPin({ ...madrid, svgOptions: { color } })!;
      expect(map.getSVG({ color: '#000' })).toContain(
        circle(pin.x, pin.y, 0.6, color, 0),
      );
    },
  );

  it('trims the space around a colour', () => {
    const svg = spain().getSVG({
      color: '  #123456  ',
      backgroundColor: '\tred\n',
    });
    expect(svg).toContain(background('red'));
    expect(svg).toContain(group('#123456'));
  });

  it.each([0, 0.22, 2000])(
    'writes the radius %s as given, for the dots and for a pin',
    (radius) => {
      const map = spain();
      expect(elements(map.getSVG({ color: '#000', radius }))).toEqual(
        map.getPoints().map(({ x, y }) => circle(x, y, radius)),
      );
      const pin = map.addPin({ ...madrid, svgOptions: { radius } })!;
      expect(map.getSVG({ color: '#000' })).toContain(
        circle(pin.x, pin.y, radius, undefined, 0),
      );
    },
  );

  // Every combination of shape, radius and backgroundColor, each one left out
  // or set. The colour is always set; its default is tested below.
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
      expect(svg.match(/<rect [^>]*\/>/g) ?? []).toEqual(
        backgroundColor === undefined ? [] : [background(backgroundColor)],
      );
      expect(svg).toContain(group('#423B38'));
      expect(elements(svg)).toEqual(
        map.getPoints().map(({ x, y }) => draw(x, y, radius ?? 0.3)),
      );
    },
  );

  // The background is a rectangle, not a `style` attribute on the root: a
  // Content-Security-Policy whose `style-src` has no 'unsafe-inline' refuses
  // that attribute (setkernel/dotted-map-next#47).
  describe.each(['circle', 'hexagon'] as const)(
    'the background of a map of shape %s',
    (shape) => {
      it.each([
        '#020300',
        'rgb(0 0 0 / 50%)',
        'var(--page)',
        'currentColor',
        'inherit',
      ])(
        '%s is one rectangle before the dots that covers the viewBox',
        (backgroundColor) => {
          const map = spain();
          map.addPin({ ...madrid, svgOptions: { color: '#d6ff79' } });
          const svg = map.getSVG({ shape, color: '#000', backgroundColor });
          expect(svg).not.toContain('style=');

          const children = svg.match(/<(?!\/?svg)[^>]*>/g) ?? [];
          expect(children[0]).toBe(background(backgroundColor));
          // The pin is drawn last, in the pin group.
          const drawn = elements(svg);
          expect(children.slice(1).join('')).toBe(
            `${group('#000')}${spanish(drawn.slice(0, -1))}${pinGroup(drawn.slice(-1))}</g>`,
          );
          expect(elements(svg)).toHaveLength(map.getPoints().length);

          // 100% of the viewBox's width and height, from its origin: the
          // rectangle's `x` and `y` are where the viewBox starts.
          expect(svg).toMatch(/^<svg viewBox="-0\.5 -0\.5 6 5" /);
        },
      );

      it.each<[string, string | undefined]>([
        ['left out', undefined],
        ['transparent', 'transparent'],
        ['Transparent', 'Transparent'],
        [' transparent ', ' transparent '],
      ])('%s writes no rectangle and no style', (_name, backgroundColor) => {
        const map = spain();
        map.addPin({ ...madrid, svgOptions: { color: '#d6ff79' } });
        for (const svg of [
          map.getSVG({ shape, backgroundColor }),
          ...(backgroundColor === undefined
            ? [map.getSVG({ shape }), map.getSVG({}), map.getSVG()]
            : []),
        ]) {
          expect(svg).not.toContain('style=');
          expect(svg).not.toContain('<rect');
          const drawn = elements(svg);
          expect(svg.match(/<(?!\/?svg)[^>]*>/g)!.join('')).toBe(
            `${group('currentColor')}${spanish(drawn.slice(0, -1))}${pinGroup(drawn.slice(-1))}</g>`,
          );
        }
      });
    },
  );

  // Every pin here is Madrid on this one map, so each test's pin replaces the
  // one before it in the shared grid.
  describe.each([
    ['circle', circle],
    ['hexagon', hexagon],
  ] as const)('a pin on a map of shape %s', (shape, draw) => {
    // The map's colour is the group's `fill`: a pin has a `fill` only for a
    // colour of its own, and a dot never has one.
    it.each([
      [{ color: '#d6ff79', radius: 0.4 }, '#d6ff79', 0.4],
      [{ color: '#d6ff79' }, '#d6ff79', 0.4],
      [{ radius: 0.4 }, undefined, 0.4],
      [{}, undefined, 0.4],
      [undefined, undefined, 0.4],
    ])(
      'with svgOptions %o has the fill %s and the radius %s',
      (svgOptions, fill, r) => {
        const map = new DottedMap({
          height: 8,
          width: 8,
          countries: ['ESP'],
          grid: 'vertical',
        });
        const pin = map.addPin({ ...madrid, svgOptions })!;
        const svg = map.getSVG({ shape, color: '#000', radius: 0.2 });
        expect(svg).toContain(group('#000'));
        // The pin is drawn after the dots (setkernel/dotted-map-next#73).
        expect(elements(svg)).toEqual([
          ...map
            .getPoints()
            .filter(({ x, y }) => x !== pin.x || y !== pin.y)
            .map(({ x, y }) => draw(x, y, 0.2)),
          draw(pin.x, pin.y, r, fill, 0),
        ]);
        expect(elements(svg)).toContain(draw(4, 4, r, fill, 0));
      },
    );
  });
});

// The hooks for the page's CSS and scripts (setkernel/dotted-map-next#73): one
// `<g data-country="…">` for each country that has dots, then one
// `<g data-pin="">` that holds every pin.
describe('the groups of the countries and of the pins', () => {
  const paris = { lat: 48.8566, lng: 2.3522 };
  const berlin = { lat: 52.52, lng: 13.405 };
  // The shapes in each country's group, by its id, in the order of the groups.
  const groupsOf = (svg: string): [string, string[]][] =>
    [...svg.matchAll(/<g data-country="([^"]*)">(.*?)<\/g>/g)].map(
      ([, country, shapes]) => [country, elements(shapes)],
    );

  it.each<[string, Settings]>([
    ['the world', { height: 60 }],
    ['France and Germany', { height: 30, countries: ['FRA', 'DEU'] }],
  ])(
    'on %s, the dot of Paris is in the group of France, and each dot in the group of one country',
    (_name, settings) => {
      const map = new DottedMap(settings);
      const { x, y } = map.getPin(paris)!;
      const dot = circle(x, y, 0.3);
      const groups = groupsOf(map.getSVG());

      const countries = groups.map(([country]) => country);
      expect(countries).toContain('FRA');
      expect(countries).toContain('DEU');
      expect(new Set(countries).size).toBe(countries.length);
      expect(groups.filter(([, shapes]) => shapes.includes(dot))).toEqual([
        ['FRA', expect.any(Array)],
      ]);
      expect(groups.flatMap(([, shapes]) => shapes)).toHaveLength(
        map.getPoints().length,
      );
    },
  );

  it('has every pin in one group after the groups of the countries', () => {
    const map = new DottedMap({ height: 20, countries: ['FRA', 'DEU'] });
    const dots = map.getPoints().length;
    const [inParis, inBerlin] = [paris, berlin].map((pin) => map.addPin(pin)!);
    // Each pin is on a dot, which it replaces.
    expect(map.getPoints()).toHaveLength(dots);

    const svg = map.getSVG();
    expect(svg).toMatch(
      /^<svg [^>]*><g fill="currentColor">(<g data-country="[A-Z]{3}">(<circle [^>]*\/>)+<\/g>){2}<g data-pin="">/,
    );
    // In the order of getPoints(): Berlin's row is above the row of Paris.
    // Each has the index of its addPin() call.
    const drawn = [
      circle(inBerlin.x, inBerlin.y, 0.6, undefined, 1),
      circle(inParis.x, inParis.y, 0.6, undefined, 0),
    ];
    expect(svg).toContain(`${pinGroup(drawn)}</g></svg>`);
    expect(elements(svg)).toHaveLength(dots);
  });
});

// What a screen reader gets (setkernel/dotted-map-next#48): a map with a title
// is one named image, and a map without one is hidden.
describe('title and description', () => {
  const ROOT =
    '<svg viewBox="-0.5 -0.5 6 5" xmlns="http://www.w3.org/2000/svg"';
  // The root's opening tag and its children before the background and the
  // group of dots.
  const head = (svg: string) =>
    svg.slice(0, svg.search(/<(rect|g) /)).split(/(?=<[a-z])/);

  it('names the map: role and aria-label on the root, then <title> and <desc>, before the background', () => {
    const svg = spain().getSVG({
      title: 'Offices',
      description: 'Our 4 offices',
      backgroundColor: '#fff',
    });
    expect(head(svg)).toEqual([
      `${ROOT} role="img" aria-label="Offices">`,
      '<title>Offices</title>',
      '<desc>Our 4 offices</desc>',
    ]);
    expect(svg).toMatch(/<\/desc><rect [^>]*\/><g [^>]*><g [^>]*><circle /);
    expect(svg).not.toContain('aria-hidden');
  });

  it('writes no <desc> for a title alone', () => {
    expect(head(spain().getSVG({ title: 'Offices' }))).toEqual([
      `${ROOT} role="img" aria-label="Offices">`,
      '<title>Offices</title>',
    ]);
  });

  it.each<[string, SvgSettings | undefined]>([
    ['no argument', undefined],
    ['no option', {}],
    ['an empty title', { title: '', description: 'Our 4 offices' }],
    ['a title of white space', { title: ' \n\t' }],
    ['a description alone', { description: 'Our 4 offices' }],
  ])(
    'hides the map with %s: aria-hidden, and no <title> or <desc>',
    (_, settings) => {
      const svg = spain().getSVG(settings);
      expect(head(svg)).toEqual([`${ROOT} aria-hidden="true">`]);
      expect(svg).not.toMatch(/<title|<desc|role=|aria-label/);
    },
  );

  it('escapes <, >, &, " and \' in the attribute and in both elements', () => {
    const svg = spain().getSVG({
      title: `Tom & "Jerry" <b>'s</b>`,
      description: '</desc><script>alert(1)</script>',
    });
    const title = 'Tom &amp; &quot;Jerry&quot; &lt;b&gt;&#39;s&lt;/b&gt;';
    expect(head(svg)).toEqual([
      `${ROOT} role="img" aria-label="${title}">`,
      `<title>${title}</title>`,
      '<desc>&lt;/desc&gt;&lt;script&gt;alert(1)&lt;/script&gt;</desc>',
    ]);
    expect(svg).not.toContain('<script');
  });

  it('leaves out the characters XML cannot hold, and the space around the text', () => {
    // NUL, a vertical tab, half a surrogate pair and U+FFFF go. The tab, the
    // line feed and the map emoji (a whole surrogate pair) stay.
    const title = ' Off\u0000ic\u000Bes\uD83D\uFFFF\t\u{1F5FA}\nmap ';
    const written = 'Offices\t\u{1F5FA}\nmap';
    const svg = spain().getSVG({ title });
    expect(svg).toContain(` aria-label="${written}">`);
    expect(svg).toContain(`<title>${written}</title>`);
  });

  it.each<[string, unknown]>([
    ['title', 5],
    ['title', null],
    ['description', ['Our 4 offices']],
    ['description', false],
  ])('throws a TypeError that names %s when it is %j', (option, value) => {
    const settings = { title: 'Offices', [option]: value } as SvgSettings;
    expect(() => spain().getSVG(settings)).toThrow(TypeError);
    expect(() => spain().getSVG(settings)).toThrow(
      new RegExp(`^${option} must be a string, got `),
    );
  });
});

// The caller's class on the root (setkernel/dotted-map-next#75), to size and
// theme the map without cutting the string open.
describe('className', () => {
  const ROOT =
    '<svg viewBox="-0.5 -0.5 6 5" xmlns="http://www.w3.org/2000/svg"';

  it('writes the class on the root, before role and aria-label', () => {
    const svg = spain().getSVG({ className: 'w-full text-slate-400' });
    expect(
      svg.startsWith(
        `${ROOT} class="w-full text-slate-400" aria-hidden="true"><g `,
      ),
    ).toBe(true);
    expect(spain().getSVG({ className: ' map ', title: 'Offices' })).toContain(
      `${ROOT} class="map" role="img" aria-label="Offices"><title>`,
    );
  });

  it.each<[string, SvgSettings | undefined]>([
    ['no argument', undefined],
    ['no className', { title: 'Offices' }],
    ['an empty className', { className: '' }],
    ['a className of white space', { className: ' \n\t' }],
  ])('writes no class with %s', (_, settings) => {
    expect(spain().getSVG(settings)).not.toContain('class=');
  });

  it('writes no class and no id on any other element', () => {
    const map = new DottedMap({ height: 5, countries: ['ESP', 'PRT'] });
    map.addPin({ ...madrid, svgOptions: { color: 'red', radius: 0.4 } });
    map.addPin({ lat: 38.7, lng: -9.1 });
    for (const shape of ['circle', 'hexagon'] as const) {
      const svg = map.getSVG({
        shape,
        className: 'map',
        title: 'Offices',
        description: 'Our 2 offices',
        backgroundColor: '#fff',
      });
      expect(svg.match(/ class=/g)).toHaveLength(1);
      expect(svg).toMatch(/^<svg [^>]* class="map"[^>]*>/);
      expect(svg).not.toMatch(/ id=/);
    }
  });

  it('escapes the class and the title: no new attribute and no new element', () => {
    const svg = spain().getSVG({
      className: 'x" onload="alert(1)',
      title: '</title><script>',
    });
    const name = '&lt;/title&gt;&lt;script&gt;';
    expect(svg).toContain(
      `${ROOT} class="x&quot; onload=&quot;alert(1)" role="img" aria-label="${name}"><title>${name}</title><g `,
    );
    // The root's attributes and every element are those of the same map with
    // plain values.
    const plain = spain().getSVG({ className: 'map', title: 'Offices' });
    const markup = (text: string) => [
      [...text.match(/^<svg[^>]*>/)![0].matchAll(/ ([\w-]+)="[^"]*"/g)].map(
        ([, attribute]) => attribute,
      ),
      text.match(/<\/?[a-z]+/g),
    ];
    expect(markup(svg)).toEqual(markup(plain));
    expect(svg).not.toContain('<script');
  });

  it.each<unknown>([5, null, ['map'], false])(
    'throws a TypeError that names className when it is %j',
    (value) => {
      const settings = { className: value } as SvgSettings;
      expect(() => spain().getSVG(settings)).toThrow(TypeError);
      expect(() => spain().getSVG(settings)).toThrow(
        /^className must be a string, got /,
      );
    },
  );
});

// The colours of countries written into the SVG, for a file or an `<img>` that
// page CSS cannot reach (setkernel/dotted-map-next#74).
describe('countryColors', () => {
  const europe = () => new DottedMap({ height: 30, countries: ['FRA', 'DEU'] });
  // Each opening tag of a group, an element that is not a dot.
  const groupTags = (svg: string) => svg.match(/<g[^>]*>/g) ?? [];

  it.each<[string, SvgSettings]>([
    ['the default colour', {}],
    ['a colour of the map', { color: '#cccccc' }],
    ['hexagons', { shape: 'hexagon' }],
  ])(
    'with %s, colours the group of FRA and nothing else, and gives no dot a fill',
    (_name, settings) => {
      const map = europe();
      const plain = map.getSVG(settings);
      const svg = map.getSVG({
        ...settings,
        countryColors: { FRA: '#e11d48' },
      });

      expect(svg.match(/color="#e11d48"/g)).toHaveLength(1);
      expect(svg).toContain(
        '<g data-country="FRA" fill="currentColor" color="#e11d48">',
      );
      expect(groupTags(svg).filter((tag) => tag.includes(' color='))).toEqual([
        '<g data-country="FRA" fill="currentColor" color="#e11d48">',
      ]);
      expect(elements(svg)).toEqual(elements(plain));
      expect(elements(svg).some((dot) => dot.includes('fill='))).toBe(false);
      // Only the opening tag of FRA's group changes.
      expect(svg.replace(' fill="currentColor" color="#e11d48"', '')).toBe(
        plain,
      );
    },
  );

  it('colours each country it lists, and draws a map with none, an empty object or a country with no dots as without it', () => {
    const map = europe();
    const plain = map.getSVG();
    const svg = map.getSVG({
      countryColors: { DEU: ' oklch(60% 0.15 50) ', FRA: 'teal' },
    });
    expect(groupTags(svg).filter((tag) => tag.includes(' color='))).toEqual([
      '<g data-country="DEU" fill="currentColor" color="oklch(60% 0.15 50)">',
      '<g data-country="FRA" fill="currentColor" color="teal">',
    ]);
    const none: SvgSettings['countryColors'][] = [
      undefined,
      {},
      { USA: '#e11d48' },
    ];
    for (const countryColors of none) {
      expect(map.getSVG({ countryColors })).toBe(plain);
    }
  });

  it('leaves a pin on a coloured country in the pin group, with no colour of the country', () => {
    const map = new DottedMap({ height: 31, countries: ['FRA', 'DEU'] });
    map.addPin({ lat: 48.8566, lng: 2.3522 });
    map.addPin({ lat: 52.52, lng: 13.405, svgOptions: { color: 'red' } });
    const svg = map.getSVG({ countryColors: { FRA: 'blue', DEU: 'blue' } });
    const pins = svg.slice(svg.indexOf('<g data-pin="">'));
    expect(pins).not.toContain('blue');
    expect(pins.match(/ fill="red"/g)).toHaveLength(1);
  });

  it.each([
    [['XYZ'], 'Invalid country codes: XYZ'],
    [['FRA', 'fra', 'XYZ'], 'Invalid country codes: fra, XYZ'],
    [['-99'], 'Invalid country codes: -99 (-99 was the id of two territories'],
  ])(
    'throws the error of the constructor for the codes %j',
    (codes, message) => {
      const errorOf = (run: () => unknown) => {
        try {
          run();
        } catch (error) {
          return error;
        }
        return 'no error';
      };
      const countryColors = Object.fromEntries(codes.map((c) => [c, 'red']));
      const error = errorOf(() => europe().getSVG({ countryColors }));
      expect(error).toEqual(
        errorOf(() => new DottedMap({ height: 5, countries: codes })),
      );
      expect((error as Error).message).toContain(message);
    },
  );

  it.each(['#12345', 'url(#a)', 'red; x', '', 5])(
    'throws the error of color for the colour %j, and names the country',
    (color) => {
      const draw = () =>
        europe().getSVG({
          countryColors: { DEU: 'red', FRA: color },
        } as SvgSettings);
      expect(draw).toThrow(typeof color === 'string' ? RangeError : TypeError);
      expect(draw).toThrow(/^countryColors\.FRA must be a CSS colour, got /);
    },
  );

  it.each<unknown>(['FRA', 5, null, [['FRA', 'red']]])(
    'throws a TypeError that names countryColors when it is %j',
    (countryColors) => {
      const draw = () => europe().getSVG({ countryColors } as SvgSettings);
      expect(draw).toThrow(TypeError);
      expect(draw).toThrow(/^countryColors must be an object, got /);
    },
  );
});

// Each `it.fails` states the fixed behaviour and fails today. The fix makes the
// test body pass, `it.fails` then reports a failure, and the fix drops `.fails`.
describe('known bugs', () => {
  // 1.x: getSVG({}) wrote fill="current", which is not a colour, and getSVG()
  // threw "Cannot read properties of undefined (reading 'shape')".
  it.each<[string, (map: ReturnType<typeof spain>) => string]>([
    ['getSVG({})', (map) => map.getSVG({})],
    ['getSVG()', (map) => map.getSVG()],
  ])(
    '%s draws every dot in currentColor, the default (setkernel/dotted-map-next#46)',
    (_call, draw) => {
      const map = spain();
      const dots = map.getPoints().map(({ x, y }) => circle(x, y, 0.3));
      expect(draw(map)).toContain(`${group('currentColor')}${spanish(dots)}`);
    },
  );

  it('a pin with svgOptions.radius 0 is drawn with r="0" (setkernel/dotted-map-next#46)', () => {
    // 1.x: the pin got the map's radius.
    const map = new DottedMap({ height: 9, width: 9, countries: ['ESP'] });
    const pin = map.addPin({ ...madrid, svgOptions: { radius: 0 } })!;
    expect(map.getSVG({ color: '#000', radius: 0.2 })).toContain(
      circle(pin.x, pin.y, 0, undefined, 0),
    );
  });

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

// 2.0 refuses an option that it cannot draw. 1.x drew #000000, a radius of 0.5
// or circles in its place (setkernel/dotted-map-next#46).
describe('an option that cannot be drawn', () => {
  // Nothing of a refused pin is stored.
  const expectNoPin = (map: ReturnType<typeof spain>) =>
    expect(map.getPoints()).toEqual(spain().getPoints());

  it.each([
    '#12345',
    '#1234567',
    '#12',
    '#ggg',
    'notacolour(',
    'notacolour(1)',
    'url(#a)',
    'URL(#a)',
    'var(--dot, url(#a))',
    'red; x',
    'two words',
    'rgb(0 0 0',
    'rgb(0 0 0))',
    'rgb(0) (0)',
    'rgb(0 0 0) red',
    'rgb(0 0 0); x',
    'rgb("0" 0 0)',
    'rgb(0\n0 0)',
    '',
  ])('the colour %j throws a RangeError that names the option', (color) => {
    const map = spain();
    for (const option of ['color', 'backgroundColor'] as const) {
      const draw = () => map.getSVG({ [option]: color });
      expect(draw).toThrow(RangeError);
      expect(draw).toThrow(new RegExp(`^${option} must be a CSS colour, got `));
    }
    const add = () => map.addPin({ ...madrid, svgOptions: { color } });
    expect(add).toThrow(RangeError);
    expect(add).toThrow(/^svgOptions\.color must be a CSS colour, got /);
    expectNoPin(map);
  });

  it.each<[string, unknown]>([
    ['123', 123],
    ['null', null],
    ['true', true],
    ["['red']", ['red']],
    ["{ toString: () => 'red' }", { toString: () => 'red' }],
  ])(
    'the colour %s, which is not a string, throws a TypeError that names the option',
    (_name, value) => {
      const color = value as string;
      const map = spain();
      for (const option of ['color', 'backgroundColor'] as const) {
        const draw = () => map.getSVG({ [option]: color });
        expect(draw).toThrow(TypeError);
        expect(draw).toThrow(
          new RegExp(`^${option} must be a CSS colour, got `),
        );
      }
      const add = () => map.addPin({ ...madrid, svgOptions: { color } });
      expect(add).toThrow(TypeError);
      expect(add).toThrow(/^svgOptions\.color must be a CSS colour, got /);
      expectNoPin(map);
    },
  );

  it.each<[string, unknown, ErrorConstructor, string]>([
    ["'5px'", '5px', TypeError, 'a finite number'],
    ["'5'", '5', TypeError, 'a finite number'],
    ['NaN', NaN, TypeError, 'a finite number'],
    ['Infinity', Infinity, TypeError, 'a finite number'],
    ['null', null, TypeError, 'a finite number'],
    ['-1', -1, RangeError, '0 or more'],
    ['-0.001', -0.001, RangeError, '0 or more'],
  ])(
    'the radius %s throws an error that names the option',
    (_name, value, type, rule) => {
      const radius = value as number;
      const map = spain();
      for (const shape of ['circle', 'hexagon'] as const) {
        const draw = () => map.getSVG({ shape, radius });
        expect(draw).toThrow(type);
        expect(draw).toThrow(new RegExp(`^radius must be ${rule}, got `));
      }
      const add = () => map.addPin({ ...madrid, svgOptions: { radius } });
      expect(add).toThrow(type);
      expect(add).toThrow(
        new RegExp(`^svgOptions\\.radius must be ${rule}, got `),
      );
      expectNoPin(map);
    },
  );

  it.each<[string, unknown, ErrorConstructor]>([
    ["'square'", 'square', RangeError],
    ["'Circle'", 'Circle', RangeError],
    ["''", '', RangeError],
    ['null', null, TypeError],
    ['1', 1, TypeError],
  ])(
    'the shape %s throws an error that names the option',
    (_name, shape, type) => {
      const draw = () => spain().getSVG({ shape: shape as 'circle' });
      expect(draw).toThrow(type);
      expect(draw).toThrow(/^shape must be 'circle' or 'hexagon', got /);
    },
  );

  it("stops getSVG when it is a pin's svgOptions that changed after addPin", () => {
    const map = spain();
    const pin = map.addPin({ ...madrid, svgOptions: { color: 'red' } })!;

    pin.svgOptions = { color: '#12345' };
    expect(() => map.getSVG()).toThrow(RangeError);
    expect(() => map.getSVG()).toThrow(/^svgOptions\.color must be /);

    pin.svgOptions = { radius: '5px' as unknown as number };
    expect(() => map.getSVG()).toThrow(TypeError);
    expect(() => map.getSVG()).toThrow(/^svgOptions\.radius must be /);

    pin.svgOptions = { color: 'red', radius: 0 };
    expect(map.getSVG()).toContain(circle(pin.x, pin.y, 0, 'red', 0));
  });
});

// The viewBox holds every dot whole (setkernel/dotted-map-next#49). 1.x
// started it at the centre of the first column and of the first row, so the
// dots there were cut in half.
describe('the viewBox', () => {
  const edges = (svg: string) => {
    const [x, y, width, height] = /^<svg viewBox="([^"]*)"/
      .exec(svg)![1]
      .split(' ')
      .map(Number);
    return { left: x, top: y, right: x + width, bottom: y + height };
  };
  // Rounding in the sums below, far under any size that can be seen.
  const EPSILON = 1e-9;
  // The height of the viewBox is written with 3 decimals, and `getPoints()`
  // keeps them all (setkernel/dotted-map-next#51): the bottom edge is up to
  // half a thousandth from where the last row's own `y` puts it.
  const ROUNDED = 0.0005;
  // Every cell of this region is land, so its outer dots are the outermost
  // dots a grid of its size can have.
  const SAHARA = { lat: { min: 20, max: 30 }, lng: { min: 0, max: 20 } };

  describe.each(['vertical', 'diagonal'] as const)('on the %s grid', (grid) => {
    it.each<[string, Settings]>([
      ['the world at height 60', { height: 60 }],
      ['France at height 30', { height: 30, countries: ['FRA'] }],
      ['a region that is all land', { height: 8, region: SAHARA }],
    ])('holds every dot of radius 0.5 of %s', (_name, settings) => {
      const map = new DottedMap({ ...settings, grid });
      const box = edges(map.getSVG({ radius: 0.5 }));
      const cut = map
        .getPoints()
        .filter(
          ({ x, y }) =>
            x - 0.5 < box.left - EPSILON ||
            x + 0.5 > box.right + EPSILON ||
            y - 0.5 < box.top - EPSILON ||
            y + 0.5 > box.bottom + ROUNDED,
        );
      expect(cut).toHaveLength(0);
    });

    // The second and third sizes are not a whole number of cells. The last two
    // are 3 diagonal rows, and one float above 9 of them (so 10 rows): sizes
    // where `height / ystep` rounds to the wrong side of a whole number.
    it.each<[string, Settings]>([
      ['height: 8', { height: 8 }],
      ['height: 7.5', { height: 7.5 }],
      ['width: 12.5', { width: 12.5 }],
      ['height: 3 rows', { height: (3 * Math.sqrt(3)) / 2 }],
      ['height: just over 9 rows', { height: 7.794228634059948 }],
    ])(
      'leaves half a unit around the outermost dot centres on every side, at %s',
      (_name, size) => {
        const map = new DottedMap({ ...size, region: SAHARA, grid });
        const box = edges(map.getSVG());
        const xs = map.getPoints().map(({ x }) => x);
        const ys = map.getPoints().map(({ y }) => y);
        expect(Math.min(...xs) - box.left).toBeCloseTo(0.5, 9);
        expect(box.right - Math.max(...xs)).toBeCloseTo(0.5, 9);
        expect(Math.min(...ys) - box.top).toBeCloseTo(0.5, 9);
        // Within `ROUNDED`: the one number of the viewBox that is rounded.
        expect(box.bottom - Math.max(...ys)).toBeCloseTo(0.5, 3);
      },
    );
  });
});

// The dots are most of the SVG, so each is written short
// (setkernel/dotted-map-next#51): the map's colour once, on a group, numbers
// with at most 3 decimals, and nothing between two elements.
describe.each([
  ['circle', circle],
  ['hexagon', hexagon],
] as const)('the short output of shape %s', (shape, draw) => {
  // The diagonal grid, where every `y` is a multiple of √3 / 2. One pin has
  // its own colour, the other only its own radius.
  const drawn = () => {
    const map = new DottedMap({
      height: 12,
      countries: ['ESP'],
      grid: 'diagonal',
    });
    map.addPin({ ...madrid, svgOptions: { color: '#d6ff79' } });
    map.addPin({ lat: 41.39, lng: 2.17, svgOptions: { radius: 0.4 } });
    const svg = map.getSVG({
      shape,
      color: '#423B38',
      backgroundColor: '#020300',
      radius: 0.22,
    });
    return { points: map.getPoints(), svg };
  };

  it('has one group, with the map colour, around every dot and every pin', () => {
    const { points, svg } = drawn();
    // Inside it, the group of the country and the group of the two pins
    // (setkernel/dotted-map-next#73).
    expect(svg.match(/<\/?g\b[^>]*>/g)).toEqual([
      '<g fill="#423B38">',
      '<g data-country="ESP">',
      '</g>',
      '<g data-pin="">',
      '</g>',
      '</g>',
    ]);
    const shapes = elements(svg);
    expect(svg).toContain(
      `<g fill="#423B38">${spanish(shapes.slice(0, -2))}${pinGroup(shapes.slice(-2))}</g></svg>`,
    );
    expect(elements(svg)).toHaveLength(points.length);
  });

  it('has a fill on the pin with its own colour, and on no dot and no other pin', () => {
    const { points, svg } = drawn();
    expect(points.filter((point) => point.svgOptions)).toHaveLength(2);
    const filled = elements(svg).filter((el) => el.includes('fill='));
    expect(filled).toHaveLength(1);
    expect(filled[0]).toMatch(/ fill="#d6ff79" data-index="0"\/>$/);
  });

  it('has no number with more than 3 decimals, where getPoints() keeps them all', () => {
    const { points, svg } = drawn();
    expect(points.some(({ y }) => /\.\d{4}/.test(String(y)))).toBe(true);
    expect(svg).not.toMatch(/\.\d{4}/);
    // Each number is the nearest thousandth of the point's. Only the two
    // pins have `svgOptions`; a pin with no radius of its own is drawn at
    // twice the map's (setkernel/dotted-map-next#82). The pins are drawn
    // after the dots (setkernel/dotted-map-next#73). Madrid, the pin with a
    // colour, was added first.
    const pins = points.filter((point) => point.svgOptions);
    expect(elements(svg)).toEqual(
      [...points.filter((point) => !point.svgOptions), ...pins].map(
        ({ x, y, svgOptions }) =>
          draw(
            x,
            y,
            svgOptions?.radius ?? (svgOptions ? 2 : 1) * 0.22,
            svgOptions?.color,
            svgOptions && (svgOptions.color ? 0 : 1),
          ),
      ),
    );
  });

  it('has no white space between two elements', () => {
    expect(drawn().svg).not.toMatch(/>\s|\s</);
  });
});
