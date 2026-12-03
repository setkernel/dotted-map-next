import { defineConfig } from 'vitest/config';

// Coverage instrumentation slows the grid computation several times over, so
// timing assertions run only without it (see test/legacy.test.ts), and the
// first uncached grid (seconds under coverage) gets a longer timeout.
const coverage = process.argv.some((arg) => arg.startsWith('--coverage'));

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    env: coverage ? { DOTTED_MAP_COVERAGE: '1' } : {},
    testTimeout: coverage ? 30_000 : 5_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
      // The measured level, rounded down to the nearest 5%.
      thresholds: { statements: 95, branches: 95, functions: 95, lines: 95 },
    },
  },
});
