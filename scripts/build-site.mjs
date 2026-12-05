// Builds the site into _site/: site/ as it is, with each <!--map:NAME-->
// in index.html replaced by the SVG the built package draws for MAPS[NAME];
// a page for each folder of site/pages/ (GUIDES), whose examples the build
// runs to draw the maps under them; a page for each country of the map data,
// with its SVG files, and their index (COUNTRIES); the files for crawlers:
// llms.txt, llms-full.txt, robots.txt and sitemap.xml; and r/dotted-map.json,
// the React component as a shadcn registry item. It then checks the built
// site and exits 1 on a page without a unique title, description or
// canonical URL, a link in llms.txt to a page that is not built, a file
// loaded from another host, or a page over BUDGET bytes gzipped.
// Usage: npm run build && npm run site
import { Buffer } from 'node:buffer';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { sep } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, URLSearchParams } from 'node:url';
import { gzipSync } from 'node:zlib';
import { DottedMap, getMapJSON } from 'dotted-world-map';

const SITE = new URL('../site/', import.meta.url);
const PAGES_SRC = new URL('pages/', SITE);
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
// site/pages/ holds the sources of the guide pages, which are built below.
const sources = fileURLToPath(PAGES_SRC).replace(/[\\/]$/, '');
cpSync(SITE, OUT, {
  recursive: true,
  filter: (src) => src !== sources && !src.startsWith(sources + sep),
});

// The playground (app.js) runs the built ESM entry, which imports packages by
// name, so the page gets an import map to copies of them in lib/. The
// interactive entry is there too, for the playground and the guide pages.
const IMPORTS = {
  'dotted-world-map': './lib/dotted-world-map.js',
  'dotted-world-map/interactive': './lib/interactive.js',
};
cpSync(
  new URL('../index.mjs', import.meta.url),
  new URL('lib/dotted-world-map.js', OUT),
);
cpSync(
  new URL('../interactive.mjs', import.meta.url),
  new URL('lib/interactive.js', OUT),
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
    'Install `dotted-world-map`, create a map with a height, and call `getSVG()`, which returns the map as an SVG string. Add pins with `addPin()` before that call.',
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
    codeRepository: 'https://github.com/setkernel/dotted-world-map',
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

const jsonld = (blocks) =>
  blocks
    .map(
      (block) =>
        `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`,
    )
    .join('\n');

// A page's way from the home page, each step a [name, path]: the links above
// its <h1>, and the same steps as BreadcrumbList JSON-LD.
const breadcrumbs = (...steps) => ({
  html: steps
    .map(([name, path], i) =>
      i < steps.length - 1
        ? `<a href="${path}">${escape(name)}</a> /`
        : `<span aria-current="page">${escape(name)}</span>`,
    )
    .join('\n'),
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: ORIGIN + path,
    })),
  },
});

// The guide pages, in the order the home page and llms.txt list them: each
// answers one question. Each is a folder of site/pages/ with an index.html
// (a block of `key: value` lines in a comment, then the page's body) and the
// example files the body shows.
const GUIDES = [
  'hexagon-map',
  'pins',
  'highlight-countries',
  'dark-mode',
  'server-and-edge',
  'react',
  'nextjs',
  'vue',
  'svelte',
  'astro',
  'tooltips',
  'compare',
];
const folders = readdirSync(PAGES_SRC, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
  .map((entry) => entry.name);
for (const name of new Set([...folders, ...GUIDES])) {
  if (!folders.includes(name) || !GUIDES.includes(name)) {
    throw new Error(`site/pages/${name}/ and GUIDES must name the same pages`);
  }
}
const guides = GUIDES.map((slug) => {
  const source = readFileSync(new URL(`${slug}/index.html`, PAGES_SRC), 'utf8');
  const [, head, body] =
    source.match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/) ?? [];
  if (!head) throw new Error(`site/pages/${slug}/index.html has no <!-- -->`);
  const meta = Object.fromEntries(
    head.split('\n').map((line) => line.match(/^(\w+): (.+)$/)?.slice(1) ?? []),
  );
  for (const key of ['question', 'name', 'description', 'answer', 'related']) {
    if (!meta[key])
      throw new Error(`site/pages/${slug}/index.html has no ${key}`);
  }
  // The question is the <h1>; the title is the question when it fits.
  return { slug, path: `/${slug}/`, title: meta.question, ...meta, body };
});

