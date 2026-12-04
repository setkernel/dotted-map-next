// Renders the candidate 2.0 defaults that docs/design/options-2.0.md compares.
// Usage: npm run build && node scripts/render-candidates.mjs
// Output: docs/design/renders/*.svg (generated; re-run instead of editing).
// Each sheet shows its candidates on a light and a dark page. Every cell is
// drawn here from the library's grid: a "1.x" cell as 1.1.2 drew it, which the
// library no longer does, and the others as the candidate they show. The pins
// sheets compare the looks of a pin that was added with no svgOptions.
import { mkdirSync, writeFileSync } from 'node:fs';
import pkg from '@setkernel/dotted-map-next';

const DottedMap = pkg.default ?? pkg;
const OUT = new URL('../docs/design/renders/', import.meta.url);
const PAGES = [
  { background: '#ffffff', color: '#1f2328' },
  { background: '#0d1117', color: '#e6edf3' },
];
const MARGIN = 3;
const SQRT3 = Math.sqrt(3);

// Radius is in grid units for every shape: 0.5 touches the neighbouring dot.
// 1.x: the vertical grid and radius 0.5, in the unit 1.x gave each shape.
const LEGACY = { id: '1.x', grid: 'vertical', radius: 0.5 };
const candidate = (grid, radius) => ({ id: `${grid}-${radius}`, grid, radius });
const WINNER = candidate('diagonal', 0.3);
// Default pins: map.addPin({ lat, lng }) with no svgOptions, on the winning
// dots. A candidate may use the page's colour and nothing else. `pin` is the
// pin's radius, `ring` the line width of a hollow pin, `dots` the opacity of
// the map's dots, and `gap` leaves out the six dots around the pin.
const PIN_SITES = [
  { lat: 40.73061, lng: -73.935242 }, // New York: on a coast
  { lat: 48.8534, lng: 2.3488 }, // Paris: inland
  { lat: 21.3069, lng: -157.8583 }, // Honolulu: at sea, beside a lone dot
];
const PIN_CANDIDATES = [
  { ...WINNER, id: 'same', pin: WINNER.radius },
  { ...WINNER, id: 'radius-0.6', pin: 0.6 },
  { ...WINNER, id: 'radius-0.75', pin: 0.75 },
  { ...WINNER, id: 'ring', pin: 0.7, ring: 0.2 },
  { ...WINNER, id: 'dim', pin: 0.6, dots: 0.4 },
  { ...WINNER, id: 'gap', pin: 0.6, gap: true },
];
const WORLD = { height: 40 };
const COUNTRY = { height: 40, countries: ['FRA'] };
const SHEETS = [
  [
    'world-circle',
    'circle',
    WORLD,
    [LEGACY, candidate('vertical', 0.3), WINNER],
  ],
  [
    'country-circle',
    'circle',
    COUNTRY,
    [LEGACY, candidate('diagonal', 0.35), WINNER, candidate('diagonal', 0.25)],
  ],
  ['world-hexagon', 'hexagon', WORLD, [WINNER]],
  [
    'country-hexagon',
    'hexagon',
    COUNTRY,
    [LEGACY, candidate('diagonal', 0.5), candidate('diagonal', 0.38), WINNER],
  ],
  // The zero-config call, new DottedMap({ height: 60 }).getSVG(): 1.x, then 2.0.
  ['zero-config-before', 'circle', { height: 60 }, [LEGACY]],
  ['zero-config-after', 'circle', { height: 60 }, [WINNER]],
  ['pins-circle', 'circle', { height: 60 }, PIN_CANDIDATES],
  ['pins-hexagon', 'hexagon', { height: 60 }, PIN_CANDIDATES],
];

const num = (value) =>
  String(Number(value.toFixed(2))).replace(/^(-?)0\./, '$1.');

const DOT = {
  circle: (x, y, r) => `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}"/>`,
  // Pointy-top hexagon whose flat sides are `r` from the centre.
  hexagon: (x, y, r) => {
    const k = r / SQRT3;
    const side = `v${num(2 * k)}`;
    return `<path d="M${num(x)} ${num(y - 2 * k)}l${num(r)} ${num(k)}${side}l${num(-r)} ${num(k)}l${num(-r)} ${num(-k)}v${num(-2 * k)}z"/>`;
  },
};

