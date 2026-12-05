// The country outlines as GeoJSON, decoded from the compact form that the
// bundle holds, for the entries that test points against them.
import compactCountries from './countries';
import type { CompactCountries } from './countries';

export type MultiPolygon = {
  type: 'MultiPolygon';
  coordinates: number[][][][];
};
export type CountryFeature = {
  type: 'Feature';
  id: string;
  geometry: MultiPolygon;
};
export type FeatureCollection = {
  type: 'FeatureCollection';
  features: CountryFeature[];
};

/**
 * Reads the whole numbers written in `text`, one for each call: each is
 * written in base 45, lowest digit first, as `CompactCountries` says.
 */
export const numberReader = (text: string): (() => number) => {
  let at = 0;
  return () => {
    let value = 0;
    let place = 1;
    let digit: number;
    do {
      const code = text.charCodeAt(at++);
      digit = code - (code < 92 ? 35 : 36);
      value += (digit % 45) * place;
      place *= 45;
    } while (digit >= 45);
    return value;
  };
};

// The outlines as GeoJSON, one MultiPolygon for each country in the order of
// `ids`, read from the compact form: `CompactCountries` says how it is written.
const decodeCountries = ({
  scale,
  ids,
  outlines,
}: CompactCountries): FeatureCollection => {
  const read = numberReader(outlines);
  // The next step from one vertex to the next, in units of `1 / scale` degrees.
  const readStep = (): number => {
    const value = read();
    return value % 2 ? -(value + 1) / 2 : value / 2;
  };
  // The next list: the number of its items, then each item.
  const readList = <T>(item: () => T): T[] => {
    const list: T[] = [];
    for (let left = read(); left > 0; left -= 1) list.push(item());
    return list;
  };
  const readRing = (): number[][] => {
    let lng = 0;
    let lat = 0;
    const ring = readList(() => [
      (lng += readStep()) / scale,
      (lat += readStep()) / scale,
    ]);
    // GeoJSON closes a ring: its last vertex is its first again.
    ring.push([...ring[0]]);
    return ring;
  };
  return {
    type: 'FeatureCollection',
    features: ids.map((id) => ({
      type: 'Feature',
      id,
      geometry: {
        type: 'MultiPolygon',
        coordinates: readList(() => readList(readRing)),
      },
    })),
  };
};

// Decoded for the first grid that is built, and not when the module is
// imported: an import that builds no map costs nothing.
let geojsonWorld: FeatureCollection | undefined;
export const getWorld = (): FeatureCollection =>
  (geojsonWorld ??= decodeCountries(compactCountries));
