import { writeFileSync } from 'node:fs';
import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
map.addPin({ lat: 52.52, lng: 13.405 });
const svg = map.getSVG({ color: '#8c959f', title: 'Berlin on a world map' });

writeFileSync('map.svg', svg);
