// Builds the site into _site/: site/ as it is, with each <!--map:NAME-->
// in index.html replaced by the SVG the built package draws for MAPS[NAME],
// and r/dotted-map.json, the React component as a shadcn registry item.
// Usage: npm run build && npm run site
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { DottedMap } from '@setkernel/dotted-map-next';

const SITE = new URL('../site/', import.meta.url);
const OUT = new URL('../_site/', import.meta.url);
const ORIGIN = 'https://dotted-world-map.com';
const PIN = { color: '#e8590c', radius: 0.6 };

const CITIES = [
  { lat: 40.7128, lng: -74.006 }, // New York
  { lat: -23.5505, lng: -46.6333 }, // São Paulo
  { lat: 51.5072, lng: -0.1276 }, // London
  { lat: 6.5244, lng: 3.3792 }, // Lagos
  { lat: 19.076, lng: 72.8777 }, // Mumbai
  { lat: 35.6762, lng: 139.6503 }, // Tokyo
];

const MAPS = {
  hero: () => {
    const map = new DottedMap({ height: 60 });
    for (const city of CITIES) map.addPin({ ...city, svgOptions: PIN });
    return map.getSVG({
      radius: 0.3,
      title: 'World map in dots',
      description:
        'Six orange pins mark New York, São Paulo, London, Lagos, Mumbai and Tokyo.',
    });
  },
  hexagon: () =>
    new DottedMap({
      height: 30,
      region: { lat: { min: -35, max: 38 }, lng: { min: -18, max: 52 } },
    }).getSVG({
      shape: 'hexagon',
      radius: 0.25,
      title: 'Map of Africa in hexagons',
    }),
  europe: () =>
    new DottedMap({
      height: 30,
      region: { lat: { min: 35, max: 70 }, lng: { min: -11, max: 40 } },
    }).getSVG({ radius: 0.3, title: 'Map of Europe in dots' }),
  japan: () =>
    new DottedMap({ height: 30, countries: ['JPN'] }).getSVG({
      radius: 0.3,
      title: 'Map of Japan in dots',
    }),
  brazil: () =>
    new DottedMap({ height: 30, countries: ['BRA'] }).getSVG({
      radius: 0.3,
      title: 'Map of Brazil in dots',
    }),
};

rmSync(OUT, { recursive: true, force: true });
cpSync(SITE, OUT, { recursive: true });

// The playground (app.js) runs the built ESM entry, which imports packages by
// name, so the page gets an import map to copies of them in lib/.
const IMPORTS = { '@setkernel/dotted-map-next': './lib/dotted-map-next.js' };
cpSync(
  new URL('../index.mjs', import.meta.url),
  new URL('lib/dotted-map-next.js', OUT),
);
for (const name of [
  '@turf/boolean-point-in-polygon',
  '@turf/invariant',
  '@turf/helpers',
  'point-in-polygon-hao',
  'robust-predicates',
]) {
  const entry = import.meta.resolve(name);
  const dir = `/node_modules/${name}/`;
  const root = entry.slice(0, entry.lastIndexOf(dir) + dir.length);
  cpSync(new URL(root), new URL(`lib/${name}/`, OUT), { recursive: true });
  IMPORTS[name] = `./lib/${name}/${entry.slice(root.length)}`;
}

// The questions people ask a search or answer engine. One source for the
// visible FAQ, the FAQPage JSON-LD and llms.txt, so the three always agree.
// Each answer opens with a sentence that is complete on its own. Answers are
// plain text; `backticks` mark code: <code> on the page, Markdown code in
// llms.txt, and dropped from the JSON-LD.
const FAQ = [
  [
    'What is Dotted World Map?',
    'Dotted World Map is a free, open-source JavaScript library that draws the world, a region or any country as an SVG made of dots or hexagons. You give it a size and, if you like, pins; it gives you back an SVG string.',
  ],
  [
    'How do I make a dotted world map in JavaScript?',
    'Install `@setkernel/dotted-map-next`, create a map with a height, and call `getSVG()`, which returns the map as an SVG string. Add pins with `addPin()` before that call.',
  ],
  [
    'Can it draw one country or one region?',
    "Yes: pass `countries` with ISO 3166-1 alpha-3 codes, such as `['FRA']`, or `region` with a box of latitude and longitude. The grid fits what you asked for.",
  ],
  [
    'Does it work with React, Vue, Svelte, Next.js or Astro?',
    'Yes: the map is an SVG string, so every framework can render it. Use `dangerouslySetInnerHTML` in React, `v-html` in Vue, `{@html}` in Svelte and `set:html` in Astro. In Next.js or Astro you can draw it on the server, so the browser downloads no map code at all.',
  ],
  [
    'Does it run on the server or at the edge?',
    'Yes: it uses no DOM, no canvas and no Node.js modules, so it runs in Node.js, in edge functions and in the browser. Draw a map once at build time and ship plain SVG, as this page does.',
  ],
  [
    'How do I add pins or markers?',
    'Call `addPin({ lat, lng })` before `getSVG()`. The pin snaps to the nearest dot and can have its own colour and radius; `avoidOuterPins` keeps pins off the sea.',
  ],
  [
    'Is it free to use?',
    'Yes: it is open source under the MIT licence, free for personal and commercial use.',
  ],
];

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = (text) =>
  escape(text).replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`);
const plain = (text) => text.replace(/`/g, '');

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'Dotted World Map',
    description:
      'A JavaScript library that draws the world, a region or any country as an SVG of dots or hexagons, with pins.',
    url: `${ORIGIN}/`,
    codeRepository: 'https://github.com/setkernel/dotted-map-next',
    programmingLanguage: ['TypeScript', 'JavaScript'],
    runtimePlatform: 'Node.js, web browsers',
    license: 'https://opensource.org/licenses/MIT',
    version: pkg.version,
    author: {
      '@type': 'Organization',
      name: 'setkernel',
      url: 'https://github.com/setkernel',
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Dotted World Map',
    url: `${ORIGIN}/`,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: plain(answer) },
    })),
  },
];

