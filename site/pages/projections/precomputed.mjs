import { DottedMap, robinson } from 'dotted-world-map/without-countries';
import map from './robinson.json' with { type: 'json' };

const dottedMap = new DottedMap({ map, projection: robinson });
dottedMap.addPin({ lat: 48.8566, lng: 2.3522 }); // Paris
const svg = dottedMap.getSVG({ title: 'Paris on a Robinson world map' });
