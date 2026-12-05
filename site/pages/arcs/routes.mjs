import { DottedMap } from 'dotted-world-map';

const ORANGE = '#e8590c';
const map = new DottedMap({ height: 40 });
const pin = (place) => map.addPin({ ...place, svgOptions: { color: ORANGE } });

const london = pin({ lat: 51.5072, lng: -0.1276 });
for (const city of [
  { lat: 40.7128, lng: -74.006 }, // New York
  { lat: 6.5244, lng: 3.3792 }, // Lagos
  { lat: 19.076, lng: 72.8777 }, // Mumbai
]) {
  map.addArc({ from: london, to: pin(city), svgOptions: { color: ORANGE } });
}
const svg = map.getSVG({
  className: 'routes',
  color: '#8c959f',
  title: 'Flights from London to New York, Lagos and Mumbai',
});