const FILL = {
  map: (name) => {
    if (!MAPS[name]) throw new Error(`index.html asks for unknown map ${name}`);
    return MAPS[name]();
  },
  faq: () =>
    `<dl>\n${FAQ.map(([q, a]) => `<dt>${escape(q)}</dt>\n<dd>${html(a)}</dd>`).join('\n')}\n</dl>`,
  guides: () =>
    `<ul>\n${guides.map((g) => `<li><a href="${g.path}">${escape(g.question)}</a></li>`).join('\n')}\n</ul>`,
  jsonld: () => jsonld(JSON_LD),
  importmap: () =>
    `<script type="importmap">${JSON.stringify({ imports: IMPORTS })}</script>`,
  // The site's base URL, for absolute URLs in the page (canonical, og:url).
  origin: () => ORIGIN,
};

const page = readFileSync(new URL('index.html', SITE), 'utf8').replace(
  /<!--(map|faq|guides|jsonld|importmap|origin)(?::(\w+))?-->/g,
  (marker, kind, name) => FILL[kind](name),
);
writeFileSync(new URL('index.html', OUT), page);

// The examples of a guide page. The page shows each file as it is, and the
// build runs it with the built package, so the map under the code is the map
// the code draws. A .mjs file runs whole. In a component, which Node cannot
// run, only the lines between `// <run>` and `// </run>` run: the code that
// draws the map. The marker lines are not shown. A .css file is shown and is
// a style of the page, so it styles the map too. A .js file is for the
// browser: <!--script:…--> shows it and runs it in the page as a module,
// after an import map that gives it the package's interactive entry. The
// examples of a page run in order, in one folder, which is the current folder
// while they run: a file that one writes is there for the next.
const RUN = new URL('.examples/', OUT);
const MARKER = /^[ \t]*\/\/ <\/?run>\n/gm;
const NUMBERS = readFileSync(
  new URL('../docs/numbers.md', import.meta.url),
  'utf8',
);
// Markdown from docs/numbers.md as HTML: paragraphs, lists and tables.
const markdown = (text) =>
  text
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const inline = (s) =>
        html(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      const lines = block.split('\n');
      if (lines.every((line) => line.startsWith('- '))) {
        return `<ul>\n${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('\n')}\n</ul>`;
      }
      if (!lines.every((line) => line.startsWith('|'))) {
        return `<p>${inline(lines.join(' '))}</p>`;
      }
      const [head, rule, ...rows] = lines.map((line) =>
        line
          .slice(1, -1)
          .split('|')
          .map((cell) => cell.trim()),
      );
      const right = rule.map((cell) => cell.endsWith(':'));
      const row = (cells, tag) =>
        `<tr>${cells.map((c, i) => `<${tag}${right[i] ? ' class="num"' : ''}>${inline(c)}</${tag}>`).join('')}</tr>`;
      return `<div class="table"><table>\n<thead>${row(head, 'th')}</thead>\n<tbody>\n${rows.map((r) => row(r, 'td')).join('\n')}\n</tbody>\n</table></div>`;
    })
    .join('\n');
const numbers = (heading) => {
  const section = NUMBERS.split(/^## /m).find((s) =>
    s.startsWith(`${heading}\n`),
  );
  if (!section) throw new Error(`docs/numbers.md has no ## ${heading}`);
  return markdown(section.slice(heading.length + 1));
};
const measured = (key) => NUMBERS.match(new RegExp(`^- ${key}: (.+)$`, 'm'))[1];

