import { defineConfig } from 'tsup';

// Output goes to the package root, so `main` and the release workflow's paths
// keep working: index.js and without-countries.js (CommonJS) keep their 1.x
// names, and index.mjs and without-countries.mjs are the ES modules beside them.
// Never enable `clean` here: with outDir '.', it would wipe the repository.
// `tsup --watch` does not work here either: tsup ignores changes inside outDir,
// which is every file, so `npm run dev` reruns tsup from Node's watch mode.
// `dts` writes the types beside each output: .d.ts for CommonJS, .d.mts for ESM.
// tsup 8.5.1 sets `baseUrl` for that build, which TypeScript 6.0 rejects as
// deprecated unless `ignoreDeprecations` is set; it applies to that build only.
export default defineConfig({
  entry: {
    index: 'src/with-countries.ts',
    'without-countries': 'src/without-countries.ts',
  },
  outDir: '.',
  format: ['esm', 'cjs'],
  target: 'es2020',
  platform: 'neutral',
  splitting: false,
  dts: { compilerOptions: { ignoreDeprecations: '6.0' } },
  minify: true,
  clean: false,
  external: ['proj4', '@turf/boolean-point-in-polygon'],
  loader: { '.json': 'json' },
});
