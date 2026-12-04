<script setup lang="ts">
// Dotted map: the world, or the countries you name, drawn in dots or hexagons
// as an inline SVG, with pins. A copy-paste component for Vue 3.3+ and Nuxt 3+
// that needs @setkernel/dotted-map-next 2.x and nothing else: copy this file
// into your project and run `npm install @setkernel/dotted-map-next@^2`.
// Usage and options:
// https://github.com/setkernel/dotted-map-next/tree/main/examples/vue
//
// It has no onMounted and no window, so Nuxt and Vite SSR draw the map on the
// server, and the page's HTML holds the whole <svg>. The SVG is inline, so CSS
// themes it: the dots are in the text colour,
//
//   <DottedMap class="text-neutral-300 dark:text-neutral-700" />
//
// and the dots of each country are in a <g data-country="FRA">, so the rule
// `[data-country='FRA'] { color: #2563eb }` colours France with no JavaScript.
import { computed, normalizeClass } from 'vue';
import type { HTMLAttributes } from 'vue';
import { DottedMap } from '@setkernel/dotted-map-next';
import type { Shape } from '@setkernel/dotted-map-next';

export type DottedMapPin = {
  lat: number;
  lng: number;
  /** A CSS colour, such as '#f97316' or 'var(--primary)'. Default: the dots' colour. */
  color?: string;
  /** The pin's name. With the map's `title`, screen readers read the names after it. */
  label?: string;
};

const props = withDefaults(
  defineProps<{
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
    class?: HTMLAttributes['class'];
    /** A colour for the dots of each country listed, by ISO 3166-1 alpha-3 code: { FRA: '#2563eb' }. */
    highlight?: Record<string, string>;
  }>(),
  { pins: () => [], height: 60 },
);

// Drawn again only when a prop changes. A component is a function of its
// props, so a new array of pins on each render draws the map each time: keep
// the pins in a constant, a ref or a computed.
const svg = computed(() => {
  const map = new DottedMap({ height: props.height, countries: props.countries });
  for (const { lat, lng, color } of props.pins) {
    map.addPin({ lat, lng, svgOptions: { color } });
  }
  return map.getSVG({
    shape: props.shape,
    title: props.title,
    description: props.pins.flatMap(({ label }) => (label ? [label] : [])).join(', '),
    className: normalizeClass(props.class),
    countryColors: props.highlight,
  });
});
</script>

<template>
  <!-- The library escapes every string it writes into the SVG (title, labels,
       class and colours), so v-html gets markup the library made, not the
       caller's text. -->
  <div v-html="svg" />
</template>
