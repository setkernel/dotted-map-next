import { DottedMap as WorldMap } from '@setkernel/dotted-map-next';
import { DottedMap as GridMap } from '@setkernel/dotted-map-next/without-countries';
import type {
  DottedMapInstance,
  MapData,
  Shape,
} from '@setkernel/dotted-map-next/without-countries';

// Dotted map: the world, or the countries you name, drawn in dots or hexagons
// as an inline SVG, with pins. A copy-paste component for React that needs
// @setkernel/dotted-map-next 2.x and nothing else.
//
//   npx shadcn@latest add https://dotted-world-map.com/r/dotted-map.json
//
// Or copy this file into your project and run
// `npm install @setkernel/dotted-map-next@^2`. Usage and options:
// https://github.com/setkernel/dotted-map-next/tree/main/examples/react
//
// It has no hooks and no "use client". In a React Server Component (the
// Next.js App Router, for one) the map is drawn on the server or at build
// time, and the browser gets the SVG and no map code. The SVG is inline, so
// CSS themes it: the dots are in the text colour,
//
//   <DottedMap className="text-neutral-300 dark:text-neutral-700" />
//
// and the dots of each country are in a <g data-country="FRA">, so the class
// `[&_[data-country=FRA]]:text-blue-600` colours France with no JavaScript.
// (The comment is below the imports because the shadcn CLI drops comments
// that come before the first line of code.)

export type DottedMapPin = {
  lat: number;
  lng: number;
  /** A CSS colour, such as '#f97316' or 'var(--primary)'. Default: the dots' colour. */
  color?: string;
  /** The pin's name. With the map's `title`, screen readers read the names after it. */
  label?: string;
};

type DrawProps = {
  pins?: DottedMapPin[];
  /** 'circle' (the default) or 'hexagon'. */
  shape?: Shape;
  /** The map's name for screen readers. Without it the map is decoration, hidden from them. */
  title?: string;
  /** The class of the <svg>: size it here, and colour the dots with a text colour. */
  className?: string;
  /** A colour for the dots of each country listed, by ISO 3166-1 alpha-3 code: { FRA: '#2563eb' }. */
  highlight?: Record<string, string>;
};

export type DottedMapProps = DrawProps & {
  /** ISO 3166-1 alpha-3 codes, such as ['FRA', 'DEU']: the map fits them. Default: the world. */
  countries?: string[];
  /** The number of rows of dots: more is finer. Default: 60. */
  height?: number;
};

export type PrecomputedDottedMapProps = DrawProps & {
  /** A precomputed grid: `JSON.parse(getMapJSON({ height: 60 }))`, made at build time. */
  map: MapData;
};

function draw(
  map: DottedMapInstance,
  { pins = [], shape, title, className, highlight }: DrawProps,
) {
  for (const { lat, lng, color } of pins) {
    map.addPin({ lat, lng, svgOptions: { color } });
  }
  const svg = map.getSVG({
    shape,
    title,
    description: pins.flatMap(({ label }) => (label ? [label] : [])).join(', '),
    className,
    countryColors: highlight,
  });
  // The library escapes every string it writes into the SVG.
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** The world, or the `countries` given, drawn in dots or hexagons. */
export function DottedMap({
  countries,
  height = 60,
  ...props
}: DottedMapProps) {
  return draw(new WorldMap({ height, countries }), props);
}

/**
 * The same map from a precomputed grid, for a client component whose bundle
 * must stay small: it uses only the `without-countries` entry, with no country
 * outlines. A production build leaves out `DottedMap` and the main entry when
 * nothing imports them. Make the grid once, at build time:
 * `writeFileSync('world.json', getMapJSON({ height: 60 }))`, then
 * `import world from './world.json'` and
 * `<PrecomputedDottedMap map={world as MapData} pins={…} />`.
 */
export function PrecomputedDottedMap({
  map,
  ...props
}: PrecomputedDottedMapProps) {
  return draw(new GridMap({ map }), props);
}

// Optional, not part of the component: an animated arc between two pins, in
// CSS only. The SVG's units are grid cells, and `addPin` returns the point of
// a pin in them, so a path from one point to the other can go in the SVG:
//
//   const map = new WorldMap({ height: 60 });
//   const a = map.addPin({ lat: 51.51, lng: -0.13 })!; // London
//   const b = map.addPin({ lat: 40.71, lng: -74.01 })!; // New York
//   const top = Math.min(a.y, b.y) - Math.abs(a.x - b.x) / 4;
//   const arc = `<path class="arc" d="M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${top} ${b.x} ${b.y}" fill="none" stroke="currentColor" stroke-width="0.25" pathLength="1"/>`;
//   const svg = map.getSVG({ title: 'London to New York' }).replace(/<\/svg>$/, `${arc}</svg>`);
//
//   .arc { stroke-dasharray: 1; stroke-dashoffset: 1; animation: arc 2s ease-out forwards; }
//   @keyframes arc { to { stroke-dashoffset: 0; } }
//   @media (prefers-reduced-motion: reduce) { .arc { animation: none; stroke-dashoffset: 0; } }
