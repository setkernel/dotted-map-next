import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 40, countries: ['AUS'] });
const svg = map.getSVG({
  shape: 'hexagon',
  radius: 0.5,
  title: 'Australia in hexagons',
});
