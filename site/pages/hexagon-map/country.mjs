import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40, countries: ['AUS'] });
const svg = map.getSVG({
  shape: 'hexagon',
  radius: 0.5,
  title: 'Australia in hexagons',
});
