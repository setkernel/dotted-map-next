// Renders the README and site gallery and the social preview with the built
// package, at its 2.0 defaults.
// Usage: npm run build && node scripts/render-gallery.mjs
// Output: images/*.svg (generated; change this script, then re-run it).
// `.gitignore` ignores *.svg, so add new files with `git add -f`.
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import pkg from '@setkernel/dotted-map-next';

const DottedMap = pkg.DottedMap ?? pkg.default ?? pkg;
const OUT = new URL('../images/', import.meta.url);
const MAX_BYTES = 250_000;

// The page colours of docs/design/options-2.0.md. The light map has no
// background, so it sits on any light page.
const THEMES = {
  light: { color: '#1f2328', accent: '#0969da' },
  dark: { color: '#e6edf3', accent: '#4493f8', backgroundColor: '#0d1117' },
};
const SHAPES = ['circle', 'hexagon'];
const HEIGHT = 60;

// Bounds in degrees, inside the Mercator range the library accepts.
const CONTINENTS = {
  africa: { lat: { min: -36, max: 38 }, lng: { min: -19, max: 53 } },
  asia: { lat: { min: -11, max: 71 }, lng: { min: 25, max: 179 } },
  europe: { lat: { min: 34, max: 71 }, lng: { min: -25, max: 45 } },
  'north-america': { lat: { min: 7, max: 71 }, lng: { min: -168, max: -52 } },
  'south-america': { lat: { min: -56, max: 13 }, lng: { min: -82, max: -34 } },
  oceania: { lat: { min: -48, max: 0 }, lng: { min: 110, max: 179 } },
};
const COUNTRIES = ['USA', 'BRA', 'FRA', 'IND', 'JPN', 'AUS'];
const PINS = [
  { lat: 40.73061, lng: -73.935242 }, // New York
  { lat: 48.8534, lng: 2.3488 }, // Paris
  { lat: 35.6762, lng: 139.6503 }, // Tokyo
];

const written = [];
function write(name, text) {
  writeFileSync(new URL(name, OUT), text);
  written.push([name, Buffer.byteLength(text)]);
}

// One map, written once per theme as `${name}-${shape}-${theme}.svg`, at
// height 60. A hexagon is about twice the bytes of a circle, so a large
// hexagon map is drawn one step lower at a time until it fits MAX_BYTES.
function gallery(name, mapOptions, shape, { pins = [], highlight } = {}) {
  for (let height = HEIGHT; height > 0; height -= 1) {
    const files = Object.entries(THEMES).map(([theme, theming]) => {
      const { accent, ...colours } = theming;
      const map = new DottedMap({ ...mapOptions, height });
      for (const pin of pins) map.addPin(pin);
      const countryColors = highlight
        ? Object.fromEntries(highlight.map((code) => [code, accent]))
        : undefined;
      const svg = map.getSVG({ shape, ...colours, countryColors });
      return [`${name}-${shape}-${theme}.svg`, svg + '\n'];
    });
    if (files.every(([, svg]) => Buffer.byteLength(svg) <= MAX_BYTES)) {
      if (height < HEIGHT) console.log(`${name}-${shape}: height ${height}`);
      for (const file of files) write(...file);
      return;
    }
  }
}

for (const shape of SHAPES) gallery('world', {}, shape);
gallery('world-pins', {}, 'circle', { pins: PINS });
gallery('world-highlight', {}, 'circle', { highlight: COUNTRIES });
for (const [name, region] of Object.entries(CONTINENTS)) {
  for (const shape of SHAPES) gallery(name, { region }, shape);
}
for (const code of COUNTRIES) {
  for (const shape of SHAPES) {
    gallery(code.toLowerCase(), { countries: [code] }, shape);
  }
}

// Social preview, 1280 × 640. Sites crop the edges, so the text stays inside
// the middle 1000 × 500 (x 140 to 1140, y 70 to 570). The text is Inter
// SemiBold: a browser uses the site's woff2, embedded here; a rasteriser run
// with FONTCONFIG_FILE="$PWD/scripts/fonts/fonts.conf" (an absolute path)
// finds only the TTF beside that file.
const NAME = '@setkernel/dotted-map-next';
const TAGLINE = 'Dotted world map as SVG';
const woff2 = readFileSync(
  new URL('../site/fonts/inter-latin-600-normal.woff2', import.meta.url),
).toString('base64');
const world = new DottedMap({ height: HEIGHT }).getSVG({
  color: THEMES.dark.color,
});
const [, , boxW, boxH] = world.match(/viewBox="([^"]+)"/)[1].split(' ');
const mapW = 760;
const mapH = Math.round((mapW * boxH) / boxW);
const mapX = (1280 - mapW) / 2;
const placed = world.replace(
  '<svg ',
  `<svg x="${mapX}" y="80" width="${mapW}" height="${mapH}" `,
);
const text = (y, size, value) =>
  `<text x="640" y="${y}" font-size="${size}">${value}</text>`;
write(
  'social-preview.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640" role="img" aria-label="${NAME}: ${TAGLINE}">
<style>@font-face{font-family:Inter;font-style:normal;font-weight:600;src:url(data:font/woff2;base64,${woff2}) format("woff2")}</style>
<rect width="1280" height="640" fill="${THEMES.dark.backgroundColor}"/>
${placed}
<g fill="${THEMES.dark.color}" font-family="Inter, sans-serif" font-weight="600" text-anchor="middle">
${text(515, 52, NAME)}
${text(560, 30, TAGLINE)}
</g>
</svg>
`,
);

for (const [name, bytes] of written) {
  const over = bytes > MAX_BYTES ? `, over the ${MAX_BYTES} limit` : '';
  console.log(`${name}: ${bytes} bytes${over}`);
  if (over) process.exitCode = 1;
}
