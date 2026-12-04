import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 40 });
const svg = map.getSVG({ className: 'world-map', title: 'World map' });
