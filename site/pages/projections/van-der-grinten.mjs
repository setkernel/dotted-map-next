import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({
  height: 30,
  // The whole world, poles included: Van der Grinten draws it in a circle.
  region: { lat: { min: -90, max: 90 }, lng: { min: -180, max: 180 } },
  projection: { name: 'vanDerGrinten' },
});
const svg = map.getSVG({
  title: 'The world in the Van der Grinten projection',
});
