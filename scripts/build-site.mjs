// Builds the site into _site/: site/ as it is, with each <!--map:NAME-->
// in index.html replaced by the SVG the built package draws for MAPS[NAME],
// and the files for crawlers: llms.txt, llms-full.txt, robots.txt and
// sitemap.xml. It then checks the built site and exits 1 on a page without a
// unique title, description or canonical URL, a link in llms.txt to a page
// that is not built, a file loaded from another host, or a home page over
// BUDGET bytes gzipped.
// Usage: npm run build && npm run site
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { sep } from 'node:path';
import { gzipSync } from 'node:zlib';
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
  // The site's base URL, for absolute URLs in the page (canonical, og:url).
  origin: () => ORIGIN,
};

const page = readFileSync(new URL('index.html', SITE), 'utf8').replace(
  /<!--(map|faq|jsonld|importmap|origin)(?::(\w+))?-->/g,
  (marker, kind, name) => FILL[kind](name),
);
writeFileSync(new URL('index.html', OUT), page);

// llms.txt (llmstxt.org): what a language model reads to answer questions
// about the library. Every link goes to a built page or to the repository:
// the build checks it below.
const REPO = 'https://github.com/setkernel/dotted-map-next';
const SUMMARY = `A free, open-source JavaScript library that draws the world, a region or any country as an SVG of dots or hexagons, with pins. Install: npm install ${pkg.name}`;
writeFileSync(
  new URL('llms.txt', OUT),
  `# Dotted World Map

> ${SUMMARY}

## Docs

- [Quick start](${ORIGIN}/#quick-start): install, draw a map with pins and get it back as an SVG string
- [Options](${ORIGIN}/#playground): every option of the map, getSVG() and addPin(), drawn live, with the code that draws it
- [Full documentation](${ORIGIN}/llms-full.txt): the quick start, every option and the framework recipes as one Markdown file
- [Framework recipes](${REPO}#framework-integration): a React component; other frameworks render the SVG string the same way
- [Questions](${ORIGIN}/#questions): what it is, frameworks, servers and edge functions, pins, licence

## Optional

- [Source](${REPO}): the code, the README, the changelog and the issues

## Questions

${FAQ.map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}
`,
);

// llms-full.txt: the README's sections on using the library, as one Markdown
// file, so the text has one source. A `## ` line in a code block is not a
// heading.
const README_SECTIONS = [
  'Installation',
  'Quick Start',
  'Performance',
  'Framework Integration',
  'Bundle Size Optimization',
  'API Reference',
  'Security Features',
];
const readme = new Map();
{
  let heading;
  let fenced = false;
  const lines = readFileSync(
    new URL('../README.md', import.meta.url),
    'utf8',
  ).split('\n');
  for (const line of lines) {
    if (line.startsWith('```')) fenced = !fenced;
    if (!fenced && line.startsWith('## ')) {
      heading = line.slice(3).trim();
      readme.set(heading, []);
    }
    if (heading) readme.get(heading).push(line);
  }
}
const missing = README_SECTIONS.filter((name) => !readme.has(name));
if (missing.length) {
  throw new Error(`README.md has no section ## ${missing.join(', ## ')}`);
}
writeFileSync(
  new URL('llms-full.txt', OUT),
  `# Dotted World Map

> ${SUMMARY}

Website: ${ORIGIN}/. Source: ${REPO}. Version ${pkg.version}.

${README_SECTIONS.map((name) => readme.get(name).join('\n').trim()).join('\n\n')}
`,
);

writeFileSync(
  new URL('robots.txt', OUT),
  `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`,
);

// Checks on the built site. Each failure is collected, and the build fails
// at the end with all of them.
const problems = [];
const read = (file) => readFileSync(new URL(file, OUT), 'utf8');
const decode = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code))
    .replace(/&amp;/g, '&');
// Every start tag of an HTML page, with its attributes.
function* tags(html) {
  for (const [, name, rest] of html.matchAll(/<([a-zA-Z][\w-]*)([^>]*)>/g)) {
    const attrs = {};
    for (const [, key, ...values] of rest.matchAll(
      /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g,
    )) {
      attrs[key.toLowerCase()] = decode(values.find((v) => v != null) ?? '');
    }
    yield { name: name.toLowerCase(), attrs };
  }
}

// The built pages, and the URL path of each: index.html is its folder.
const PAGES = readdirSync(OUT, { recursive: true })
  .map((file) => file.split(sep).join('/'))
  .filter((file) => file.endsWith('.html') && !file.startsWith('lib/'))
  .sort();
const urlPath = (file) => `/${file.replace(/(^|\/)index\.html$/, '$1')}`;

