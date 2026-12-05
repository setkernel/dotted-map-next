import { DottedMap } from 'dotted-world-map';

const tokyo = { lat: 35.6762, lng: 139.6503 };
const sydney = { lat: -33.8688, lng: 151.2093 };
const sanFrancisco = { lat: 37.7749, lng: -122.4194 };

const map = new DottedMap({ height: 40 });
map.addArc({
  from: tokyo,
  to: sydney,
  svgOptions: { color: '#0969da', width: 0.5 },
});
map.addArc({
  from: tokyo,
  to: sydney,
  svgOptions: { color: '#e8590c', curvature: -0.3 },
});
map.addArc({
  from: tokyo,
  to: sanFrancisco,
  svgOptions: { color: '#1a7f37', width: 0.2, curvature: 0.1 },
});
const svg = map.getSVG({ color: '#8c959f', title: 'Three arcs from Tokyo' });
