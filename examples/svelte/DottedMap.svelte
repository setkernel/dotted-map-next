<!--
  Dotted map: the world, or the countries you name, drawn in dots or hexagons
  as an inline SVG, with pins. A copy-paste component for Svelte 5 and
  SvelteKit that needs @setkernel/dotted-map-next 2.x and nothing else.

  Copy this file into your project, for one as src/lib/DottedMap.svelte, and
  run `npm install @setkernel/dotted-map-next@^2`. Usage and options:
  https://github.com/setkernel/dotted-map-next/tree/main/examples/svelte

  It has no onMount and no `window`, so SvelteKit draws the map on the server,
  or at build time in a prerendered page, and the HTML holds the whole <svg>.
  The SVG is inline, so CSS themes it: the dots are in the text colour
  (currentColor), and the class goes on the <svg>,

    <DottedMap class="text-neutral-300 dark:text-neutral-700" />

  and the dots of each country are in a <g data-country="FRA">.
-->
<script module lang="ts">
  import type { Shape } from '@setkernel/dotted-map-next';

  export type DottedMapPin = {
    lat: number;
    lng: number;
    /** A CSS colour, such as '#f97316' or 'var(--primary)'. Default: the dots' colour. */
    color?: string;
    /** The pin's name. With the map's `title`, screen readers read the names after it. */
    label?: string;
  };

  export type DottedMapProps = {
    pins?: DottedMapPin[];
    /** ISO 3166-1 alpha-3 codes, such as ['FRA', 'DEU']: the map fits them. Default: the world. */
    countries?: string[];
    /** The number of rows of dots: more is finer. Default: 60. */
    height?: number;
    /** 'circle' (the default) or 'hexagon'. */
    shape?: Shape;
    /** The map's name for screen readers. Without it the map is decoration, hidden from them. */
    title?: string;
    /** The class of the <svg>: size it here, and colour the dots with a text colour. */
    class?: string;
    /** A colour for the dots of each country listed, by ISO 3166-1 alpha-3 code: { FRA: '#2563eb' }. */
    highlight?: Record<string, string>;
  };
</script>

<script lang="ts">
  import { DottedMap } from '@setkernel/dotted-map-next';

  let {
    pins = [],
    countries,
    height = 60,
    shape,
    title,
    class: className,
    highlight,
  }: DottedMapProps = $props();

  // Drawn again only when a prop it reads changes.
  const svg = $derived.by(() => {
    const map = new DottedMap({ height, countries });
    for (const { lat, lng, color } of pins) {
      map.addPin({ lat, lng, svgOptions: { color } });
    }
    return map.getSVG({
      shape,
      title,
      description: pins.flatMap(({ label }) => (label ? [label] : [])).join(', '),
      className,
      countryColors: highlight,
    });
  });
</script>

<!-- The library escapes every string it writes into the SVG, so {@html} is safe here. -->
{@html svg}
