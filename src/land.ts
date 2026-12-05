// Where the land is, as a mask of cells of `1 / scale` degrees, for the
// `svg-dotted-map` entry: it finds land without the country outlines. This
// module works the mask out from `countries.geo.json` when it is imported:
// that is how the tests run it. The build (tsup.config.ts) puts the encoded
// value in its place, so the bundle has neither the GeoJSON, this encoder nor
// the point-in-polygon test. Import only the default export and the types from
// it: the build keeps nothing else.
import inside from '@turf/boolean-point-in-polygon';
import geojson from './countries.geo.json';

export interface CompactLand {
  /** A cell is `1 / scale` degrees wide and high. */
  scale: number;
  /**
   * For each row of cells, from latitude -90 up to 90, and in it from
   * longitude -180 east: the number of runs, then the length of each run in
   * cells, sea and land in turn, sea first. A row ends with its last land
   * run, so the cells after it are sea. A cell is land when its centre is
   * inside a country. The numbers are written as `CompactCountries` writes
   * them.
   */
  rows: string;
}

type Ring = number[][];
type Geometry =
  | { type: 'Polygon'; coordinates: Ring[] }
  | { type: 'MultiPolygon'; coordinates: Ring[][] };

// Half a degree: about 55 km, a sixth of the grid step of svg-dotted-map's
// default map, and 3.7 kB once gzipped.
const SCALE = 2;
const BASE = 45;

const character = (digit: number): string =>
  String.fromCharCode(digit + (digit < 92 - 35 ? 35 : 36));

const encodeLand = (features: { geometry: Geometry }[]): CompactLand => {
  const polygons = features
    .flatMap(({ geometry }) =>
      geometry.type === 'Polygon'
        ? [geometry.coordinates]
        : geometry.coordinates,
    )
    .map((coordinates) => {
      const vertices = coordinates[0];
      const lngs = vertices.map(([lng]) => lng);
      const lats = vertices.map(([, lat]) => lat);
      return {
        polygon: { type: 'Polygon' as const, coordinates },
        box: [
          Math.min(...lngs),
          Math.min(...lats),
          Math.max(...lngs),
          Math.max(...lats),
        ],
      };
    });
  const isLand = (lng: number, lat: number) =>
    polygons.some(
      ({ polygon, box }) =>
        lng >= box[0] &&
        lat >= box[1] &&
        lng <= box[2] &&
        lat <= box[3] &&
        inside([lng, lat], polygon),
    );

  let rows = '';
  const write = (value: number) => {
    for (; value >= BASE; value = Math.floor(value / BASE)) {
      rows += character(BASE + (value % BASE));
    }
    rows += character(value);
  };
  for (let row = 0; row < 180 * SCALE; row += 1) {
    const lat = -90 + (row + 0.5) / SCALE;
    const runs: number[] = [];
    let land = false;
    for (let column = 0; column < 360 * SCALE; column += 1) {
      const cell = isLand(-180 + (column + 0.5) / SCALE, lat);
      if (cell === land && runs.length) runs[runs.length - 1] += 1;
      else if (cell === land) runs.push(1);
      else {
        // The first cell of a row that is land opens with an empty sea run.
        if (!runs.length) runs.push(0);
        runs.push(1);
        land = cell;
      }
    }
    if (!land) runs.pop();
    write(runs.length);
    runs.forEach(write);
  }
  return { scale: SCALE, rows };
};

export default encodeLand(
  (geojson as unknown as { features: { geometry: Geometry }[] }).features,
);