const TEMPLATE = readFileSync(new URL('page.html', PAGES_SRC), 'utf8');
const attr = (s) => escape(s).replace(/"/g, '&quot;');
// The page at `path` (such as /pins/), from page.html and its values.
const writePage = (path, values) => {
  mkdirSync(new URL(`.${path}`, OUT), { recursive: true });
  writeFileSync(
    new URL(`.${path}index.html`, OUT),
    TEMPLATE.replace(/<!--(\w+)-->/g, (marker, key) => {
      if (!(key in values)) throw new Error(`page.html: unknown ${marker}`);
      return values[key];
    }),
  );
};
for (const guide of guides) {
  const where = `site/pages/${guide.slug}/`;
  const styles = [];
  let importMapped = false;
  const examples = (files) =>
    files.split(' ').map((file) => {
      const source = readFileSync(
        new URL(`${guide.slug}/${file}`, PAGES_SRC),
        'utf8',
      );
      const marked = source.match(
        /^[ \t]*\/\/ <run>\n([\s\S]*?)^[ \t]*\/\/ <\/run>\n/m,
      );
      return {
        file,
        source,
        shown: source.replace(MARKER, ''),
        code: file.endsWith('.mjs') ? source : marked?.[1],
      };
    });
  const run = async (example, wanted) => {
    const target = new URL(
      `${guide.slug}/${example.file}${example.file.endsWith('.mjs') ? '' : '.mjs'}`,
      RUN,
    );
    writeFileSync(
      target,
      wanted ? `${example.code}\nexport { svg };\n` : example.code,
    );
    const cwd = process.cwd();
    process.chdir(fileURLToPath(new URL(`${guide.slug}/`, RUN)));
    try {
      return await import(target.href);
    } catch (error) {
      throw new Error(`${where}${example.file}: ${error.message}`, {
        cause: error,
      });
    } finally {
      process.chdir(cwd);
    }
  };
  const figure = (example) =>
    `<figure class="code"><figcaption><code>${escape(example.file)}</code></figcaption><pre><code>${escape(example.shown)}</code></pre></figure>`;
  const show = async (kind, files) => {
    const list = examples(files);
    for (const { file } of list) {
      mkdirSync(new URL('.', new URL(`${guide.slug}/${file}`, RUN)), {
        recursive: true,
      });
    }
    const runnable = list.filter((e) => e.code !== undefined);
    if (kind === 'example' && !runnable.length) {
      throw new Error(`${where}: nothing in ${files} runs to draw the map`);
    }
    let svg;
    for (const example of runnable) {
      const last = kind === 'example' && example === runnable.at(-1);
      const module = await run(example, last);
      if (!last) continue;
      svg = module.svg;
      // An edge function draws what its fetch handler returns.
      if (typeof module.default?.fetch === 'function') {
        const response = await module.default.fetch(
          new Request(`${ORIGIN}/map.svg`),
        );
        const type = response.headers.get('content-type');
        if (type !== 'image/svg+xml') {
          throw new Error(`${where}${example.file} returns ${type}`);
        }
        svg = await response.text();
      }
      if (typeof svg !== 'string' || !svg.startsWith('<svg ')) {
        throw new Error(`${where}${example.file} draws no SVG`);
      }
    }
    for (const { file, source } of list) {
      if (file.endsWith('.css')) styles.push(source);
    }
    const code = list.map(figure).join('\n');
    if (kind === 'script') {
      const scripts = list.filter((e) => e.file.endsWith('.js'));
      if (!scripts.length) throw new Error(`${where}: no .js in ${files}`);
      // The page's one import map, before its first module script.
      const map = importMapped
        ? ''
        : `<script type="importmap">${JSON.stringify({ imports: { 'dotted-world-map/interactive': '/lib/interactive.js' } })}</script>\n`;
      importMapped = true;
      return `${code}\n${map}${scripts
        .map(({ file, source }) => {
          if (/<\/script/i.test(source)) {
            throw new Error(`${where}${file} holds </script`);
          }
          return `<script type="module">\n${source}</script>`;
        })
        .join('\n')}`;
    }
    if (!svg) return code;
    const names = runnable.map((e) => `<code>${escape(e.file)}</code>`);
    return `${code}\n<figure class="map">${svg}<figcaption>Drawn by ${names.join(' and ')}${list.length > runnable.length ? ', with the CSS above,' : ''} when this page was built.</figcaption></figure>`;
  };
  const BODY = {
    example: (files) => show('example', files),
    code: (files) => show('code', files),
    script: (files) => show('script', files),
    numbers: (heading) => numbers(heading),
    measured: () =>
      `<p>Measured on ${escape(measured('Date'))} by <code>scripts/measure.mjs</code>: ${html(measured('Measured'))}.</p>`,
  };
  let body = '';
  let at = 0;
  for (const match of guide.body.matchAll(/<!--(\w+)(?::([^>]+?))?-->/g)) {
    const fill = BODY[match[1]];
    if (!fill) throw new Error(`${where}index.html: unknown ${match[0]}`);
    body += guide.body.slice(at, match.index) + (await fill(match[2]));
    at = match.index + match[0].length;
  }
  body += guide.body.slice(at);

  const url = ORIGIN + guide.path;
  const trail = breadcrumbs(
    ['Dotted World Map', '/'],
    [guide.name, guide.path],
  );
  const related = guide.related.split(/,\s*/).map((slug) => {
    const other = guides.find((g) => g.slug === slug);
    if (!other) throw new Error(`${where}index.html: no page ${slug}`);
    return `<li><a href="${other.path}">${escape(other.question)}</a></li>`;
  });
  if (guide.playground) {
    related.push(
      `<li><a href="/#${attr(guide.playground)}">Open these options in the playground</a></li>`,
    );
  }
  const values = {
    title: attr(guide.title),
    description: attr(guide.description),
    url,
    origin: ORIGIN,
    crumbs: trail.html,
    question: escape(guide.question),
    answer: html(guide.answer),
    jsonld: jsonld([
      trail.jsonld,
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: guide.question,
            acceptedAnswer: { '@type': 'Answer', text: plain(guide.answer) },
          },
        ],
      },
    ]),
    style: styles.length ? `<style>\n${styles.join('\n')}</style>` : '',
    body: body.trim(),
    related: `<ul>\n${related.join('\n')}\n</ul>`,
  };
  writePage(guide.path, values);
}

