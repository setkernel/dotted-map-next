import { DottedMap } from 'dotted-world-map';

const offices = [
  { name: 'New York', lat: 40.7128, lng: -74.006 },
  { name: 'London', lat: 51.5072, lng: -0.1276 },
  { name: 'Lagos', lat: 6.5244, lng: 3.3792 },
  { name: 'Singapore', lat: 1.3521, lng: 103.8198 },
];

const map = new DottedMap({ height: 40 });
for (const { name, lat, lng } of offices) {
  map.addPin({ lat, lng, label: name, svgOptions: { color: '#e8590c' } });
}
const svg = map.getSVG({
  color: '#8c959f',
  className: 'offices',
  title: 'Our offices',
  interactive: true,
});
