import { DottedMap } from '@setkernel/dotted-map-next';

const offices = [
  { name: 'New York', lat: 40.7128, lng: -74.006 },
  { name: 'London', lat: 51.5072, lng: -0.1276 },
  { name: 'Singapore', lat: 1.3521, lng: 103.8198 },
];

const map = new DottedMap({ height: 40 });
for (const { name, lat, lng } of offices) {
  map.addPin({
    lat,
    lng,
    data: { name },
    svgOptions: { color: '#e8590c', radius: 0.7 },
  });
}
const svg = map.getSVG({ color: '#8c959f', title: 'Our offices' });
