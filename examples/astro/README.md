# Dotted map for Astro

[`DottedMap.astro`](DottedMap.astro) is one file: an Astro component that draws the world, or the countries you name, in dots or hexagons, with pins. Copy it into `src/components/` and run `npm install @setkernel/dotted-map-next@^2`, its one dependency besides Astro.

Astro runs the component's frontmatter when it builds or renders the page, so the page gets the SVG inline and no JavaScript for the map: no client directive, no `<script>`.

## Our offices

```astro
---
import DottedMap from '../components/DottedMap.astro';
---

<DottedMap
  title="Map of our offices"
  class="text-neutral-300 dark:text-neutral-700"
  pins={[
    { lat: 40.71, lng: -74.01, label: 'New York' },
    { lat: 51.51, lng: -0.13, label: 'London' },
    { lat: 1.35, lng: 103.82, label: 'Singapore' },
    { lat: -33.87, lng: 151.21, label: 'Sydney', color: '#f97316' },
  ]}
/>
```

The dots are in `currentColor`, so the class themes them, light and dark, with CSS alone, and the Sydney pin is orange in both. A screen reader reads "Map of our offices", then "New York, London, Singapore, Sydney".

Without Tailwind, style the class in a global stylesheet or a `<style is:global>`: the `<svg>` comes from `set:html`, which Astro's scoped styles do not reach.

```css
.offices { color: #d0d7de; }
@media (prefers-color-scheme: dark) { .offices { color: #424a53; } }
```

## Props

The same props as the [React component](../react/README.md#props): `pins` (`{ lat, lng, color?, label? }[]`), `countries`, `height` (default `60`), `shape` (`'circle'` or `'hexagon'`), `title`, `class` (the class of the `<svg>`) and `highlight` (`{ FRA: '#2563eb' }`). The pins are in `<g data-pin="">` and the dots of each country in `<g data-country="FRA">`, so CSS can colour either. A value the library cannot draw throws its error when the page is built.

## The map as an image: an endpoint

To serve the map as a file, for an `<img>` or a social image, add `src/pages/map.svg.ts`:

```ts
import type { APIRoute } from 'astro';
import { DottedMap } from '@setkernel/dotted-map-next';

export const GET: APIRoute = () => {
  const map = new DottedMap({ height: 60 });
  map.addPin({ lat: 51.51, lng: -0.13, svgOptions: { color: '#f97316' } });
  // An <img> does not inherit the page's colour, so the dots get one here.
  const svg = map.getSVG({ color: '#8c959f', title: 'World map' });
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
};
```

In a static build Astro writes it once, as `dist/map.svg`; with an adapter and `export const prerender = false` it is drawn on each request. Use it as `<img src="/map.svg" alt="World map" />`.
