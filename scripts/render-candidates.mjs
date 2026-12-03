// Renders the candidate 2.0 defaults that docs/design/options-2.0.md compares.
// Usage: npm run build && node scripts/render-candidates.mjs
// Output: docs/design/renders/*.svg (generated; re-run instead of editing).
// Each sheet shows its candidates on a light and a dark page. "today" cells
// hold the library's real getSVG() output; the other cells are drawn here from
// the library's grid, because 1.x cannot express them yet.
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
const TODAY = { id: 'today', grid: 'vertical' };
const candidate = (grid, radius) => ({ id: `${grid}-${radius}`, grid, radius });
const WINNER = candidate('diagonal', 0.3);
const WORLD = { height: 40 };
const COUNTRY = { height: 40, countries: ['FRA'] };
const SHEETS = [
  [
    'world-circle',
    'circle',
    WORLD,
    [TODAY, candidate('vertical', 0.3), WINNER],
  ],
  [
    'country-circle',
    'circle',
    COUNTRY,
    [TODAY, candidate('diagonal', 0.35), WINNER, candidate('diagonal', 0.25)],
  ],
  ['world-hexagon', 'hexagon', WORLD, [WINNER]],
  [
    'country-hexagon',
    'hexagon',
    COUNTRY,
    [TODAY, candidate('diagonal', 0.5), candidate('diagonal', 0.38), WINNER],
  ],
  // The zero-config call, new DottedMap({ height: 60 }).getSVG(): 1.x, then 2.0.
  ['zero-config-before', 'circle', { height: 60 }, [TODAY]],
  ['zero-config-after', 'circle', { height: 60 }, [WINNER]],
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

// One candidate as { box, svg }: its viewBox and its complete markup.
function draw({ id, grid, radius }, shape, mapOptions) {
  const map = new DottedMap({ ...mapOptions, grid });
  const { width, height } = map.image;
  if (id === 'today') {
    // getSVG() with no argument throws in 1.x, so pass only `shape`. For the
    // circle cells that equals getSVG({}), since 'circle' is the 1.x default.
    return { box: [0, 0, width, height], svg: map.getSVG({ shape }) };
  }
  // The box holds every grid dot whole: half a unit around the outer centres.
  const diagonal = grid === 'diagonal';
  const ystep = diagonal ? SQRT3 / 2 : 1;
  const lastRow = (Math.ceil(height / ystep) - 1) * ystep;
  const box = [-0.5, -0.5, width + (diagonal ? 0.5 : 0), lastRow + 1];
  const dots = map
    .getPoints()
    .map(({ x, y }) => DOT[shape](x, y, radius))
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(num).join(' ')}" fill="currentColor">${dots}</svg>`;
  return { box, svg };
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
  const symbols = drawn.map(({ box: [, , w, h], svg }, i) => {
    const size = `width="${num(w)}" height="${num(h)}"`;
    const sized = svg.replace('<svg ', `<svg ${size} `);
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
${symbols.join('\n')}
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
