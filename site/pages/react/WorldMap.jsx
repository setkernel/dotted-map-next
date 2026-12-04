// <run>
import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
map.addPin({ lat: 35.6762, lng: 139.6503 });
const svg = map.getSVG({ title: 'Tokyo on a world map' });
// </run>

export function WorldMap() {
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
