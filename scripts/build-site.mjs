// Builds the site into _site/: site/ as it is, with each <!--map:NAME-->
// in index.html replaced by the SVG the built package draws for MAPS[NAME];
// a page for each folder of site/pages/ (GUIDES), whose examples the build
// runs to draw the maps under them; the files for crawlers: llms.txt,
// llms-full.txt, robots.txt and sitemap.xml; and r/dotted-map.json, the React
// component as a shadcn registry item. It then checks the built site and
// exits 1 on a page without a unique title, description or canonical URL, a
// link in llms.txt to a page that is not built, a file loaded from another
// host, or a page over BUDGET bytes gzipped.
// Usage: npm run build && npm run site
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
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { DottedMap } from '@setkernel/dotted-map-next';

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

const jsonld = (blocks) =>
  blocks
    .map(
      (block) =>
        `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`,
    )
    .join('\n');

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
// a style of the page, so it styles the map too. The examples of a page run
// in order, in one folder, which is the current folder while they run: a
// file that one writes is there for the next.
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
for (const guide of guides) {
  const where = `site/pages/${guide.slug}/`;
  const styles = [];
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
    if (!svg) return code;
    const names = runnable.map((e) => `<code>${escape(e.file)}</code>`);
    return `${code}\n<figure class="map">${svg}<figcaption>Drawn by ${names.join(' and ')}${list.length > runnable.length ? ', with the CSS above,' : ''} when this page was built.</figcaption></figure>`;
  };
  const BODY = {
    example: (files) => show('example', files),
    code: (files) => show('code', files),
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
    name: attr(guide.name),
    question: escape(guide.question),
    answer: html(guide.answer),
    jsonld: jsonld([
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Dotted World Map',
            item: `${ORIGIN}/`,
          },
          { '@type': 'ListItem', position: 2, name: guide.name, item: url },
        ],
      },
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
  mkdirSync(new URL(guide.slug, OUT), { recursive: true });
  writeFileSync(
    new URL(`${guide.slug}/index.html`, OUT),
    TEMPLATE.replace(/<!--(\w+)-->/g, (marker, key) => {
      if (!(key in values)) throw new Error(`page.html: unknown ${marker}`);
      return values[key];
    }),
  );
}
rmSync(RUN, { recursive: true, force: true });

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
