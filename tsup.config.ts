import { defineConfig } from 'tsup';
import compactCountries from './src/countries';
import compactLand from './src/land';

// Output goes to the package root, so `main` and the release workflow's paths
// keep working: index.js and without-countries.js (CommonJS) keep their 1.x
// names, and index.mjs and without-countries.mjs are the ES modules beside them.
// Never enable `clean` here: with outDir '.', it would wipe the repository.
// `tsup --watch` does not work here either: tsup ignores changes inside outDir,
// which is every file, so `npm run dev` reruns tsup from Node's watch mode.
// `dts` writes the types beside each output: .d.ts for CommonJS, .d.mts for ESM.
// tsup 8.5.1 sets `baseUrl` for that build, which TypeScript 6.0 rejects as
// deprecated unless `ignoreDeprecations` is set; it applies to that build only.
// src/countries.ts encodes the GeoJSON when it is imported: the import above
// did that. The plugin puts the encoded value in the module's place, so the
// bundle holds the compact outlines and neither the GeoJSON nor the encoder.
// src/land.ts, the land mask of the svg-dotted-map entry, is put in place the
// same way.
export default defineConfig({
  entry: {
    index: 'src/with-countries.ts',
    'without-countries': 'src/without-countries.ts',
    interactive: 'src/interactive.ts',
    'svg-dotted-map': 'src/svg-dotted-map.ts',
    'svg-dotted-map-countries': 'src/svg-dotted-map-countries.ts',
  },
  outDir: '.',
  format: ['esm', 'cjs'],
  target: 'es2020',
  platform: 'neutral',
  splitting: false,
  dts: { compilerOptions: { ignoreDeprecations: '6.0' } },
  minify: true,
  clean: false,
  external: ['@turf/boolean-point-in-polygon'],
  esbuildPlugins: [
    {
      name: 'compact-countries',
      setup(build) {
        build.onLoad({ filter: /[\\/]src[\\/]countries\.ts$/ }, () => ({
          contents: `export default ${JSON.stringify(compactCountries)}`,
        }));
        build.onLoad({ filter: /[\\/]src[\\/]land\.ts$/ }, () => ({
          contents: `export default ${JSON.stringify(compactLand)}`,
        }));
      },
    },
  ],
});
