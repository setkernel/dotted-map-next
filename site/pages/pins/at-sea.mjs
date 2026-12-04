import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40, avoidOuterPins: true });
map.addPin({ lat: 48.8566, lng: 2.3522 }); // Paris: drawn
map.addPin({ lat: 0, lng: -30 }); // the Atlantic: undefined, not drawn
const svg = map.getSVG({ title: 'Paris on a world map' });
