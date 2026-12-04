import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
map.addPin({ lat: -33.8688, lng: 151.2093 });
const svg = map.getSVG({ title: 'Sydney on a world map' });
