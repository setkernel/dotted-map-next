import { writeFileSync } from 'node:fs';
import { getMapJSON } from '@setkernel/dotted-map-next';

writeFileSync('app/world.json', getMapJSON({ height: 60 }));
