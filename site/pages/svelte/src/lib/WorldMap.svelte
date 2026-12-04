<script>
  // <run>
  import { DottedMap } from '@setkernel/dotted-map-next';

  const map = new DottedMap({ height: 40 });
  map.addPin({ lat: -1.2921, lng: 36.8219 });
  const svg = map.getSVG({ title: 'Nairobi on a world map' });
  // </run>
</script>

{@html svg}
