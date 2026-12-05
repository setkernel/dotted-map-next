// `createMap` with the API of svg-dotted-map 2.1.0, which the two
// `svg-dotted-map` entries share: they differ only in how a point is found to
// be on land. The grid, the points and the markers are worked out with the
// same operations, in the same order, as svg-dotted-map's, so `x` and `y` are
// its numbers to the last bit.

import type {
  CreatedMap,
  CreateMapOptions,
  Point,
  Region,
} from './svg-dotted-map';

/**
 * The land to draw: is a point on it, and for `countries` their box, the
 * region when none is given (else the world's default).
 */
export interface Land {
  isLand: (lng: number, lat: number) => boolean;
  region?: Region;
}

const DEFAULT_WORLD_REGION: Region = {
  lat: { min: -56, max: 71 },
  lng: { min: -179, max: 179 },
};

// svg-dotted-map's projection, with its constant: the grid and the markers are
// laid out in it.
const HALF_WORLD = 20037508.34;
const toWebMercator = (lng: number, lat: number): [number, number] => [
  (lng * HALF_WORLD) / 180,
  ((Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180)) *
    HALF_WORLD) /
    180,
];
const fromWebMercator = (x: number, y: number): [number, number] => [
  (x * 180) / HALF_WORLD,
  (Math.atan(Math.exp((y * Math.PI) / HALF_WORLD)) * 360) / Math.PI - 90,
];

// The grid loop runs a land test for each cell, so the limit is checked
// before it starts, as `DottedMap` checks its own.
const MAX_CELLS = 1_000_000;

const checkSize = (name: 'height' | 'width', value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    const got = typeof value === 'number' ? value : typeof value;
    throw new RangeError(
      `${name} must be a positive finite number, got ${got}`,
    );
  }
};

/**
 * `createMap` for an entry: `getLand` gives the land of the `countries` (all
 * of it when there are none). The last map is kept, as svg-dotted-map keeps
 * it, so a component that calls `createMap` on each render builds it once.
 */
export const createMapFor = (
  getLand: (countries: string[]) => Land,
): ((options: CreateMapOptions) => CreatedMap) => {
  let cachedKey: string | undefined;
  let cachedMap: ReturnType<typeof getMapPoints> | undefined;

  const getMapPoints = (
    { height, width, countries = [], region, radius = 0.3 }: CreateMapOptions,
    rows: number,
    columns: number,
  ) => {
    const land = getLand(countries);
    region ??= land.region ?? DEFAULT_WORLD_REGION;
    const lat = {
      min: Math.max(region.lat.min, -85),
      max: Math.min(region.lat.max, 85),
    };
    const [X_MIN, Y_MIN] = toWebMercator(region.lng.min, lat.min);
    const [X_MAX, Y_MAX] = toWebMercator(region.lng.max, lat.max);
    const X_RANGE = X_MAX - X_MIN;
    const Y_RANGE = Y_MAX - Y_MIN;

    const points: Point[] = [];
    const margin = radius * 1.25;
    const widthRange = width - 2 * margin;
    const heightRange = height - 2 * margin;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const gridX = margin + (col / (columns - 1)) * widthRange;
        const gridY = margin + (row / (rows - 1)) * heightRange;
        const [lng, lat] = fromWebMercator(
          (gridX / width) * X_RANGE + X_MIN,
          Y_MAX - (gridY / height) * Y_RANGE,
        );
        if (land.isLand(lng, lat)) points.push({ x: gridX, y: gridY });
      }
    }
    return { points, X_MIN, Y_MAX, X_RANGE, Y_RANGE };
  };

  return (options) => {
    // `?? {}`: a call with no argument throws as one with `{}` does.
    const {
      height,
      width,
      countries,
      region,
      radius = 0.3,
      mapSamples = 6000,
    } = options ?? ({} as CreateMapOptions);
    checkSize('height', height);
    checkSize('width', width);
    if (countries !== undefined && !Array.isArray(countries)) {
      throw new TypeError('countries must be an array');
    }

    const aspect = width / height;
    const rows = Math.round(Math.sqrt(mapSamples / aspect));
    const columns = Math.round(rows * aspect);
    if (!(rows * columns <= MAX_CELLS)) {
      throw new RangeError(
        `mapSamples gives a grid of ${columns} columns × ${rows} rows = ${rows * columns} cells, above the limit of ${MAX_CELLS}: lower mapSamples`,
      );
    }

    const key = JSON.stringify({
      height,
      width,
      countries,
      region,
      rows,
      columns,
      radius,
    });
    if (key !== cachedKey || !cachedMap) {
      cachedMap = getMapPoints(
        { height, width, countries, region, radius },
        rows,
        columns,
      );
      cachedKey = key;
    }
    const { points, X_MIN, Y_MAX, X_RANGE, Y_RANGE } = cachedMap;

    const margin = radius * 1.25;
    const widthRange = width - 2 * margin;
    const heightRange = height - 2 * margin;

    return {
      // A new array each time, of the same points, as svg-dotted-map gives.
      points: [...points],
      addMarkers: (markers) =>
        markers.map((marker) => {
          const { lat, lng, ...markerData } = marker;
          const [x, y] = toWebMercator(lng, lat);
          const col = Math.round(((x - X_MIN) / X_RANGE) * (columns - 1));
          const row = Math.round(((Y_MAX - y) / Y_RANGE) * (rows - 1));
          return {
            x: margin + (col / (columns - 1)) * widthRange,
            y: margin + (row / (rows - 1)) * heightRange,
            ...markerData,
          };
        }),
    };
  };
};
