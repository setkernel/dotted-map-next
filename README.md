# Dotted World Map

A small JavaScript library that draws the world, a region or any country as an SVG of dots or hexagons, with pins.

[![npm version](https://img.shields.io/npm/v/dotted-world-map)](https://www.npmjs.com/package/dotted-world-map)
[![CI](https://github.com/setkernel/dotted-world-map/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/setkernel/dotted-world-map/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/npm/l/dotted-world-map)](https://github.com/setkernel/dotted-world-map/blob/main/LICENSE)
[![Bundle size: 46,444 B gzipped](https://img.shields.io/badge/bundle%2C%20gzipped-46%2C444%20B-blue)](https://github.com/setkernel/dotted-world-map/blob/main/docs/numbers.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/world-pins-circle-dark.svg" />
  <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/world-pins-circle-light.svg" width="840" alt="The world in dots, with pins on New York, Paris and Tokyo" />
</picture>

## Quick start

```sh
npm install dotted-world-map
```

```js
import { writeFileSync } from 'node:fs';
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG();
writeFileSync('map.svg', svg);
```

`map.svg` is the world in dots. With no options they are drawn in `currentColor`, so they are black in a file and take the text colour inside a page. On a server it needs Node.js 22.12 or later; it also runs in edge functions and browsers.

Try every option, start from a preset and copy the code in the [playground](https://dotted-world-map.com/#playground).

## Gallery

<table>
  <tr>
    <td colspan="2" align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/world-hexagon-dark.svg" />
        <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/world-hexagon-light.svg" width="380" alt="The world in hexagons" />
      </picture>
      <br /><code>shape: 'hexagon'</code>
    </td>
    <td colspan="2" align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/world-highlight-circle-dark.svg" />
        <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/world-highlight-circle-light.svg" width="380" alt="The world in dots, with the United States, Brazil, France, India, Japan and Australia in blue" />
      </picture>
      <br /><code>countryColors</code>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/europe-circle-dark.svg" />
        <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/europe-circle-light.svg" height="170" alt="Europe in dots" />
      </picture>
      <br /><code>region</code>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/jpn-hexagon-dark.svg" />
        <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/jpn-hexagon-light.svg" height="170" alt="Japan in hexagons" />
      </picture>
      <br /><code>countries: ['JPN']</code>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/bra-circle-dark.svg" />
        <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/bra-circle-light.svg" height="170" alt="Brazil in dots" />
      </picture>
      <br /><code>countries: ['BRA']</code>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/ind-hexagon-dark.svg" />
        <img src="https://raw.githubusercontent.com/setkernel/dotted-world-map/main/images/ind-hexagon-light.svg" height="170" alt="India in hexagons" />
      </picture>
      <br /><code>countries: ['IND']</code>
    </td>
  </tr>
</table>

The library drew every map on this page: `scripts/render-gallery.mjs` writes them into [`images/`](https://github.com/setkernel/dotted-world-map/tree/main/images), in light and dark.

## Recipes

Each recipe is complete: paste it into a project that has the package installed. The [guides](https://dotted-world-map.com/#guides) show more, with the map each example draws.

### Plain HTML

```html
<div id="map"></div>
<script type="module">
  import { DottedMap } from 'https://cdn.jsdelivr.net/npm/dotted-world-map@2/+esm';

  const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
  document.querySelector('#map').innerHTML = svg;
</script>
```

With a build step, such as Vite, esbuild or webpack, install the package and import it by name instead: `import { DottedMap } from 'dotted-world-map';`. In the browser, [the precomputed entry](#precomputed-maps-the-without-countries-entry) is the smaller download.

### React

[`examples/react/dotted-map.tsx`](https://github.com/setkernel/dotted-world-map/blob/main/examples/react/dotted-map.tsx) is a React component in the shadcn format: one file, with this package as its one dependency. One command adds it to your project as `components/ui/dotted-map.tsx`:

```bash
npx shadcn@latest add https://dotted-world-map.com/r/dotted-map.json
```

```tsx
import { DottedMap } from '@/components/ui/dotted-map';

<DottedMap
  title="Our offices"
  className="text-neutral-300 dark:text-neutral-700"
  pins={[{ lat: 51.51, lng: -0.13, label: 'London', color: '#f97316' }]}
/>;
```

It has no hooks and no `"use client"`, so in a React Server Component the browser gets the SVG and none of the library. [`examples/react`](https://github.com/setkernel/dotted-world-map/tree/main/examples/react) has its props, an "our offices" section and a variant for client components.

Or render the SVG string yourself in a server component, the default in the Next.js App Router. The map is drawn on the server, and the library is not sent to the browser:

```jsx
import { DottedMap } from 'dotted-world-map';

export function WorldMap() {
  const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
```

A client component, which draws again when its pins change:

```jsx
'use client';

import { useMemo } from 'react';
import { DottedMap } from 'dotted-world-map';

export function PinMap({ pins }) {
  const svg = useMemo(() => {
    const map = new DottedMap({ height: 60 });
    for (const pin of pins) map.addPin(pin);
    return map.getSVG({ title: 'Our offices' });
  }, [pins]);
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
```

Keep the pins in a constant or in state, such as `const offices = [{ lat: 51.5072, lng: -0.1276 }]`, and render `<PinMap pins={offices} />`: the map is drawn again only when `pins` changes. Guide: [React](https://dotted-world-map.com/react/).

### Vue

```vue
<script setup>
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
</script>

<template>
  <div v-html="svg" />
</template>
```

For pins, a country list and themes, copy [`examples/vue/DottedMap.vue`](https://github.com/setkernel/dotted-world-map/blob/main/examples/vue/DottedMap.vue): one single-file component with the React component's props, drawn on the server in Nuxt and Vite SSR. [`examples/vue`](https://github.com/setkernel/dotted-world-map/tree/main/examples/vue) has its usage and a variant for client-only apps. Guide: [Vue and Nuxt](https://dotted-world-map.com/vue/).

### Svelte

[`examples/svelte/DottedMap.svelte`](https://github.com/setkernel/dotted-world-map/blob/main/examples/svelte/DottedMap.svelte) is a Svelte 5 component with the same props as the [React component](#react): one file to copy into `src/lib/`, with this package as its one dependency. It has no `onMount`, so SvelteKit draws the map on the server or in a prerendered page, and a class on it themes the dots:

```svelte
<DottedMap
  title="Our offices"
  class="text-neutral-300 dark:text-neutral-700"
  pins={[{ lat: 51.51, lng: -0.13, label: 'London', color: '#f97316' }]}
/>
```

[`examples/svelte`](https://github.com/setkernel/dotted-world-map/tree/main/examples/svelte) has its props and a variant for client-only apps. Or render the SVG string yourself:

```svelte
<script>
  import { DottedMap } from 'dotted-world-map';

  const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
</script>

{@html svg}
```

Guide: [Svelte](https://dotted-world-map.com/svelte/).

### Astro

```astro
---
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
---

<Fragment set:html={svg} />
```

Astro draws the map when it builds or renders the page, and the page ships no script for it. [`examples/astro/DottedMap.astro`](https://github.com/setkernel/dotted-world-map/blob/main/examples/astro/DottedMap.astro) is a component to copy, with the same props as the [React one](#react); [`examples/astro`](https://github.com/setkernel/dotted-world-map/tree/main/examples/astro) has its usage and an endpoint that serves the map as an image. Guide: [Astro](https://dotted-world-map.com/astro/).

### Next.js

The [React server component](#react) works in `app/` as it is. To serve the map as an image, add a route handler in `app/world.svg/route.js`. Next.js renders it once, at build time:

```js
import { DottedMap } from 'dotted-world-map';

export const dynamic = 'force-static';

export function GET() {
  const svg = new DottedMap({ height: 60 }).getSVG({ color: '#8c959f' });
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
}
```

Then use `<img src="/world.svg" alt="World map" />` on any page. Guide: [Next.js](https://dotted-world-map.com/nextjs/).

### Node.js: write a file

CommonJS and ES modules both work:

```js
const { writeFileSync } = require('node:fs');
const { DottedMap } = require('dotted-world-map');

const map = new DottedMap({ height: 60 });
map.addPin({ lat: 52.52, lng: 13.405 });
writeFileSync('berlin.svg', map.getSVG({ color: '#1f2328', title: 'Berlin on a world map' }));
```

### An edge function

A module worker, the format Cloudflare Workers runs. The map is drawn once, when the worker starts:

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ color: '#8c959f' });

export default {
  fetch() {
    return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
  },
};
```

Guide: [server and edge](https://dotted-world-map.com/server-and-edge/).

### Precomputed maps: the `without-countries` entry

The first map with given settings computes its grid. Compute it once, at build time:

```js
import { writeFileSync } from 'node:fs';
import { getMapJSON } from 'dotted-world-map';

writeFileSync('world.json', getMapJSON({ height: 60 }));
```

Then draw it with the `without-countries` entry, which holds no country data:

```js
import { DottedMap } from 'dotted-world-map/without-countries';
import world from './world.json' with { type: 'json' };

const svg = new DottedMap({ map: world }).getSVG({ title: 'World map' });
```

Bundled with its dependencies and this map, it is 8,025 bytes gzipped, against 46,444 bytes for the main entry. The map's settings are fixed when it is computed; pins and every `getSVG()` option still work. If the map uses `avoidOuterPins: true`, pass it to `getMapJSON` too. A map in a `projection` draws with no maths; to place pins on it, import the projection from this entry too, and only that one is bundled: `import { DottedMap, robinson } from 'dotted-world-map/without-countries'` and `new DottedMap({ map: world, projection: robinson })`.

### An `<img>` or a CSS background

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ color: '#8c959f' });
const src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
// <img src={src} alt="World map" />, or in CSS: background-image: url("…")
```

An SVG in an `<img>` or a CSS background cannot see the page's CSS, so give it a `color`. With the default, `currentColor`, it is black.

### Pins

```js
import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 60 });
map.addPin({ lat: 40.7128, lng: -74.006, data: { name: 'New York' } });
map.addPin({ lat: 35.6762, lng: 139.6503, svgOptions: { color: '#e8590c', radius: 0.6 } });
const svg = map.getSVG({ color: '#8c959f', title: 'Our offices' });
```

A pin takes the grid cell nearest to it. Without `svgOptions` it is drawn larger than a dot, in the map's colour. `getPoints()` gives back each pin with its `data`. With `avoidOuterPins: true` on the map, a pin at sea is not drawn and `addPin` returns `undefined`. Guide: [pins](https://dotted-world-map.com/pins/).

### One country

```js
import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 60, countries: ['FRA'] });
const svg = map.getSVG({ title: 'Map of France' });
```

`countries` takes ISO 3166-1 alpha-3 codes, and the map fits their bounding box. For a box of your own, pass `region: { lat: { min, max }, lng: { min, max } }` instead.

### Highlighted countries

Each country's dots are in a `<g data-country="…">`. On a map inline in a page, CSS colours them:

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ className: 'markets', title: 'Our markets' });
```

```css
.markets { color: #8c959f; }
.markets [data-country='BRA'],
.markets [data-country='IND'] { color: #e8590c; }
```

For an SVG that leaves the page, such as a file, an `<img>` or an email, `countryColors` writes the colours into it:

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({
  color: '#8c959f',
  countryColors: { BRA: '#e8590c', IND: '#e8590c' },
});
```

Guide: [highlight countries](https://dotted-world-map.com/highlight-countries/).

### Dark mode with CSS only

Put the SVG inline in the page and leave `color` out:

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ className: 'world-map', title: 'World map' });
```

```css
.world-map { color: #1f2328; }

@media (prefers-color-scheme: dark) {
  .world-map { color: #e6edf3; }
}
```

The dots are `currentColor`, so the media query recolours them: one SVG, no script. For an `<img>`, draw one file for each theme and switch between them with `<picture>`, as this README does. Guide: [dark mode](https://dotted-world-map.com/dark-mode/).

## Comparison

Measured on 2026-12-05 by `node scripts/measure.mjs`, which writes [`docs/numbers.md`](https://github.com/setkernel/dotted-world-map/blob/main/docs/numbers.md). The other rows are read from each package's published files at the version compared. A size is a minified browser bundle with every dependency inside, gzipped.

| | `dotted-world-map` | `dotted-map` | `svg-dotted-map` | `cobe` | Source |
| --- | --- | --- | --- | --- | --- |
| Version compared | `main`, unreleased 2.0 (`package.json`: 1.1.2) | 3.1.0 | 2.1.0 | 2.1.0 | `docs/numbers.md`, "Measured" |
| Runtime dependencies (installed with them) | 1 (7) | 2 (10) | 0 | 0 | `docs/numbers.md`: "runtime dependencies in package.json", "packages installed with it" |
| Bundle size, main entry | 46,444 B | 154,820 B | 14,075 B | 6,640 B | `docs/numbers.md`: "main entry bundled with its dependencies, minified: gzip bytes" |
| Bundle size, light entry with a precomputed world map | 8,025 B | 61,881 B | no such entry | no such entry | `docs/numbers.md`: "light entry with a precomputed world map at height 60, bundled: gzip bytes" |
| SVG of the world at `height: 60`, each at its defaults, gzipped | 10,350 B, 3,085 dots | 6,603 B, 2,659 dots | makes no SVG | makes no SVG | `docs/numbers.md`: "SVG, world, height 60, circles" rows |
| Output | SVG string; points with `getPoints()` | SVG string; points with `getPoints()` | an array of points that you draw | a WebGL globe on a `<canvas>` | ours: `index.d.ts`; dotted-map: `dist/without-countries.d.mts`; svg-dotted-map: `createMap` in `dist/index.d.mts`; cobe: `createGlobe` in `dist/index.d.ts` |
| Works without client JavaScript | yes | yes | yes, if you draw the points into SVG on the server | no: it draws in the browser | the same files |
| Shapes | circle, hexagon | circle, hexagon | none: you draw each point | dots on a globe | ours: `Shape` in `without-countries.d.ts`; dotted-map: `SvgSettings` in `dist/types-F6gvGCSl.d.mts`; svg-dotted-map: `dist/index.d.mts`; cobe: `dist/index.d.ts` |
| Country maps | yes, `countries` | yes, `countries` | yes, `countries` | no | `countries` in `index.d.ts`, `dist/types-F6gvGCSl.d.mts` and `dist/index.d.mts`; no such option in cobe's `COBEOptions` |
| Projections | Web Mercator by default; the ten of dotted-map, by the same names | Mercator, equirectangular, Robinson, Equal Earth, Mollweide, Miller, sinusoidal, orthographic, Gall–Peters, Van der Grinten | Web Mercator | a globe; `flatten` unrolls it into a flat map | ours: `ProjectionName` in `index.d.ts`; dotted-map: `ProjectionName` in `dist/types-F6gvGCSl.d.mts`; svg-dotted-map: the projection in `dist/index.mjs`; cobe: `flatten` in `dist/index.d.ts` |
| Accessible output | `title` and `description` give `role="img"`, `aria-label`, `<title>` and `<desc>`; with no title, `aria-hidden="true"` | no role, label or title | you write the markup | a `<canvas>`, with no text | ours: `SvgSettings` in `without-countries.d.ts`; dotted-map: `getSVG` in `dist/without-countries.mjs`; svg-dotted-map: `createMap` in `dist/index.d.mts`; cobe: `dist/index.d.ts` |
| Theming with `currentColor` | the default `color`; `className` and `data-country` for page CSS | no: the default `fill` is `current`, which is not a colour, so browsers draw black | you write the markup | no: colours are RGB arrays, such as `baseColor` | ours: `getSVG` in `without-countries.d.ts`; dotted-map: `getSVG` in `dist/without-countries.mjs`; svg-dotted-map: `createMap` in `dist/index.d.mts`; cobe: `COBEOptions` in `dist/index.d.ts` |
| TypeScript types | yes | yes | yes | yes | `docs/numbers.md`: "types ship" |
| Licence | MIT | MIT | MIT in `LICENSE`, not set in `package.json` | MIT | `docs/numbers.md`: "licence field"; svg-dotted-map's `LICENSE` |

Pick dotted-map for a smaller gzipped SVG, svg-dotted-map to draw the points yourself with no dependencies, cobe for a spinning globe in the browser, and this package for an SVG of dots or hexagons that page CSS and screen readers can work with. The [comparison page](https://dotted-world-map.com/compare/) has every measured row.

Coming from svg-dotted-map, or Magic UI's Dotted Map? `import { createMap } from 'dotted-world-map/svg-dotted-map'` has the same `createMap`, so only the import changes: [Migrating from `svg-dotted-map`](https://github.com/setkernel/dotted-world-map/blob/main/docs/migrating-from-svg-dotted-map.md) says what differs.

## FAQ

### How do I make a dotted world map in React?

Render the SVG string from `getSVG()` with `dangerouslySetInnerHTML`; in a React Server Component the map is drawn on the server and the browser gets only markup.

```jsx
import { DottedMap } from 'dotted-world-map';

export function WorldMap() {
  const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
```

The [React recipe](#react) has a client component too.

### How do I add a pin at a latitude and longitude?

Call `map.addPin({ lat, lng })` before `getSVG()`, and the pin is drawn on the grid cell nearest to that point.

```js
import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 60 });
map.addPin({ lat: 48.8566, lng: 2.3522, svgOptions: { color: '#e8590c' } });
const svg = map.getSVG({ title: 'Paris on a world map' });
```

### How do I show only one country?

Pass its ISO 3166-1 alpha-3 code in `countries`, and the map draws that country alone, fitted to its bounding box.

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60, countries: ['JPN'] }).getSVG({ title: 'Map of Japan' });
```

### How do I make a hexagon map?

Pass `shape: 'hexagon'` to `getSVG()`; at `radius: 0.5` the hexagons tile edge to edge on the default grid.

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ shape: 'hexagon', radius: 0.5 });
```

### How do I make it follow dark mode?

Leave `color` at its default, `currentColor`, put the SVG inline in the page, and change the text colour in a `prefers-color-scheme: dark` media query.

```css
.world-map { color: #1f2328; }

@media (prefers-color-scheme: dark) {
  .world-map { color: #e6edf3; }
}
```

The [dark mode recipe](#dark-mode-with-css-only) has the JavaScript.

### Can I render it on the server or at the edge?

Yes: the library uses no DOM, no canvas and no Node.js module, so `getSVG()` returns the same SVG string in Node.js, in an edge function and in the browser.

```js
import { DottedMap } from 'dotted-world-map';

export default {
  fetch() {
    const svg = new DottedMap({ height: 60 }).getSVG({ color: '#8c959f' });
    return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
  },
};
```

### Does it need JavaScript in the browser?

No: draw the map on the server or at build time, and the browser gets plain SVG markup with no script.

```js
import { writeFileSync } from 'node:fs';
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map' });
writeFileSync('index.html', `<!doctype html><title>World map</title>${svg}`);
```

### How big is it?

The main entry with its dependencies is 46,444 bytes gzipped in a browser bundle, and the `without-countries` entry with a precomputed world map is 8,025 bytes.

The SVG of the world at `height: 60` is 120,218 bytes, or 10,350 gzipped. Every size comes from [`docs/numbers.md`](https://github.com/setkernel/dotted-world-map/blob/main/docs/numbers.md), which this command writes in a clone of the repository:

```sh
npm run build && node scripts/measure.mjs
```

### Can I use it in an `<img>` or as a CSS background?

Yes: give it a `color`, because an SVG in an `<img>` or a CSS background cannot see the page's CSS, then use the file or a data URL.

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ color: '#8c959f' });
const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
// element.style.backgroundImage = url;
```

### Is the map accessible to screen readers?

Yes, when you give it a `title`: the SVG then has `role="img"`, an `aria-label` and a `<title>`, and without one it has `aria-hidden="true"`, so a screen reader skips it.

```js
import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ title: 'World map', description: 'Every country, in dots' });
// <svg … role="img" aria-label="World map"><title>World map</title><desc>Every country, in dots</desc>…
```

### Which map projections does it support?

Web Mercator by default, and the ten projections of dotted-map 3.x with the `projection` setting, by the same names: `mercator`, `equirectangular`, `robinson`, `equalEarth`, `mollweide`, `miller`, `sinusoidal`, `orthographic`, `gallPeters` and `vanDerGrinten`. `center.lng` sets the central meridian, and `center.lat` the latitude the orthographic globe is seen from. `region` crops any of them to a box of latitude and longitude.

```js
import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 60, projection: { name: 'robinson' } });
const svg = map.getSVG({ title: 'World map in the Robinson projection' });
```

The [projections guide](https://dotted-world-map.com/projections/) draws each one, and the [API reference](https://github.com/setkernel/dotted-world-map/blob/main/docs/api.md#projections) says how they compare with dotted-map's.

### How is it different from dotted-map?

This one has its projections built in instead of proj4, an SVG that page CSS and screen readers can work with, a type argument for pin `data` and a smaller precomputed map; dotted-map has a smaller gzipped SVG. Both have the same ten projections.

```js
// was: import DottedMap from 'dotted-map';
import { DottedMap } from 'dotted-world-map';

// dotted-map's defaults: the vertical grid, and dots that touch
const svg = new DottedMap({ height: 60, grid: 'vertical' }).getSVG({ radius: 0.5 });
```

The defaults differ: [Migrating from `dotted-map`](https://github.com/setkernel/dotted-world-map/blob/main/docs/migrating-from-dotted-map.md) says what looks different, what throws now and what to type, and the [comparison](#comparison) has the numbers.

## API

| Call | Returns | What it does |
| --- | --- | --- |
| `new DottedMap({ height, width, countries, region, grid, projection, avoidOuterPins })` | a map | Builds the grid of dots, or reads it from the cache. Give `height` or `width`. |
| `map.addPin({ lat, lng, data, svgOptions })` | the pin's point, or `undefined` | Puts a pin on the grid cell nearest to `lat` and `lng`. |
| `map.getPin({ lat, lng })` | a point, or `undefined` | The point a pin there would take, without adding it. |
| `map.getPoints()` | `(GridDot \| Point)[]` | Every dot of the grid, and every pin. |
| `map.getSVG({ shape, radius, color, backgroundColor, countryColors, className, title, description })` | a string | The map as SVG. Every option can be left out. |
| `getMapJSON(settings)` | a string | A precomputed map, for `new DottedMap({ map })` from the `without-countries` entry. |
| `clearCache()` | nothing | Empties the cache of computed grids. |

The map's options:

| Option | Default | What it is |
| --- | --- | --- |
| `height`, `width` | one is required | The size of the grid: `height` is the number of rows. |
| `countries` | the world | ISO 3166-1 alpha-3 codes, such as `['FRA']`: the grid fits them. |
| `region` | the world from 56° S to 71° N | `{ lat: { min, max }, lng: { min, max } }`, in degrees. |
| `grid` | `'diagonal'` | `'diagonal'` or `'vertical'`, the layout of the dots. |
| `projection` | none: Web Mercator | `{ name, center }`, as in dotted-map 3.x. `name` is `'mercator'`, `'equirectangular'`, `'robinson'`, `'equalEarth'`, `'mollweide'`, `'miller'`, `'sinusoidal'`, `'orthographic'`, `'gallPeters'` or `'vanDerGrinten'`; `center` is `{ lat, lng }` in degrees, `0, 0` by default. See [Projections](https://github.com/setkernel/dotted-world-map/blob/main/docs/api.md#projections). |
| `avoidOuterPins` | `false` | `addPin` and `getPin` return `undefined` for a place outside the countries. |

Types ship with the package: `import type { Pin, Point, SvgSettings } from 'dotted-world-map'`. Every option, its default and its errors are in the [API reference](https://github.com/setkernel/dotted-world-map/blob/main/docs/api.md). Coming from 1.x, read [Migrating from 1.x to 2.0](https://github.com/setkernel/dotted-world-map/blob/main/docs/api.md#migrating-from-1x-to-20).

## Credits and licence

Country outlines from [world.geo.json](https://github.com/johan/world.geo.json); MIT licence ([LICENSE](https://github.com/setkernel/dotted-world-map/blob/main/LICENSE)).
