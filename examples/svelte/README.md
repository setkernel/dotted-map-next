# Dotted map for Svelte

[`DottedMap.svelte`](DottedMap.svelte) is one file: a Svelte 5 component that draws the world, or the countries you name, in dots or hexagons, with pins. Copy it into your project, for one as `src/lib/DottedMap.svelte`, and run `npm install @setkernel/dotted-map-next@^2`, its one dependency besides Svelte. From then on it is your code to change.

## Usage

```svelte
<script lang="ts">
  import DottedMap from '#lib/DottedMap.svelte'; // SvelteKit 2: '$lib/DottedMap.svelte'
  const offices = [
    { lat: 40.71, lng: -74.01, label: 'New York' },
    { lat: 51.51, lng: -0.13, label: 'London' },
    { lat: 1.35, lng: 103.82, label: 'Singapore' },
    { lat: -33.87, lng: 151.21, label: 'Sydney' },
  ];
</script>

<DottedMap
  title="Map of our offices"
  class="text-neutral-300 dark:text-neutral-700 [&_[data-pin]]:text-orange-500"
  pins={offices}
/>
```

The dots are drawn in `currentColor` and `class` goes on the `<svg>`, so the class themes the map: here the Tailwind classes give a light and a dark theme with no JavaScript, and orange pins in both. Without Tailwind, set `color` on the class in your CSS (`:global(svg.offices) { color: #d4d4d4 }`). The pins are in `<g data-pin="">` and the dots of each country in `<g data-country="FRA">`, for CSS to reach. A screen reader reads "Map of our offices", then "New York, London, Singapore, Sydney".

## Props

The same as the [React component](../react/README.md#props): `pins` (`{ lat, lng, color?, label? }[]`), `countries` (ISO 3166-1 alpha-3 codes; default the world), `height` (rows of dots; default `60`), `shape` (`'circle'` or `'hexagon'`), `title` (the map's name for screen readers; without it the map is hidden from them), `class` (the class of the `<svg>`) and `highlight` (a colour for each country listed: `{ FRA: '#2563eb' }`). The map is `$derived` from them, so it is drawn again when one changes.

## On the server

The component has no `onMount` and does not touch `window`, so SvelteKit draws the map on the server, or at build time in a prerendered page (`export const prerender = true`): the HTML holds the whole `<svg>` before any JavaScript runs. When the page needs no JavaScript at all, `export const csr = false` in its `+page.ts` keeps the library out of the browser too.

## In a client-only app: the precomputed `without-countries` entry

In the browser the main entry weighs about 43 KB gzipped with the country outlines. A client-only app, such as Svelte with Vite or a SvelteKit page with `export const ssr = false`, can draw a grid made once at build time instead, with the `without-countries` entry: about 7.5 KB gzipped for that entry and the world grid at `height: 60` together.

```js
// scripts/world-map.mjs: run once at build time
import { writeFileSync } from 'node:fs';
import { getMapJSON } from '@setkernel/dotted-map-next';

writeFileSync('src/lib/world-map.json', getMapJSON({ height: 60 }));
```

Then, in your copy of `DottedMap.svelte`, import from the `without-countries` entry and take the grid as a `map` prop in place of `countries` and `height`:

```svelte
<script lang="ts">
  import { DottedMap } from '@setkernel/dotted-map-next/without-countries';
  import type { MapData } from '@setkernel/dotted-map-next/without-countries';

  let { map, pins = [], shape, title, class: className, highlight }:
    Omit<DottedMapProps, 'countries' | 'height'> & { map: MapData } = $props();

  const svg = $derived.by(() => {
    const dotted = new DottedMap({ map });
    // …the rest as before
  });
</script>
```

and pass the grid: `import world from '#lib/world-map.json'`, then `<DottedMap map={world as MapData} pins={offices} />`. The map's settings, such as `height` and `countries`, are fixed when the grid is made; pins and every other prop still work.
