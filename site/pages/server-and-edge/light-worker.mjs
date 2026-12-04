import { DottedMap } from '@setkernel/dotted-map-next/without-countries';
import world from './world.json' with { type: 'json' };

const svg = new DottedMap({ map: world }).getSVG({ color: '#8c959f' });

export default {
  fetch() {
    return new Response(svg, {
      headers: { 'content-type': 'image/svg+xml' },
    });
  },
};
