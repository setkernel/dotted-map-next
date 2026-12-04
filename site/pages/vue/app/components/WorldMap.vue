<script setup>
// <run>
import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
map.addPin({ lat: 52.52, lng: 13.405 });
const svg = map.getSVG({ title: 'Berlin on a world map' });
// </run>
</script>

<template>
  <div v-html="svg" />
</template>
