// `dotted-world-map/svg-dotted-map`: `createMap` with the API of svg-dotted-map
// 2.1.0, so its users switch by changing the import. It finds land with a mask
// of half-degree cells (`./land`), not the country outlines, so it is small;
// `dotted-world-map/svg-dotted-map/countries` has the outlines, for the
// `countries` option.
import { createMapFor } from './create-map';
import land from './land';
import { numberReader } from './outlines';

export interface Region {
  lat: { min: number; max: number };
  lng: { min: number; max: number };
}

export type Marker<MarkerData = void> = {
  lat: number;
  lng: number;
  size?: number;
} & MarkerData;

export interface CreateMapOptions {
  height: number;
  width: number;
  /** The margin around the grid is 1.25 × `radius`. Default: 0.3. */
  radius?: number;
  /** ISO 3166-1 alpha-3 codes, as `DottedMap` takes them. */
  countries?: string[];
  /** The number of grid cells, roughly, land and sea. Default: 6000. */
  mapSamples?: number;
  /** Default: the world from latitude -56 to 71, or the countries' box. */
  region?: Region;
}

export type Point = { x: number; y: number };

export interface CreatedMap {
  points: Point[];
  addMarkers: <MarkerData>(
    markers: Array<Marker<MarkerData>>,
  ) => ({ x: number; y: number } & Omit<Marker<MarkerData>, 'lat' | 'lng'>)[];
}

// Decoded for the first map that is built, and not when the module is
// imported: one byte for each cell, 1 for land.
let cells: Uint8Array | undefined;
const getCells = (): Uint8Array => {
  if (!cells) {
    const { scale, rows } = land;
    cells = new Uint8Array(180 * scale * 360 * scale);
    const read = numberReader(rows);
    for (let row = 0; row < 180 * scale; row += 1) {
      let at = row * 360 * scale;
      for (let runs = read(), run = 0; run < runs; run += 1) {
        const length = read();
        if (run % 2) cells.fill(1, at, at + length);
        at += length;
      }
    }
  }
  return cells;
};

const isLand = (lng: number, lat: number): boolean => {
  const { scale } = land;
  const columns = 360 * scale;
  // A longitude past the 180th meridian is read from the other side of it.
  const column =
    ((Math.floor((lng + 180) * scale) % columns) + columns) % columns;
  const row = Math.min(
    180 * scale - 1,
    Math.max(0, Math.floor((lat + 90) * scale)),
  );
  return getCells()[row * columns + column] === 1;
};

/**
 * A map of `mapSamples` cells, roughly, in a `width` × `height` box: `points`
 * are the cells on land, and `addMarkers` puts each marker on its cell. As
 * svg-dotted-map's `createMap`; `docs/migrating-from-svg-dotted-map.md` lists
 * what differs.
 */
export const createMap = createMapFor((countries) => {
  if (countries.length > 0) {
    throw new Error(
      "The countries option needs the country outlines: import { createMap } from 'dotted-world-map/svg-dotted-map/countries'",
    );
  }
  return { isLand };
});