const FILL = {
  map: (name) => {
    if (!MAPS[name]) throw new Error(`index.html asks for unknown map ${name}`);
    return MAPS[name]();
  },
  faq: () =>
    `<dl>\n${FAQ.map(([q, a]) => `<dt>${escape(q)}</dt>\n<dd>${html(a)}</dd>`).join('\n')}\n</dl>`,
  jsonld: () =>
    JSON_LD.map(
      (block) =>
        `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`,
    ).join('\n'),
  importmap: () =>
    `<script type="importmap">${JSON.stringify({ imports: IMPORTS })}</script>`,
};

const page = readFileSync(new URL('index.html', SITE), 'utf8').replace(
  /<!--(map|faq|jsonld|importmap)(?::(\w+))?-->/g,
  (marker, kind, name) => FILL[kind](name),
);
writeFileSync(new URL('index.html', OUT), page);

// llms.txt (llmstxt.org): what a language model reads to answer questions
// about the library.
writeFileSync(
  new URL('llms.txt', OUT),
  `# Dotted World Map

> A free, open-source JavaScript library that draws the world, a region or any country as an SVG of dots or hexagons, with pins. Install: npm install ${pkg.name}

## Links

- [Website](${ORIGIN}/): what it does, quick start, examples and answers
- [Source and documentation](https://github.com/setkernel/dotted-map-next): README with every option
- [npm package](https://www.npmjs.com/package/${pkg.name}): install and versions

## Questions

${FAQ.map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}
`,
);

// The React component as a shadcn registry item (ui.shadcn.com/docs/registry),
// for `npx shadcn@latest add ${ORIGIN}/r/dotted-map.json`. Its content is
// read from examples/react at each build, so the two cannot drift.
const component = readFileSync(
  new URL('../examples/react/dotted-map.tsx', import.meta.url),
  'utf8',
);
// The item installs this package and nothing else, so the component may
// import only React and this package.
for (const [, from] of component.matchAll(
  /^import\b[^;]*?from ['"]([^'"]+)['"]/gm,
)) {
  if (from !== 'react' && !`${from}/`.startsWith(`${pkg.name}/`)) {
    throw new Error(`examples/react/dotted-map.tsx imports ${from}`);
  }
}
mkdirSync(new URL('r/', OUT));
writeFileSync(
  new URL('r/dotted-map.json', OUT),
  `${JSON.stringify(
    {
      $schema: 'https://ui.shadcn.com/schema/registry-item.json',
      name: 'dotted-map',
      type: 'registry:ui',
      title: 'Dotted Map',
      description:
        'The world, or the countries you name, drawn in dots or hexagons as an inline SVG, with pins. No hooks: it renders in a React Server Component.',
      // The component calls the 2.0 API (className, countryColors, title).
      dependencies: [`${pkg.name}@^2.0.0`],
      files: [
        { path: 'ui/dotted-map.tsx', content: component, type: 'registry:ui' },
      ],
    },
    null,
    2,
  )}\n`,
);

writeFileSync(
  new URL('robots.txt', OUT),
  `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`,
);
writeFileSync(
  new URL('sitemap.xml', OUT),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${ORIGIN}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>
</urlset>
`,
);

console.log(
  `_site/index.html: ${statSync(new URL('index.html', OUT)).size} bytes`,
);
