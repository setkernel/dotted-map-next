import { DottedMap } from '@setkernel/dotted-map-next';

export function PinMap({ pins, title }) {
  const map = new DottedMap({ height: 40 });
  for (const pin of pins) map.addPin(pin);
  const svg = map.getSVG({ title });
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
