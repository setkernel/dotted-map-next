import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
const svg = map.getSVG({
  color: '#8c959f',
  countryColors: { FRA: '#e8590c', DEU: '#e8590c', JPN: '#0969da' },
  title: 'France and Germany in orange, Japan in blue',
});
