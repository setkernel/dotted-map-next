// The country outlines in the compact form that the bundle holds. This module
// encodes `countries.geo.json` when it is imported: that is how the tests run
// it. The build (tsup.config.ts) puts the encoded value in its place, so the
// bundle has neither the GeoJSON nor this encoder. Import only the default
// export and the types from it: the build keeps nothing else.
import geojson from './countries.geo.json';

export interface CompactCountries {
  /** A coordinate is a whole number of `1 / scale` degrees. */
  scale: number;
  /** The code of each country, in the order of `outlines`. */
  ids: string[];
  /**
   * A list of whole numbers, 0 or more. For each country: its number of
   * polygons. For each polygon: its number of rings. For each ring: its
   * number of vertices, then two numbers for each vertex, the steps in
   * longitude and in latitude from the vertex before it. The first vertex of a
   * ring steps from 0,0. The last one, which is the first again, is left out.
   * A step `s` is the number `2 * s`, and `-2 * s - 1` when it is negative.
   *
   * A number is written in base 45, lowest digit first, one character for
   * each digit. A digit that another one follows has 45 added. The character
   * code is the digit plus 35, and plus 36 from 92 on: there is no backslash,
   * so the string is written in double quotes with no escape.
   */
  outlines: string;
}

type Geometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };
type CountriesGeoJSON = {
  features: { id: string; properties: { name: string }; geometry: Geometry }[];
};

// 3 decimals of a degree: at most 111 m.
const SCALE = 1000;
const BASE = 45;

// Northern Cyprus and Somaliland have no ISO 3166-1 code, and both carry the
// id `-99` in the data. Each gets its own code here, by feature name, so the
// data file is not edited.
const CODES_BY_NAME = new Map([
  ['Northern Cyprus', 'CYN'],
  ['Somaliland', 'SOL'],
]);

const character = (digit: number): string =>
  String.fromCharCode(digit + (digit < 92 - 35 ? 35 : 36));

const encodeCountries = ({ features }: CountriesGeoJSON): CompactCountries => {
  let outlines = '';
  const write = (value: number) => {
    for (; value >= BASE; value = Math.floor(value / BASE)) {
      outlines += character(BASE + (value % BASE));
    }
    outlines += character(value);
  };

  for (const { geometry } of features) {
    const polygons =
      geometry.type === 'Polygon'
        ? [geometry.coordinates]
        : geometry.coordinates;
    write(polygons.length);
    for (const rings of polygons) {
      write(rings.length);
      for (const ring of rings) {
        write(ring.length - 1);
        let last = [0, 0];
        for (const vertex of ring.slice(0, -1)) {
          const rounded = vertex.map((degrees) => Math.round(degrees * SCALE));
          rounded.forEach((value, axis) => {
            const step = value - last[axis];
            write(step < 0 ? -2 * step - 1 : 2 * step);
          });
          last = rounded;
        }
      }
    }
  }

  return {
    scale: SCALE,
    ids: features.map(
      ({ id, properties }) => CODES_BY_NAME.get(properties.name) ?? id,
    ),
    outlines,
  };
};

export default encodeCountries(geojson as unknown as CountriesGeoJSON);
