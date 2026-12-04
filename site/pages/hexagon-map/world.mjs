import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
const svg = map.getSVG({ shape: 'hexagon', title: 'The world in hexagons' });
