import { writeFileSync } from 'node:fs';
import { getMapJSON } from 'dotted-world-map';

writeFileSync(
  'robinson.json',
  getMapJSON({ height: 30, projection: { name: 'robinson' } }),
);
