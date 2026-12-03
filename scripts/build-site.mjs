// Builds the site into _site/: site/ as it is, with each <!--map:NAME-->
// in index.html replaced by the SVG the built package draws for MAPS[NAME].
// Usage: npm run build && npm run site
import { cpSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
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

// The questions people ask a search or answer engine. One source for the
// visible FAQ, the FAQPage JSON-LD and llms.txt, so the three always agree.
// Each answer opens with a sentence that is complete on its own.
const FAQ = [
  [
    'What is Dotted World Map?',
    'Dotted World Map is a free, open-source JavaScript library that draws the world, a region or any country as an SVG made of dots or hexagons. You give it a size and, if you like, pins; it gives you back an SVG string.',
  ],
  [
    'How do I make a dotted world map in JavaScript?',
    'Install <code>@setkernel/dotted-map-next</code>, create a map with a height, and call <code>getSVG()</code>. The quick start above shows the whole call, with a pin.',
  ],
  [
    'Can it draw one country or one region?',
    "Yes: pass <code>countries</code> with ISO 3166-1 alpha-3 codes, such as <code>['FRA']</code>, or <code>region</code> with a box of latitude and longitude. The grid fits what you asked for.",
  ],
  [
    'Does it work with React, Vue, Svelte, Next.js or Astro?',
    'Yes: the map is an SVG string, so every framework can render it. Use <code>dangerouslySetInnerHTML</code> in React, <code>v-html</code> in Vue, <code>{@html}</code> in Svelte and <code>set:html</code> in Astro. In Next.js or Astro you can draw it on the server, so the browser downloads no map code at all.',
  ],
  [
    'Does it run on the server or at the edge?',
    'Yes: it uses no DOM, no canvas and no Node.js modules, so it runs in Node.js, in edge functions and in the browser. Draw a map once at build time and ship plain SVG, as this page does.',
  ],
  [
    'How do I add pins or markers?',
    'Call <code>addPin({ lat, lng })</code> before <code>getSVG()</code>. The pin snaps to the nearest dot and can have its own colour and radius; <code>avoidOuterPins</code> keeps pins off the sea.',
  ],
  [
    'Is it free to use?',
    'Yes: it is open source under the MIT licence, free for personal and commercial use.',
  ],
];

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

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
    `<dl>\n${FAQ.map(([q, a]) => `<dt>${escape(q)}</dt>\n<dd>${a}</dd>`).join('\n')}\n</dl>`,
  jsonld: () =>
    JSON_LD.map(
      (block) =>
        `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`,
    ).join('\n'),
};

const page = readFileSync(new URL('index.html', SITE), 'utf8').replace(
  /<!--(map|faq|jsonld)(?::(\w+))?-->/g,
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

${FAQ.map(([q, a]) => `### ${q}\n\n${plain(a)}`).join('\n\n')}
`,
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
