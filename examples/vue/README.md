# Dotted map for Vue and Nuxt

[`DottedMap.vue`](DottedMap.vue) is one file: a Vue 3 component (`<script setup lang="ts">`) that draws the world, or the countries you name, in dots or hexagons, with pins. Copy it into your project, for example as `components/DottedMap.vue`, and install its one dependency:

```bash
npm install @setkernel/dotted-map-next@^2
```

## Usage

```vue
<script setup lang="ts">
import DottedMap, { type DottedMapPin } from '~/components/DottedMap.vue';

const offices: DottedMapPin[] = [
  { lat: 40.71, lng: -74.01, label: 'New York' },
  { lat: 51.51, lng: -0.13, label: 'London' },
  { lat: 1.35, lng: 103.82, label: 'Singapore', color: '#f97316' },
  { lat: -33.87, lng: 151.21, label: 'Sydney' },
];
</script>

<template>
  <DottedMap title="Map of our offices" class="text-neutral-300 dark:text-neutral-700" :pins="offices" />
</template>
```

The dots are in the text colour (`currentColor`), so a class themes the map, light and dark, with no JavaScript. A screen reader reads "Map of our offices", then "New York, London, Singapore, Sydney".

## Props

The same props as the [React component](../react/README.md#props), with `class` for React's `className`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `pins` | `{ lat, lng, color?, label? }[]` | none | Each pin is drawn on the dot nearest to it, twice the size of a dot. `color` is a CSS colour; without it the pin is in the dots' colour. `label` is the pin's name, read after the `title`. |
| `countries` | `string[]` | the world | ISO 3166-1 alpha-3 codes, such as `['FRA', 'DEU']`. The map fits them. |
| `height` | `number` | `60` | The number of rows of dots: more is finer, and a bigger SVG. |
| `shape` | `'circle' \| 'hexagon'` | `'circle'` | The shape of each dot. |
| `title` | `string` | none | The map's name. Without it the SVG is decoration, hidden from screen readers. |
| `class` | a Vue class: string, array or object | none | The class of the `<svg>`, not of the wrapper: its size, and the dots' colour as a text colour. Other attributes go on the wrapper `<div>`. |
| `highlight` | `Record<string, string>` | none | A colour for the dots of each country listed, by its code: `{ FRA: '#2563eb' }`. |

The map is a `computed`: it is drawn again only when a prop changes, so keep `pins` in a constant, a `ref` or a `computed` rather than a new array literal in the template. The pins are in `<g data-pin="">` and the dots of each country in `<g data-country="FRA">`, so page CSS can colour either.

## On the server

The component has no `onMounted` and reads no `window`. In Nuxt, and in any Vite SSR app, the map is drawn on the server: the page's HTML holds the whole `<svg>` before any JavaScript runs. It is rendered with `v-html`; the library escapes every string it writes into the SVG (the title, the labels, the class and the colours), so `v-html` gets the library's markup, never raw caller text.

## In a client-only app

In a single-page app with no server rendering, the library would go to the browser with the map, about 43 KB gzipped with the country outlines. Make the grid once at build time instead, and draw it with the `without-countries` entry: about 7.5 KB gzipped for that entry and the world grid at `height: 60` together.

```js
// scripts/world-map.mjs: run once at build time
import { writeFileSync } from 'node:fs';
import { getMapJSON } from '@setkernel/dotted-map-next';

writeFileSync('src/world-map.json', getMapJSON({ height: 60 }));
```

Then make a copy of `DottedMap.vue`, say `PrecomputedDottedMap.vue`, that takes the grid as a `map` prop in place of `countries` and `height`:

```diff
-import { DottedMap } from '@setkernel/dotted-map-next';
-import type { Shape } from '@setkernel/dotted-map-next';
+import { DottedMap } from '@setkernel/dotted-map-next/without-countries';
+import type { MapData, Shape } from '@setkernel/dotted-map-next/without-countries';
 …
-    countries?: string[];
-    height?: number;
+    map: MapData;
 …
-  { pins: () => [], height: 60 },
+  { pins: () => [] },
 …
-  const map = new DottedMap({ height: props.height, countries: props.countries });
+  const map = new DottedMap({ map: props.map });
```

```vue
<script setup lang="ts">
import type { MapData } from '@setkernel/dotted-map-next/without-countries';
import PrecomputedDottedMap from './PrecomputedDottedMap.vue';
import world from './world-map.json';
</script>

<template>
  <PrecomputedDottedMap :map="world as MapData" title="The world" />
</template>
```

`highlight` still works on a precomputed grid: `getMapJSON` keeps the countries of each dot.
