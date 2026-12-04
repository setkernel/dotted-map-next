// <run>
import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 40 });
map.addPin({ lat: 37.7749, lng: -122.4194 });
const svg = map.getSVG({ title: 'San Francisco on a world map' });
// </run>

export default function Page() {
  return (
    <main>
      <div dangerouslySetInnerHTML={{ __html: svg }} />
    </main>
  );
}
