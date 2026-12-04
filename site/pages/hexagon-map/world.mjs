import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 40 });
const svg = map.getSVG({ shape: 'hexagon', title: 'The world in hexagons' });
