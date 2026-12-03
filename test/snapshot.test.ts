// One small SVG per shape and grid: Italy at height 5 is three or four dots.
// The maps have no pin and set the colour, so no known bug is in a snapshot
// (the default colour, setkernel/dotted-map-next#46; a pin on the diagonal
// grid, setkernel/dotted-map-next#14).
import { describe, expect, it } from 'vitest';
import DottedMap from '../src/with-countries.js';

describe.each(['vertical', 'diagonal'] as const)(
  'SVG snapshot, %s grid',
  (grid) => {
    it.each(['circle', 'hexagon'] as const)('%s', (shape) => {
      const map = new DottedMap({ height: 5, countries: ['ITA'], grid });
      expect(
        map.getSVG({
          shape,
          color: '#423B38',
          backgroundColor: '#020300',
          radius: 0.22,
        }),
      ).toMatchSnapshot();
    });
  },
);
