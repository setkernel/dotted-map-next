// Records where dotted-map 3.1.0 puts a fixed set of cities in each of its ten
// projections, for test/projection.test.ts to hold ours to.
// Usage: node scripts/projection-fixtures.mjs
// Writes test/fixtures/dotted-map-3.1.0-projections.json (generated; re-run
// instead of editing). dotted-map is fetched from the npm registry into a
// temporary directory and removed after, so package.json and the lockfile
// never change. It takes proj4 as `^2.20.2`, so the file records the proj4
// that npm installed with it.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const VERSION = '3.1.0';
const OUT = fileURLToPath(
  new URL(
    `../test/fixtures/dotted-map-${VERSION}-projections.json`,
    import.meta.url,
  ),
);
const NAMES = [
  'mercator',
  'equirectangular',
  'robinson',
  'equalEarth',
  'mollweide',
  'miller',
  'sinusoidal',
  'orthographic',
  'gallPeters',
  'vanDerGrinten',
];
// Both libraries get the same settings: our default region and grid, then
// dotted-map's own defaults, then a centre away from 0, 0 (its `lat` moves
// only the orthographic globe). That centre puts the map's edge at -135°,
// far from every city: a cell past the edge has no `lat` and `lng` of its
// own, and there the two libraries give different ones (see the test).
const MAPS = [
  {
    height: 60,
    grid: 'diagonal',
    region: { lat: { min: -56, max: 71 }, lng: { min: -179, max: 179 } },
  },
  {
    height: 60,
    grid: 'vertical',
    region: { lat: { min: -56, max: 71 }, lng: { min: -168, max: 168 } },
  },
  {
    height: 60,
    grid: 'diagonal',
    region: { lat: { min: -56, max: 71 }, lng: { min: -179, max: 179 } },
    center: { lat: 40, lng: 45 },
  },
];
const CITIES = {
  'New York': { lat: 40.7128, lng: -74.006 },
  'São Paulo': { lat: -23.5505, lng: -46.6333 },
  London: { lat: 51.5072, lng: -0.1276 },
  Lagos: { lat: 6.5244, lng: 3.3792 },
  Nairobi: { lat: -1.2921, lng: 36.8219 },
  Moscow: { lat: 55.7558, lng: 37.6173 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Singapore: { lat: 1.3521, lng: 103.8198 },
  Tokyo: { lat: 35.6762, lng: 139.6503 },
  Sydney: { lat: -33.8688, lng: 151.2093 },
  Auckland: { lat: -36.8485, lng: 174.7633 },
  Honolulu: { lat: 21.3069, lng: -157.8583 },
  Anchorage: { lat: 61.2181, lng: -149.9003 },
  Reykjavík: { lat: 64.1466, lng: -21.9426 },
  'Cape Town': { lat: -33.9249, lng: 18.4241 },
  'Buenos Aires': { lat: -34.6037, lng: -58.3816 },
};

// npm: the one that started this script under `npm run`, else the npm that
// ships beside this Node, else npm from PATH.
const npmCli = [
  process.env.npm_execpath,
  join(
    dirname(process.execPath),
    '..',
    'lib',
    'node_modules',
    'npm',
    'bin',
    'npm-cli.js',
  ),
].find((path) => path?.endsWith('npm-cli.js') && existsSync(path));
const [cmd, ...args] = npmCli ? [process.execPath, npmCli] : ['npm'];

const work = mkdtempSync(join(tmpdir(), 'dotted-world-map-projections-'));
try {
  writeFileSync(join(work, 'package.json'), '{ "private": true }\n');
  execFileSync(
    cmd,
    [
      ...args,
      'install',
      `dotted-map@${VERSION}`,
      '--prefix',
      work,
      '--no-save',
      '--no-package-lock',
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
      '--omit=dev',
      '--loglevel=error',
    ],
    { stdio: ['ignore', 'ignore', 'inherit'], timeout: 180_000 },
  );
  const modules = join(work, 'node_modules');
  const version = (name) =>
    JSON.parse(readFileSync(join(modules, name, 'package.json'), 'utf8'))
      .version;
  if (version('dotted-map') !== VERSION) {
    throw new Error(`npm installed dotted-map ${version('dotted-map')}`);
  }
  const { default: DottedMap } = await import(
    pathToFileURL(join(modules, 'dotted-map', 'dist', 'index.mjs')).href
  );

  const maps = MAPS.flatMap(({ center, ...settings }) =>
    NAMES.map((name) => {
      const projection = center ? { name, center } : { name };
      const map = new DottedMap({ ...settings, projection });
      // A dot's cell, its column and row: on the diagonal grid, every other
      // row is half a column further right.
      const cell = ({ x, y }) =>
        `${Math.floor(x)};${Math.round(y / map.ystep)}`;
      const dots = new Set(map.getPoints().map(cell));
      const cities = Object.fromEntries(
        Object.entries(CITIES).map(([city, place]) => {
          const pin = map.getPin(place);
          return [
            city,
            pin
              ? {
                  x: pin.x,
                  y: pin.y,
                  lat: pin.lat,
                  lng: pin.lng,
                  dot: dots.has(cell(pin)),
                }
              : null,
          ];
        }),
      );
      return {
        settings: { ...settings, projection },
        width: map.image.width,
        dots: dots.size,
        cities,
      };
    }),
  );
  writeFileSync(
    OUT,
    `${JSON.stringify(
      {
        generator: 'scripts/projection-fixtures.mjs',
        'dotted-map': VERSION,
        proj4: version('proj4'),
        cities: CITIES,
        maps,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Wrote ${OUT}: ${maps.length} maps`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
