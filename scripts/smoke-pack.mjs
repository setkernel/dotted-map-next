// Packs the library, installs the tarball in a temporary project and checks
// that `import` and `require` work for both entry points, and that the
// published types resolve for ESM and CJS consumers. Any failure exits non-zero.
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

const dir = mkdtempSync(join(tmpdir(), 'dotted-map-next-smoke-'));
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
    `import DottedMap, { getMapJSON } from '@setkernel/dotted-map-next';
import DottedMapWithoutCountries from '@setkernel/dotted-map-next/without-countries';
const map = new DottedMap({ height: 10 });
const svg = map.getSVG({ shape: 'hexagon' });
const light = new DottedMapWithoutCountries({ map: JSON.parse(getMapJSON({ height: 10 })) });
if (!svg.startsWith('<svg') || light.getSVG({ shape: 'hexagon' }) !== svg) throw new Error('ESM output mismatch');
console.log('ESM ok:', typeof DottedMap, typeof getMapJSON, typeof DottedMapWithoutCountries, map.getPoints().length, 'points');
`,
  );
  writeFileSync(
    join(dir, 'cjs.cjs'),
    `const DottedMap = require('@setkernel/dotted-map-next').default;
const { getMapJSON } = require('@setkernel/dotted-map-next');
const DottedMapWithoutCountries = require('@setkernel/dotted-map-next/without-countries').default;
const map = new DottedMap({ height: 10 });
const svg = map.getSVG({ shape: 'hexagon' });
const light = new DottedMapWithoutCountries({ map: JSON.parse(getMapJSON({ height: 10 })) });
if (!svg.startsWith('<svg') || light.getSVG({ shape: 'hexagon' }) !== svg) throw new Error('CJS output mismatch');
console.log('CJS ok:', typeof DottedMap, typeof getMapJSON, typeof DottedMapWithoutCountries, map.getPoints().length, 'points');
`,
  );
  run([process.execPath, 'esm.mjs'], dir);
  run([process.execPath, 'cjs.cjs'], dir);

  // Types: compile an ESM and a CJS consumer with the repository's tsc.
  const types = `import DottedMap, { getMapJSON, type DottedMapLib } from '@setkernel/dotted-map-next';
import DottedMapWithoutCountries, { type DottedMapWithoutCountriesLib } from '@setkernel/dotted-map-next/without-countries';
const map: DottedMap = new DottedMap({ height: 10, grid: 'diagonal' });
const point: DottedMapLib.Point | undefined = map.addPin({ lat: 0, lng: 0 });
const data: DottedMapWithoutCountriesLib.Map = JSON.parse(getMapJSON({ height: 10 }));
const svg: string = new DottedMapWithoutCountries({ map: data }).getSVG({ shape: 'circle' });
export { point, svg };
`;
  writeFileSync(join(dir, 'types-esm.mts'), types);
  writeFileSync(join(dir, 'types-cjs.cts'), types);
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  run(
    [
      process.execPath,
      tsc,
      '--noEmit',
      '--strict',
      '--module',
      'nodenext',
      '--moduleResolution',
      'nodenext',
      'types-esm.mts',
      'types-cjs.cts',
    ],
    dir,
  );
  console.log('types ok: nodenext ESM and CJS consumers compile');
} catch (error) {
  // A failed child's stdout was captured, not shown: tsc reports there.
  if (error.stdout) console.error(error.stdout);
  console.error(`smoke failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
