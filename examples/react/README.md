# Dotted map for React

[`dotted-map.tsx`](dotted-map.tsx) is one file: a React component that draws the world, or the countries you name, in dots or hexagons, with pins. It comes in the shadcn format, so one command puts it in your project, and from then on it is your code to change:

```bash
npx shadcn@latest add https://dotted-world-map.com/r/dotted-map.json
```

The command writes `components/ui/dotted-map.tsx` and installs `@setkernel/dotted-map-next` 2.x, the component's one dependency. Without the shadcn CLI, copy `dotted-map.tsx` into your project and run `npm install @setkernel/dotted-map-next@^2`.

## Our offices

```tsx
import { DottedMap } from '@/components/ui/dotted-map';

export function Offices() {
  return (
    <section className="mx-auto max-w-3xl py-16">
      <h2 className="text-2xl font-semibold">Our offices</h2>
      <DottedMap
        title="Map of our offices"
        className="mt-8 text-neutral-300 dark:text-neutral-700 [&_[data-pin]]:text-orange-500"
        pins={[
          { lat: 40.71, lng: -74.01, label: 'New York' },
          { lat: 51.51, lng: -0.13, label: 'London' },
          { lat: 1.35, lng: 103.82, label: 'Singapore' },
          { lat: -33.87, lng: 151.21, label: 'Sydney' },
        ]}
      />
    </section>
  );
}
```

The dots are in the text colour, so the light and the dark theme come from two classes and no JavaScript, and the pins are orange in both. A screen reader reads "Map of our offices", then "New York, London, Singapore, Sydney".

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `pins` | `{ lat, lng, color?, label? }[]` | none | Each pin is drawn on the dot nearest to it, twice the size of a dot. `color` is a CSS colour, such as `'#f97316'` or `'var(--primary)'`; without it the pin is in the dots' colour. `label` is the pin's name: with `title`, a screen reader reads the names after the title. |
| `countries` | `string[]` | the world | ISO 3166-1 alpha-3 codes, such as `['FRA', 'DEU']`. The map fits them. |
| `height` | `number` | `60` | The number of rows of dots: more is finer, and a bigger SVG. |
| `shape` | `'circle' \| 'hexagon'` | `'circle'` | The shape of each dot. |
| `title` | `string` | none | The map's name. With it the SVG is an image with that name (`role="img"`, `aria-label` and `<title>`); without it the SVG is decoration, hidden from screen readers (`aria-hidden="true"`). |
| `className` | `string` | none | The class of the `<svg>`: its size, and the dots' colour as a text colour. |
| `highlight` | `Record<string, string>` | none | A colour for the dots of each country listed, by its code: `{ FRA: '#2563eb', DEU: '#2563eb' }`. |

The props go to the library, whose [README](../../README.md) has every option. A value that cannot be drawn, such as a colour that is not CSS or a country code that does not exist, throws the library's error, which names the library's option: `svgOptions.color` for a pin's `color`, `countryColors.FRA` for a colour of `highlight`.

## Theming with CSS

The SVG is inline in the page, so CSS reaches every part of it:

- The dots are drawn in `currentColor`: `text-neutral-300 dark:text-neutral-700`.
- The pins are in `<g data-pin="">`: `[&_[data-pin]]:text-orange-500`, or a `color` for each pin.
- The dots of each country are in `<g data-country="FRA">`: `[&_[data-country=FRA]]:text-blue-600`. `highlight` writes the colour into the SVG instead, and a CSS rule on the group wins over it.

## On the server, and in a client component

`DottedMap` has no hooks and no `"use client"`. In a React Server Component, such as a page of the Next.js App Router, it runs on the server or at build time: the browser gets the SVG and none of the library.

In a client component the library would go to the browser with the map, about 43 KB gzipped with the country outlines. There, use `PrecomputedDottedMap`, the second export of the same file. It draws a grid made at build time with the library's `without-countries` entry: about 7.5 KB gzipped for that entry and the world grid at `height: 60` together. A production build leaves out `DottedMap` and the main entry when nothing imports them.

```js
// scripts/world-map.mjs: run once at build time
import { writeFileSync } from 'node:fs';
import { getMapJSON } from '@setkernel/dotted-map-next';

writeFileSync('components/world-map.json', getMapJSON({ height: 60 }));
```

```tsx
'use client';
import type { MapData } from '@setkernel/dotted-map-next/without-countries';
import { PrecomputedDottedMap } from '@/components/ui/dotted-map';
import world from '@/components/world-map.json';

export function ClientMap() {
  return <PrecomputedDottedMap map={world as MapData} title="The world" />;
}
```

## An animated arc

An arc that draws itself from one pin to another needs no animation library: the end of `dotted-map.tsx` has a CSS-only snippet. It is not part of the component.

## Where the registry file comes from

`https://dotted-world-map.com/r/dotted-map.json` is built from `dotted-map.tsx` by the site build (`npm run build && npm run site`, in `scripts/build-site.mjs`), so the file that the command installs is the file in this folder.
