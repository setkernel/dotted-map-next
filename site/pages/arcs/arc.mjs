import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 40 });
const london = map.addPin({ lat: 51.5072, lng: -0.1276 });
const newYork = map.addPin({ lat: 40.7128, lng: -74.006 });
map.addArc({ from: london, to: newYork });
const svg = map.getSVG({ title: 'An arc from London to New York' });
