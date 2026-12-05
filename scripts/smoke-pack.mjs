// Packs the library, installs the tarball in a temporary project and checks
// that `import` and `require` work for every entry point, that the two
// DottedMap entries give the class by name and by default, that the two
// svg-dotted-map entries give `createMap`, that the `interactive` entry gives
// its function, and that the published types resolve for ESM, CJS and bundler
// consumers. Any failure exits non-zero.
// Usage: npm run smoke (builds, then packs)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// Under `npm run`, use the npm that started this script; else npm from PATH.
const npmCli = process.env.npm_execpath ?? '';
const npm = npmCli.endsWith('npm-cli.js')
  ? [process.execPath, npmCli]
  : ['npm'];
// Returns the child's stdout; its stderr goes straight to the terminal.
const exec = ([cmd, ...args], cwd) => {
  console.log(`$ ${[cmd, ...args].join(' ')}`);
  return execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
};
const run = (command, cwd) => {
  const out = exec(command, cwd).trim();
  if (out) console.log(out);
};

const dir = mkdtempSync(join(tmpdir(), 'dotted-world-map-smoke-'));
try {
  run([...npm, 'run', 'build', '--silent'], root);
  const packed = JSON.parse(
    exec(
      [...npm, 'pack', '--json', '--ignore-scripts', '--pack-destination', dir],
      root,
    ),
  )[0];
  console.log(`packed ${packed.filename} (${packed.files.length} files)`);
  for (const { path } of packed.files) console.log(`  ${path}`);

  writeFileSync(join(dir, 'package.json'), '{ "private": true }\n');
  run(
    [...npm, 'install', '--no-audit', '--no-fund', join(dir, packed.filename)],
    dir,
  );

  writeFileSync(
    join(dir, 'esm.mjs'),
    `import DottedMap, { DottedMap as Named, getMapJSON } from 'dotted-world-map';
import DottedMapWithoutCountries, { DottedMap as NamedWithoutCountries } from 'dotted-world-map/without-countries';
const map = new DottedMap({ height: 10 });
const svg = map.getSVG({ shape: 'hexagon' });
const light = new DottedMapWithoutCountries({ map: JSON.parse(getMapJSON({ height: 10 })) });
if (!svg.startsWith('<svg') || light.getSVG({ shape: 'hexagon' }) !== svg) throw new Error('ESM output mismatch');
if (Named !== DottedMap || NamedWithoutCountries !== DottedMapWithoutCountries) throw new Error('ESM: a named DottedMap is not the default export');
if (!(map instanceof Named) || !(light instanceof NamedWithoutCountries)) throw new Error('ESM: a map is not an instance of its class');
const { default: interactive, interactive: namedInteractive } = await import('dotted-world-map/interactive');
if (typeof interactive !== 'function' || namedInteractive !== interactive) throw new Error('ESM: the interactive entry has no function');
console.log('ESM ok:', typeof DottedMap, typeof getMapJSON, typeof DottedMapWithoutCountries, map.getPoints().length, 'points');
const { createMap } = await import('dotted-world-map/svg-dotted-map');
const { createMap: createMapWithCountries } = await import('dotted-world-map/svg-dotted-map/countries');
const created = createMap({ width: 150, height: 75 });
const france = createMapWithCountries({ width: 100, height: 60, countries: ['FRA'] });
if (!created.points.length || !france.points.length || created.addMarkers([{ lat: 0, lng: 0, size: 2 }])[0].size !== 2) throw new Error('ESM: createMap output mismatch');
console.log('ESM svg-dotted-map ok:', created.points.length, 'points,', france.points.length, 'in France');
`,
  );
  writeFileSync(
    join(dir, 'cjs.cjs'),
    `const { DottedMap, getMapJSON } = require('dotted-world-map');
const { DottedMap: DottedMapWithoutCountries } = require('dotted-world-map/without-countries');
const map = new DottedMap({ height: 10 });
const svg = map.getSVG({ shape: 'hexagon' });
const light = new DottedMapWithoutCountries({ map: JSON.parse(getMapJSON({ height: 10 })) });
if (!svg.startsWith('<svg') || light.getSVG({ shape: 'hexagon' }) !== svg) throw new Error('CJS output mismatch');
if (require('dotted-world-map').default !== DottedMap || require('dotted-world-map/without-countries').default !== DottedMapWithoutCountries) throw new Error('CJS: a named DottedMap is not the default export');
if (!(map instanceof DottedMap) || !(light instanceof DottedMapWithoutCountries)) throw new Error('CJS: a map is not an instance of its class');
const interactive = require('dotted-world-map/interactive');
if (typeof interactive.interactive !== 'function' || interactive.default !== interactive.interactive) throw new Error('CJS: the interactive entry has no function');
console.log('CJS ok:', typeof DottedMap, typeof getMapJSON, typeof DottedMapWithoutCountries, map.getPoints().length, 'points');
const { createMap } = require('dotted-world-map/svg-dotted-map');
const { createMap: createMapWithCountries } = require('dotted-world-map/svg-dotted-map/countries');
const created = createMap({ width: 150, height: 75 });
const france = createMapWithCountries({ width: 100, height: 60, countries: ['FRA'] });
if (!created.points.length || !france.points.length || created.addMarkers([{ lat: 0, lng: 0, size: 2 }])[0].size !== 2) throw new Error('CJS: createMap output mismatch');
console.log('CJS svg-dotted-map ok:', created.points.length, 'points,', france.points.length, 'in France');
`,
  );
  run([process.execPath, 'esm.mjs'], dir);
  run([process.execPath, 'cjs.cjs'], dir);

  // Types: compile an ESM, a CJS and a bundler consumer with the repository's
  // tsc. Each has the class by default and by name, `getMapJSON` and the named
  // types, and a map whose type argument is the type of its pins' data.
  const types = `import DottedMap, { DottedMap as Named, getMapJSON, type DottedMapLib } from 'dotted-world-map';
import type { Pin, Point, Region, SvgSettings } from 'dotted-world-map';
import DottedMapWithoutCountries, { type DottedMapWithoutCountriesLib } from 'dotted-world-map/without-countries';
import { interactive, type MapTarget } from 'dotted-world-map/interactive';
import { createMap, type CreateMapOptions, type Point as MapPoint } from 'dotted-world-map/svg-dotted-map';
import { createMap as createMapWithCountries } from 'dotted-world-map/svg-dotted-map/countries';
const map: DottedMap = new DottedMap({ height: 10, grid: 'diagonal' });
const point: DottedMapLib.Point | undefined = map.addPin({ lat: 0, lng: 0 });
const data: DottedMapWithoutCountriesLib.Map = JSON.parse(getMapJSON({ height: 10 }));
const settings: SvgSettings = { shape: 'circle' };
const svg: string = new DottedMapWithoutCountries({ map: data }).getSVG(settings);
const region: Region = { lat: { min: 36, max: 60 }, lng: { min: -10, max: 20 } };
const paris: Pin<{ name: string }> = { lat: 48.8566, lng: 2.3522, data: { name: 'Paris' }, label: 'Paris' };
const offices: DottedMap<{ name: string }> = new Named<{ name: string }>({ height: 10, region });
const office: Point<{ name: string }> | undefined = offices.addPin(paris);
const name: string | undefined = office?.data?.name;
// @ts-expect-error -- a misspelt field of the map's data must not compile
offices.addPin({ lat: 0, lng: 0, data: { nmae: 'x' } });
declare const root: Element;
const detach: () => void = interactive<{ name: string }>(root, {
  pins: [{ name: 'Paris' }],
  onClick: (target: MapTarget<{ name: string }>) => {
    if (target.type === 'pin') console.log(target.index, target.data?.name);
  },
});
const options: CreateMapOptions = { width: 150, height: 75, mapSamples: 5000 };
const dots: MapPoint[] = createMap(options).points;
const label: string = createMapWithCountries({ ...options, countries: ['FRA'] }).addMarkers([{ lat: 48.86, lng: 2.35, label: 'Paris' }])[0].label;
export { detach, dots, label, name, point, svg };
`;
  writeFileSync(join(dir, 'types-esm.mts'), types);
  writeFileSync(join(dir, 'types-cjs.cts'), types);
  writeFileSync(join(dir, 'types-bundler.ts'), types);
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const compile = (resolution, module, ...files) =>
    run(
      [
        process.execPath,
        tsc,
        '--noEmit',
        '--strict',
        '--module',
        module,
        '--moduleResolution',
        resolution,
        ...files,
      ],
      dir,
    );
  compile('nodenext', 'nodenext', 'types-esm.mts', 'types-cjs.cts');
  compile('bundler', 'esnext', 'types-bundler.ts');
  console.log(
    'types ok: nodenext ESM and CJS consumers and a bundler consumer compile',
  );
} catch (error) {
  // A failed child's stdout was captured, not shown: tsc reports there.
  if (error.stdout) console.error(error.stdout);
  console.error(`smoke failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