// One candidate as { box, svg, dots }: its viewBox, its complete markup and,
// when it is drawn here, the markup of its dots alone.
function draw(
  { id, grid, radius, pin, ring, dots: opacity, gap },
  shape,
  mapOptions,
) {
  const map = new DottedMap({ ...mapOptions, grid });
  const { width, height } = map.image;
  if (id === LEGACY.id) {
    // As 1.1.2 drew it. A hexagon's corners are 2 × radius from its centre,
    // so its flat sides are √3 × radius away. It gave every dot
    // fill="current", which is not a colour, so the dots are black on every
    // page. The viewBox starts at the centre of the first dot and cuts the
    // dots on the edges.
    const size = shape === 'hexagon' ? radius * SQRT3 : radius;
    const dots = map.getPoints().map(({ x, y }) => DOT[shape](x, y, size));
    const box = [0, 0, width, height];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" fill="#000">${dots.join('')}</svg>`;
    return { box, svg };
  }
  // The box holds every grid dot whole: half a unit around the outer centres.
  const diagonal = grid === 'diagonal';
  const ystep = diagonal ? SQRT3 / 2 : 1;
  const lastRow = (Math.ceil(height / ystep) - 1) * ystep;
  const box = [-0.5, -0.5, width + (diagonal ? 0.5 : 0), lastRow + 1];
  // getPin() and not addPin(): addPin() writes into the grid that the library
  // caches, so the pins would show up in every later map of the same size.
  const pins = pin ? PIN_SITES.map((site) => map.getPin(site)) : [];
  // A pin takes the place of the dot under it; `gap` also takes that dot's
  // neighbours, which are one unit away.
  const reach = gap ? 1.1 : 0.1;
  const dots = map
    .getPoints()
    .filter((a) => !pins.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < reach))
    .map(({ x, y }) => DOT[shape](x, y, radius))
    .join('');
  const dotGroup = opacity ? `<g opacity="${num(opacity)}">${dots}</g>` : dots;
  // A hollow pin is a line of width `ring` whose outer edge is at `pin`.
  const line = ring
    ? ` fill="none" stroke="currentColor" stroke-width="${num(ring)}"`
    : '';
  const marks = pins.map(({ x, y }) => DOT[shape](x, y, pin - (ring ?? 0) / 2));
  const pinGroup = pin ? `<g data-pin=""${line}>${marks.join('')}</g>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(num).join(' ')}" fill="currentColor">${dotGroup}${pinGroup}</svg>`;
  return { box, svg, dots };
}

// A sheet: one cell per candidate and page. Wide maps stack their candidates
// in rows (pages left to right); other maps put them in columns.
function sheet(name, shape, mapOptions, candidates) {
  const drawn = candidates.map((item) => draw(item, shape, mapOptions));
  const cellW = Math.max(...drawn.map(({ box }) => box[2])) + 2 * MARGIN;
  const cellH = Math.max(...drawn.map(({ box }) => box[3])) + 2 * MARGIN;
  const inRows = cellW > 1.5 * cellH;
  // Sized in the symbol's own units: a bare nested <svg> is sized differently
  // by different renderers.
  // Candidates with the same dots draw them once, so the sheet stays small.
  const all = drawn.map(({ dots }) => dots);
  const shared = [
    ...new Set(all.filter((dots, i) => dots && all.indexOf(dots) < i)),
  ];
  const symbols = drawn.map(({ box: [, , w, h], svg }, i) => {
    const size = `width="${num(w)}" height="${num(h)}"`;
    const sized = shared.reduce(
      (text, dots, k) => text.replace(dots, `<use href="#d${k}"/>`),
      svg.replace('<svg ', `<svg ${size} `),
    );
    return `<symbol id="c${i}" viewBox="0 0 ${num(w)} ${num(h)}">${sized}</symbol>`;
  });
  const cells = drawn.flatMap((_, i) =>
    PAGES.map(({ background, color }, j) => {
      const [x, y] = (inRows ? [j, i] : [i, j]).map((n, axis) =>
        num(n * (axis ? cellH : cellW)),
      );
      return `<svg x="${x}" y="${y}" width="${num(cellW)}" height="${num(cellH)}" color="${color}"><rect width="100%" height="100%" fill="${background}"/><use href="#c${i}" x="${MARGIN}" y="${MARGIN}" width="${num(cellW - 2 * MARGIN)}" height="${num(cellH - 2 * MARGIN)}"/></svg>`;
    }),
  );
  const [columns, rows] = inRows ? [2, drawn.length] : [drawn.length, 2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(columns * cellW)} ${num(rows * cellH)}">
<defs>
${shared.map((dots, k) => `<g id="d${k}">${dots}</g>\n`).join('')}${symbols.join('\n')}
</defs>
${cells.join('\n')}
</svg>
`;
  writeFileSync(new URL(`${name}.svg`, OUT), svg);
  drawn.forEach(({ svg: single }, i) =>
    console.log(`${name} ${candidates[i].id}: ${single.length} bytes alone`),
  );
}

mkdirSync(OUT, { recursive: true });
for (const [name, shape, mapOptions, candidates] of SHEETS) {
  sheet(name, shape, mapOptions, candidates);
}
