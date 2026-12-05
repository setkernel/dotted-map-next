import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 30, projection: { name: 'mercator' } });
const svg = map.getSVG({ title: 'The world in the Mercator projection' });
