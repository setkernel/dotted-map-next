import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 30, projection: { name: 'sinusoidal' } });
const svg = map.getSVG({ title: 'The world in the sinusoidal projection' });
