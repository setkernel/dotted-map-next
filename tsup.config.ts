import { defineConfig } from 'tsup';

// Output goes to the package root, so `main` and the release workflow's paths
// keep working: index.js and without-countries.js (CommonJS) keep their 1.x
// names, and index.mjs and without-countries.mjs are the ES modules beside them.
// Never enable `clean` here: with outDir '.', it would wipe the repository.
// `tsup --watch` does not work here either: tsup ignores changes inside outDir,
// which is every file, so `npm run dev` reruns tsup from Node's watch mode.
// `dts` stays off: index.d.ts and without-countries.d.ts are hand-written, and
// tsup would overwrite them.
export default defineConfig({
  entry: {
    index: 'src/with-countries.js',
    'without-countries': 'src/without-countries.js',
  },
  outDir: '.',
  format: ['esm', 'cjs'],
  target: 'es2020',
  platform: 'neutral',
  splitting: false,
  dts: false,
  minify: true,
  clean: false,
  external: ['proj4', '@turf/boolean-point-in-polygon'],
  loader: { '.json': 'json' },
});
