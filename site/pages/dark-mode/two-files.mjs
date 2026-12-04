import { writeFileSync } from 'node:fs';
import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 40 });
writeFileSync('map-light.svg', map.getSVG({ color: '#1b1a17' }));
writeFileSync('map-dark.svg', map.getSVG({ color: '#e9e6df' }));
