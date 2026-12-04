import { DottedMap } from 'dotted-world-map';

const svg = new DottedMap({ height: 40 }).getSVG({ color: '#8c959f' });

export default {
  fetch() {
    return new Response(svg, {
      headers: { 'content-type': 'image/svg+xml' },
    });
  },
};