// Each page: lang, viewport, one <h1>, and a title (at most 60 characters),
// description (120 to 160) and canonical URL that no other page has.
const seen = { title: new Map(), description: new Map(), canonical: new Map() };
const rows = PAGES.map((file) => {
  const html = read(file);
  const all = [...tags(html)];
  const meta = (name) =>
    all.find((t) => t.name === 'meta' && t.attrs.name === name)?.attrs.content;
  const row = {
    file,
    title: decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '').trim(),
    description: meta('description') ?? '',
    canonical:
      all.find((t) => t.name === 'link' && t.attrs.rel === 'canonical')?.attrs
        .href ?? '',
  };
  const check = (ok, message) => ok || problems.push(`${file}: ${message}`);
  check(
    all.find((t) => t.name === 'html')?.attrs.lang === 'en',
    'no lang="en"',
  );
  check(meta('viewport'), 'no viewport meta');
  const h1 = all.filter((t) => t.name === 'h1').length;
  check(h1 === 1, `${h1} <h1>, not 1`);
  check(
    row.title.length > 0 && row.title.length <= 60,
    `title is ${row.title.length} characters, not 1 to 60`,
  );
  check(
    row.description.length >= 120 && row.description.length <= 160,
    `description is ${row.description.length} characters, not 120 to 160`,
  );
  check(
    row.canonical === ORIGIN + urlPath(file),
    `canonical is "${row.canonical}", not "${ORIGIN + urlPath(file)}"`,
  );
  for (const key of Object.keys(seen)) {
    const other = seen[key].get(row[key]);
    check(!other, `same ${key} as ${other}`);
    seen[key].set(row[key], file);
  }
  return row;
});
console.log(
  [
    '| page | title | description |',
    '| --- | --- | --- |',
    ...rows.map(
      (r) => `| ${urlPath(r.file)} | ${r.title} | ${r.description} |`,
    ),
  ].join('\n'),
);

// The sitemap lists the built pages, and only them.
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  new URL('sitemap.xml', OUT),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((file) => `  <url><loc>${ORIGIN}${urlPath(file)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`,
);

// Every link in llms.txt is the repository, or a built page or file, with an
// element of that id when the link has a #fragment.
for (const [, link] of read('llms.txt').matchAll(/\]\(([^)\s]+)\)/g)) {
  if (link === REPO || link.startsWith(`${REPO}#`)) continue;
  const url = new URL(link);
  let file = decodeURIComponent(url.pathname.slice(1));
  if (file === '' || file.endsWith('/')) file += 'index.html';
  const ok =
    url.origin === ORIGIN &&
    existsSync(new URL(file, OUT)) &&
    (!url.hash || read(file).includes(` id="${url.hash.slice(1)}"`));
  if (!ok) problems.push(`llms.txt links to ${link}, which is not built`);
}

// No request to another host: no src, srcset, url() or <link href> in a page
// or a stylesheet points away from the site (a link people follow, <a href>,
// is not a request). Imports are checked with the budget below.
const offsite = (url) =>
  /^([a-z][\w+.-]*:)?\/\//i.test(url) && !url.startsWith(`${ORIGIN}/`);
for (const file of readdirSync(OUT, { recursive: true })
  .map((f) => f.split(sep).join('/'))
  .filter((f) => /\.(html|css)$/.test(f))) {
  const text = read(file);
  const urls = [...text.matchAll(/url\(\s*["']?([^"')\s]+)/g)].map((m) => m[1]);
  if (file.endsWith('.html')) {
    for (const { name, attrs } of tags(text)) {
      if (attrs.src) urls.push(attrs.src);
      if (attrs.srcset)
        urls.push(
          ...attrs.srcset.split(',').map((s) => s.trim().split(/\s/)[0]),
        );
      if (attrs.href && name !== 'a') urls.push(attrs.href);
    }
  }
  for (const url of urls.filter(offsite)) {
    problems.push(`${file} loads ${url} from another host`);
  }
}

// The home page's budget: the HTML, CSS and JavaScript a browser fetches for
// it, gzipped as the host serves them, the library included. JavaScript is
// followed through its imports, by the import map or by relative path.
const BUDGET = 200_000;
const HOME = new URL('index.html', OUT);
// A URL as a file of the built site (a path from / is from the site's root),
// or null when it is on another host.
const local = (url, base) => {
  const resolved = /^\/(?!\/)/.test(url)
    ? new URL(`.${url}`, OUT)
    : new URL(url, base);
  return resolved.href.startsWith(OUT.href) ? resolved.href : null;
};
const fetched = new Set([HOME.href]);
const scripts = [];
for (const { name, attrs } of tags(page)) {
  if (name === 'link' && attrs.rel === 'stylesheet') {
    const href = local(attrs.href, HOME);
    if (href) fetched.add(href);
  }
  if (name === 'script' && attrs.src) {
    const src = local(attrs.src, HOME);
    if (src) scripts.push(src);
  }
}
while (scripts.length) {
  const script = scripts.pop();
  if (fetched.has(script)) continue;
  fetched.add(script);
  const code = readFileSync(new URL(script), 'utf8');
  for (const [, , a, , b] of code.matchAll(
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*(['"])([^'"]+)\1|\bimport\s*\(?\s*(['"])([^'"]+)\3/g,
  )) {
    const specifier = a ?? b;
    const target = IMPORTS[specifier]
      ? local(IMPORTS[specifier], HOME)
      : /^\.{0,2}\//.test(specifier) && local(specifier, script);
    if (target) {
      scripts.push(target);
    } else {
      problems.push(
        `${script.slice(OUT.href.length)} imports ${specifier}, which is not a file of the site`,
      );
    }
  }
}
const weights = [...fetched]
  .map((href) => [
    href.slice(OUT.href.length),
    gzipSync(readFileSync(new URL(href))).length,
  ])
  .sort((a, b) => b[1] - a[1]);
const total = weights.reduce((sum, [, bytes]) => sum + bytes, 0);
console.log(
  [
    '',
    '| home page file | gzip (B) |',
    '| --- | ---: |',
    ...weights.map(([file, bytes]) => `| ${file} | ${bytes} |`),
    `| total, budget ${BUDGET} | ${total} |`,
  ].join('\n'),
);
if (total > BUDGET) {
  problems.push(
    `the home page is ${total} bytes gzipped, over its budget of ${BUDGET}`,
  );
}

if (problems.length) {
  console.error(`\nThe site is built, but:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