// The country pages: one for each feature of src/countries.geo.json but those
// in SKIPPED, at /countries/<slug>/, the slug made from the feature's name,
// and their index at /countries/. A page shows the map its code draws, at the
// 2.0 defaults, the same map as four SVG files, and numbers read from the map:
// nothing on a page is written by hand for its country.
const countriesStart = performance.now();
const SKIPPED = {
  ATA: 'Antarctica: its box reaches -85.609°, past the ±85.051° where Web Mercator ends, so the projection stretches it out of shape',
};
// Each map is drawn at the height that gives it about DOTS dots, so a small
// country is drawn as finely as a large one.
const DOTS = 1000;
const [MIN_DOTS, MAX_DOTS] = [300, 3000];
// The four files of a country: its map in circles and in hexagons, with dots
// in the site's ink for a light background and for a dark one.
const FILES = [
  ['circle', 'light', '#1b1a17', 'Circles, for a light background'],
  ['circle', 'dark', '#e9e6df', 'Circles, for a dark background'],
  ['hexagon', 'light', '#1b1a17', 'Hexagons, for a light background'],
  ['hexagon', 'dark', '#e9e6df', 'Hexagons, for a dark background'],
];
// The licence of the files (decision D7 on setkernel/dotted-world-map#86).
const LICENCE =
  '<p class="licence">Free to use for any purpose: the country outlines come from <a href="https://github.com/johan/world.geo.json">world.geo.json</a>, which is in the public domain under its Unlicense.</p>';
const features = JSON.parse(
  readFileSync(new URL('../src/countries.geo.json', import.meta.url), 'utf8'),
).features;
// The code that 2.0 gives a feature: its id, or the code that
// src/countries.ts gives by name to the two features whose id is -99. The
// package refuses any other code, and the build fails with its error.
const CODE_BY_NAME = new Map(
  [
    ...readFileSync(
      new URL('../src/countries.ts', import.meta.url),
      'utf8',
    ).matchAll(/^\s*\['([^']+)', '([^']+)'\],$/gm),
  ].map(([, name, code]) => [name, code]),
);
const number = (n) => n.toLocaleString('en');
const quote = (text) => `'${text.replace(/[\\']/g, '\\$&')}'`;
// A name as it reads in a sentence: "a map of the United Kingdom".
const inSentence = (name) =>
  /Republic|^United |[Ll]ands$|^Philippines$|^West Bank$/.test(name)
    ? `the ${name}`
    : name;
