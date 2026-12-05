import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({
  height: 30,
  projection: { name: 'equirectangular' },
});
const svg = map.getSVG({
  title: 'The world in the equirectangular projection',
});
