import { writeFileSync } from 'node:fs';
import { getMapJSON } from 'dotted-world-map';

writeFileSync('app/world.json', getMapJSON({ height: 60 }));
