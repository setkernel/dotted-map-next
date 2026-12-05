import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({
  height: 30,
  // The globe's horizon: 90° east and west of the centre, and the poles.
  region: { lat: { min: -90, max: 90 }, lng: { min: -70, max: 110 } },
  projection: { name: 'orthographic', center: { lat: 0, lng: 20 } },
});
map.addPin({ lat: 6.5244, lng: 3.3792 }); // Lagos
map.addPin({ lat: 35.6762, lng: 139.6503 }); // Tokyo: undefined, out of sight
const svg = map.getSVG({ title: 'The globe, centred on Africa' });