// The box of some polygons, as the `region` of a map.
const boxOf = (polygons) => {
  const box = {
    lat: { min: Infinity, max: -Infinity },
    lng: { min: Infinity, max: -Infinity },
  };
  for (const [lng, lat] of polygons.flat(2)) {
    box.lat.min = Math.min(box.lat.min, lat);
    box.lat.max = Math.max(box.lat.max, lat);
    box.lng.min = Math.min(box.lng.min, lng);
    box.lng.max = Math.max(box.lng.max, lng);
  }
  return box;
};
const overlap = (a, b) =>
  a.lat.min <= b.lat.max &&
  b.lat.min <= a.lat.max &&
  a.lng.min <= b.lng.max &&
  b.lng.min <= a.lng.max;

const countries = features
  .flatMap(({ id, properties: { name } }) => {
    const code = CODE_BY_NAME.get(name) ?? id;
    if (SKIPPED[code]) return [];
    const slug = name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    // Land on both sides of 180° of longitude gives a box as wide as the
    // world, and a map cannot wrap around: such a map is cropped with
    // `region` to the side whose box is larger, and its page says so.
    const polygons = JSON.parse(
      getMapJSON({ height: 1, countries: [code], avoidOuterPins: true }),
    ).poly.geometry.coordinates;
    const whole = boxOf(polygons);
    let region;
    let cut;
    if (whole.lng.min === -180 && whole.lng.max === 180) {
      const sides = [
        polygons.filter((polygon) => boxOf([polygon]).lng.min >= 0),
        polygons.filter((polygon) => boxOf([polygon]).lng.max <= 0),
      ].map(boxOf);
      const area = ({ lat, lng }) => (lat.max - lat.min) * (lng.max - lng.min);
      [region, cut] =
        area(sides[0]) >= area(sides[1]) ? sides : sides.reverse();
    }
    const settings = { countries: [code], ...(region && { region }) };
    const dotsAt = (height) =>
      new DottedMap({ height, ...settings }).getPoints().length;
    // The number of dots grows with the square of the height.
    const height = Math.max(
      1,
      Math.round(40 * Math.sqrt(DOTS / Math.max(1, dotsAt(40)))),
    );
    const dots = dotsAt(height);
    if (dots < MIN_DOTS || dots > MAX_DOTS) {
      throw new Error(
        `${name} (${code}) has ${dots} dots at height ${height}, not ${MIN_DOTS} to ${MAX_DOTS}`,
      );
    }
    return [
      {
        code,
        name,
        slug,
        path: `/countries/${slug}/`,
        height,
        settings,
        cut,
        box: region ?? whole,
      },
    ];
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
for (const key of ['slug', 'code']) {
  const values = countries.map((country) => country[key]);
  const twice = values.find((value, i) => values.indexOf(value) !== i);
  if (twice) throw new Error(`Two countries have the ${key} ${twice}`);
}

// The guides a country page and the index link to, after the countries.
const COUNTRY_GUIDES = ['hexagon-map', 'highlight-countries'].map((slug) => {
  const guide = guides.find((g) => g.slug === slug);
  return `<li><a href="${guide.path}">${escape(guide.question)}</a></li>`;
});
const INDEX = ['Countries', '/countries/'];
const ALL = `<li><a href="${INDEX[1]}">Dotted maps of all ${countries.length} countries</a></li>`;
// The run folder of the code on the country pages: the build runs each one,
// and the map it draws is the map on its page.
mkdirSync(new URL('countries/', RUN), { recursive: true });
for (const country of countries) {
  const { code, name, slug, path, height, settings, cut, box } = country;
  const the = inSentence(name);
  const heading = `Dotted map of ${the}`;
  const map = settings.region
    ? [
        'const svg = new DottedMap({',
        `  height: ${height},`,
        `  countries: [${quote(code)}],`,
        '  region: {',
        `    lat: { min: ${box.lat.min}, max: ${box.lat.max} },`,
        `    lng: { min: ${box.lng.min}, max: ${box.lng.max} },`,
        '  },',
        `}).getSVG({ title: ${quote(heading)} });`,
      ]
    : [
        `const svg = new DottedMap({ height: ${height}, countries: [${quote(code)}] }).getSVG({`,
        `  title: ${quote(heading)},`,
        '});',
      ];
  const source = `import { DottedMap } from 'dotted-world-map';\n\n${map.join('\n')}\n`;
  const run = new URL(`countries/${slug}.mjs`, RUN);
  writeFileSync(run, `${source}export { svg };\n`);
  const { svg } = await import(run.href);
  const dots = svg.match(/<circle /g).length;
  const bytes = Buffer.byteLength(svg);
  // The same grid as the map on the page: the package keeps it.
  const drawn = new DottedMap({ height, ...settings });

  // The four files.
  mkdirSync(new URL(`.${path}`, OUT), { recursive: true });
  const files = FILES.map(([shape, theme, color, label]) => {
    const file = `dotted-map-${slug}-${shape}-${theme}.svg`;
    const content = drawn.getSVG({ shape, color, title: heading });
    writeFileSync(new URL(`.${path}${file}`, OUT), content);
    return `<li><a class="${theme}" href="${file}" download><img src="${file}" alt="" width="160" height="120" loading="lazy" decoding="async" />${label}, ${number(Buffer.byteLength(content))} bytes</a></li>`;
  });

  const neighbours = countries.filter(
    (other) => other !== country && overlap(box, other.box),
  );
  const degrees = (axis) => `${box[axis].min}° to ${box[axis].max}°`;
  const playground = new URLSearchParams({
    countries: code,
    height: String(height),
    title: heading,
  });
  for (const [axis, bounds] of Object.entries(settings.region ?? {})) {
    for (const [bound, value] of Object.entries(bounds)) {
      playground.set(`region.${axis}.${bound}`, String(value));
    }
  }
  const body = [
    `<figure class="map">${svg}<figcaption>${escape(name)} at <code>height: ${height}</code>: ${number(dots)} dots, drawn by the code below when this page was built.</figcaption></figure>`,
    '<h2 id="download">Download</h2>',
    `<ul class="files">\n${files.join('\n')}\n</ul>`,
    LICENCE,
    '<h2 id="code">The code</h2>',
    '<p class="install"><code>npm install dotted-world-map</code></p>',
    `<figure class="code"><figcaption><code>${slug}.mjs</code></figcaption><pre><code>${escape(source)}</code></pre></figure>`,
    `<p><a href="/#${attr(playground.toString())}">Open ${escape(the)} in the playground</a> to change the options of this map.</p>`,
    '<h2 id="numbers">Numbers</h2>',
    '<dl class="data">',
    `<dt>Code</dt><dd><code>${escape(code)}</code></dd>`,
    `<dt>Dots</dt><dd>${number(dots)}</dd>`,
    `<dt>Grid</dt><dd><code>height: ${height}</code>, and a width of ${drawn.image.width} from the box</dd>`,
    `<dt>Box</dt><dd>latitude ${degrees('lat')}, longitude ${degrees('lng')}</dd>`,
    `<dt>SVG</dt><dd>${number(bytes)} bytes</dd>`,
    '</dl>',
    cut
      ? `<p>${escape(name)} has land on both sides of 180° of longitude, and a map cannot wrap around: this one is cropped with <code>region</code> to longitude ${degrees('lng')}, and leaves out the land from ${cut.lng.min}° to ${cut.lng.max}°.</p>`
      : '',
    '<h2 id="neighbours">Neighbours</h2>',
    neighbours.length
      ? `<p>The countries whose boxes touch or overlap the box of ${escape(the)}:</p>\n<ul class="neighbours">\n${neighbours.map((n) => `<li><a href="${n.path}">${escape(n.name)}</a></li>`).join('\n')}\n</ul>`
      : `<p>No other country's box touches the box of ${escape(the)}.</p>`,
  ];
  const title = [
    `${heading}: free SVG and code`,
    `${heading}: free SVG`,
    heading,
  ].find((t) => t.length <= 60);
  const description = [
    `A dotted map of ${the} in ${number(dots)} dots, a ${number(bytes)}-byte SVG: download it in circles or hexagons, light or dark, or copy the JavaScript that draws it.`,
    `A dotted map of ${the} in ${number(dots)} dots, a ${number(bytes)}-byte SVG: download it in circles or hexagons, or copy the code that draws it.`,
  ].find((d) => d.length <= 160);
  if (!title || !description) {
    throw new Error(`${name}: no title or description fits`);
  }
  const trail = breadcrumbs(['Dotted World Map', '/'], INDEX, [name, path]);
  writePage(path, {
    title: attr(title),
    description: attr(description),
    url: ORIGIN + path,
    origin: ORIGIN,
    crumbs: trail.html,
    question: escape(heading),
    answer: html(
      `This is a dotted map of ${the} as an SVG, made with one call to \`dotted-world-map\`.`,
    ),
    jsonld: jsonld([trail.jsonld]),
    style: '',
    body: body.filter(Boolean).join('\n'),
    related: `<ul>\n${[ALL, ...COUNTRY_GUIDES].join('\n')}\n</ul>`,
  });
}

// The index: every country in one grid, each shown by its page's circle file
// for the reader's theme, and a filter by name or code that runs in the page.
const first = countries[0].name;
const last = countries.at(-1).name;
const cards = countries.map(({ code, name, slug, path }) => {
  const file = (theme) => `${path}dotted-map-${slug}-circle-${theme}.svg`;
  return `<li data-filter="${attr(`${name} ${code}`.toLowerCase())}"><a href="${path}"><picture><source media="(prefers-color-scheme: dark)" srcset="${file('dark')}" /><img src="${file('light')}" alt="" width="160" height="120" loading="lazy" decoding="async" /></picture>${escape(name)} <code>${escape(code)}</code></a></li>`;
});
const FILTER = `<script>
  const filter = document.getElementById('filter');
  const shown = document.getElementById('shown');
  const items = [...document.querySelectorAll('#countries > li')];
  filter.closest('p').hidden = false;
  filter.addEventListener('input', () => {
    const words = filter.value.trim().toLowerCase();
    let count = 0;
    for (const item of items) {
      item.hidden = !item.dataset.filter.includes(words);
      if (!item.hidden) count += 1;
    }
    shown.textContent = words ? count + ' of ' + items.length : '';
  });
</script>`;
const indexTrail = breadcrumbs(['Dotted World Map', '/'], INDEX);
writePage(INDEX[1], {
  title: attr(
    `Dotted maps of ${countries.length} countries: free SVG and code`,
  ),
  description: attr(
    `Dotted maps of all ${countries.length} countries in the map data, from ${first} to ${last}: each one as SVG files to download, with the JavaScript that draws it.`,
  ),
  url: ORIGIN + INDEX[1],
  origin: ORIGIN,
  crumbs: indexTrail.html,
  question: `Dotted maps of ${countries.length} countries`,
  answer: html(
    `Each country that \`dotted-world-map\` draws, from ${first} to ${last}, has a page: its map, four SVG files to download, and the code that draws it.`,
  ),
  jsonld: jsonld([indexTrail.jsonld]),
  style: '',
  body: [
    '<p class="filter" hidden><label for="filter">Filter by name or code</label> <input id="filter" type="search" autocomplete="off" spellcheck="false" /> <span id="shown" role="status"></span></p>',
    `<ul class="countries" id="countries">\n${cards.join('\n')}\n</ul>`,
    FILTER,
  ].join('\n'),
  related: `<ul>\n${COUNTRY_GUIDES.join('\n')}\n</ul>`,
});
rmSync(RUN, { recursive: true, force: true });
console.log(
  `${countries.length} country pages and their index in ${Math.round(performance.now() - countriesStart)} ms. Skipped: ${Object.values(SKIPPED).join('; ')}.\n`,
);

// llms.txt (llmstxt.org): what a language model reads to answer questions
// about the library. Every link goes to a built page or to the repository:
// the build checks it below.
const REPO = 'https://github.com/setkernel/dotted-world-map';
const SUMMARY = `A free, open-source JavaScript library that draws the world, a region or any country as an SVG of dots or hexagons, with pins. Install: npm install ${pkg.name}`;
writeFileSync(
  new URL('llms.txt', OUT),
  `# Dotted World Map

> ${SUMMARY}

## Docs

- [Quick start](${ORIGIN}/#quick-start): install, draw a map with pins and get it back as an SVG string
- [Options](${ORIGIN}/#playground): every option of the map, getSVG() and addPin(), drawn live, with the code that draws it
- [Full documentation](${ORIGIN}/llms-full.txt): the quick start, every option and the framework recipes as one Markdown file
- [Country maps](${ORIGIN}${INDEX[1]}): a dotted map of each of ${countries.length} countries, as SVG files to download, with the code that draws it
- [Recipes](${REPO}#recipes): plain HTML, React, Vue, Svelte, Astro, Next.js, Node.js, an edge function, precomputed maps, pins, one country, highlighted countries and dark mode
- [Questions](${ORIGIN}/#questions): what it is, frameworks, servers and edge functions, pins, licence

## Guides

${guides.map((g) => `- [${g.question}](${ORIGIN}${g.path}): ${g.answer}`).join('\n')}

## Optional

- [Source](${REPO}): the code, the README, the changelog and the issues

## Questions

${FAQ.map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}
`,
);

// llms-full.txt: the README's quick start and recipes, then the reference in
// docs/api.md, as one Markdown file, so the text has one source. A `## ` line
// in a code block is not a heading.
const SECTIONS = [
  ['README.md', ['Quick start', 'Recipes']],
  [
    'docs/api.md',
    [
      'API Reference',
      'Security Features',
      'Bundle Size Optimization',
      'Performance',
    ],
  ],
];
const sections = [];
for (const [file, names] of SECTIONS) {
  const found = new Map();
  let heading;
  let fenced = false;
  const lines = readFileSync(
    new URL(`../${file}`, import.meta.url),
    'utf8',
  ).split('\n');
  for (const line of lines) {
    if (line.startsWith('```')) fenced = !fenced;
    if (!fenced && line.startsWith('## ')) {
      heading = line.slice(3).trim();
      found.set(heading, []);
    }
    if (heading) found.get(heading).push(line);
  }
  const missing = names.filter((name) => !found.has(name));
  if (missing.length) {
    throw new Error(`${file} has no section ## ${missing.join(', ## ')}`);
  }
  for (const name of names) sections.push(found.get(name).join('\n').trim());
}
writeFileSync(
  new URL('llms-full.txt', OUT),
  `# Dotted World Map

> ${SUMMARY}

Website: ${ORIGIN}/. Source: ${REPO}. Version ${pkg.version}.

${sections.join('\n\n')}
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
// import only React and this package: `import … from`, `export … from` and a
// bare `import '…'` are all checked.
for (const [, fromClause, bare] of component.matchAll(
  /^(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]/gm,
)) {
  const from = fromClause ?? bare;
  if (from !== 'react' && !`${from}/`.startsWith(`${pkg.name}/`)) {
    throw new Error(`examples/react/dotted-map.tsx imports ${from}`);
  }
}
mkdirSync(new URL('r/', OUT), { recursive: true });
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

// Each page's budget: the HTML, CSS and JavaScript a browser fetches for it,
// gzipped as the host serves them, the library included. JavaScript is
// followed through its imports, by the import map or by relative path.
const BUDGET = 200_000;
// A URL as a file of the built site (a path from / is from the site's root),
// or null when it is on another host.
const local = (url, base) => {
  const resolved = /^\/(?!\/)/.test(url)
    ? new URL(`.${url}`, OUT)
    : new URL(url, base);
  return resolved.href.startsWith(OUT.href) ? resolved.href : null;
};
const budget = PAGES.map((file) => {
  const base = new URL(file, OUT);
  const fetched = new Set([base.href]);
  const scripts = [];
  for (const { name, attrs } of tags(read(file))) {
    if (name === 'link' && attrs.rel === 'stylesheet') {
      const href = local(attrs.href, base);
      if (href) fetched.add(href);
    }
    if (name === 'script' && attrs.src) {
      const src = local(attrs.src, base);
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
        ? local(IMPORTS[specifier], base)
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
  const largest = weights[0].join(', ');
  if (total > BUDGET) {
    problems.push(
      `${file} is ${total} bytes gzipped, over its budget of ${BUDGET} (largest: ${largest})`,
    );
  }
  return `| ${urlPath(file)} | ${weights.length} | ${largest} | ${total} |`;
});
console.log(
  [
    '',
    `| page | files | largest file, gzip (B) | total gzip (B), budget ${BUDGET} |`,
    '| --- | ---: | --- | ---: |',
    ...budget,
  ].join('\n'),
);

if (problems.length) {
  console.error(`\nThe site is built, but:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
