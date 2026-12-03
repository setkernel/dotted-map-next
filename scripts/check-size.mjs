// Fails when a built bundle's gzipped size grows by more than maxGrowth over
// its baseline in size-baseline.json. The build already minifies.
// Usage: npm run build && npm run size
import { appendFileSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const { maxGrowth, files } = JSON.parse(
  readFileSync(new URL('size-baseline.json', root), 'utf8'),
);

let failed = false;
const rows = Object.entries(files).map(([file, baseline]) => {
  const source = readFileSync(new URL(file, root));
  const gzip = gzipSync(source).length;
  const limit = Math.floor(baseline * (1 + maxGrowth));
  const change = (((gzip - baseline) / baseline) * 100).toFixed(1);
  const ok = gzip <= limit;
  if (!ok) failed = true;
  return `| ${file} | ${source.length} | ${baseline} | ${gzip} | ${change}% | ${limit} | ${ok ? 'ok' : 'TOO BIG'} |`;
});

const table = [
  '| file | minified (B) | gzip baseline (B) | gzip (B) | change | limit (B) | result |',
  '| --- | ---: | ---: | ---: | ---: | ---: | --- |',
  ...rows,
].join('\n');
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### Bundle size\n\n${table}\n`,
  );
}
if (failed) {
  console.error(
    `\nA bundle's gzipped size grew by more than ${maxGrowth * 100}% over size-baseline.json.`,
  );
  process.exit(1);
}
