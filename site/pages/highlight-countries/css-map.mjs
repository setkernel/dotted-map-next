import { DottedMap } from 'dotted-world-map';

const map = new DottedMap({ height: 40 });
const svg = map.getSVG({
  className: 'markets',
  title: 'Brazil, India and Kenya highlighted',
});
