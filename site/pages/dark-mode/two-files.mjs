import { writeFileSync } from 'node:fs';
import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
writeFileSync('map-light.svg', map.getSVG({ color: '#1b1a17' }));
writeFileSync('map-dark.svg', map.getSVG({ color: '#e9e6df' }));
