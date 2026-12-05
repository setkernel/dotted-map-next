import inside from '@turf/boolean-point-in-polygon';
import compactCountries from './countries';
import type { CompactCountries } from './countries';
import { fromMercator, toMercator } from './projection';
import { DottedMap as DottedMapWithoutCountries } from './without-countries';
import type {
  Grid,
  MapData,
  MultiPolygonFeature,
  Pin,
  Point,
  Region,
  SvgOptions,
  SvgSettings,
} from './without-countries';

export type {
  Arc,
  ArcSvgOptions,
  DottedMapInstance,
  Grid,
  GridDot,
  Image,
  MapData,
  MultiPolygonFeature,
  Pin,
  PlacedArc,
  Point,
  Region,
  Shape,
  SvgOptions,
  SvgSettings,
} from './without-countries';

export interface MapSettings {
  height?: number;
  width?: number;
  countries?: string[];
  region?: Region;
  /** The dot layout. Default: `'diagonal'` (1.x: `'vertical'`). */
  grid?: Grid;
}

export interface Settings extends MapSettings {
  avoidOuterPins?: boolean;
}

// The 1.x type names; the aliases avoid self-references in the namespace.
type RegionType = Region;
type MapSettingsType = MapSettings;
type SettingsType = Settings;
type SvgOptionsType = SvgOptions;
type PinType<TData> = Pin<TData>;
type SvgSettingsType = SvgSettings;
type PointType<TData> = Point<TData>;

// eslint-disable-next-line @typescript-eslint/no-namespace -- the 1.x type names
export declare namespace DottedMapLib {
  export type Region = RegionType;
  export type MapSettings = MapSettingsType;
  export type Settings = SettingsType;
  export type SvgOptions = SvgOptionsType;
  export type Pin<TData = unknown> = PinType<TData>;
  export type SvgSettings = SvgSettingsType;
  export type Point<TData = unknown> = PointType<TData>;
}

type Polygon = { type: 'Polygon'; coordinates: number[][][] };
type MultiPolygon = { type: 'MultiPolygon'; coordinates: number[][][][] };
type CountryFeature = {
  type: 'Feature';
  id: string;
  geometry: MultiPolygon;
};
type FeatureCollection = {
  type: 'FeatureCollection';
  features: CountryFeature[];
};
// A polygon with its GeoJSON `bbox` (west, south, east, north) and the id of
// its country.
type BoxedPolygon = Polygon & {
  bbox: [number, number, number, number];
  country: string;
};

// The outlines as GeoJSON, one MultiPolygon for each country in the order of
// `ids`, read from the compact form: `CompactCountries` says how it is written.
const decodeCountries = ({
  scale,
  ids,
  outlines,
}: CompactCountries): FeatureCollection => {
  let at = 0;
  // The next number: its digits in base 45, the lowest first.
  const read = (): number => {
    let value = 0;
    let place = 1;
    let digit: number;
    do {
      const code = outlines.charCodeAt(at++);
      digit = code - (code < 92 ? 35 : 36);
      value += (digit % 45) * place;
      place *= 45;
    } while (digit >= 45);
    return value;
  };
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
const getWorld = (): FeatureCollection =>
  (geojsonWorld ??= decodeCountries(compactCountries));

// The id that Northern Cyprus and Somaliland shared in 1.x: `./countries`
// gives each its own code.
const SHARED_ID = '-99';

const geojsonToMultiPolygons = (
  geojson: FeatureCollection,
): MultiPolygonFeature => {
  const coordinates = geojson.features.flatMap(
    (feature) => feature.geometry.coordinates,
  );
  return { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates } };
};

// The computed grids, least recently used first: a Map keeps its keys in the
// order they were set, and a hit sets its key again.
const CACHE_LIMIT = 16;
const CACHE = new Map<string, ComputedMap>();

const DEFAULT_WORLD_REGION: Region = {
  lat: { min: -56, max: 71 },
  lng: { min: -179, max: 179 },
};

// One default for the grid and for its cache key (1.x: 'vertical').
const DEFAULT_GRID: Grid = 'diagonal';

const computeGeojsonBox = (
  geojson: FeatureCollection | CountryFeature | Polygon | MultiPolygon,
): Region => {
  if (geojson.type === 'FeatureCollection') {
    const boxes = geojson.features.map(computeGeojsonBox);
    return {
      lat: {
        min: Math.min(...boxes.map((box) => box.lat.min)),
        max: Math.max(...boxes.map((box) => box.lat.max)),
      },
      lng: {
        min: Math.min(...boxes.map((box) => box.lng.min)),
        max: Math.max(...boxes.map((box) => box.lng.max)),
      },
    };
  } else if (geojson.type === 'Feature') {
    return computeGeojsonBox(geojson.geometry);
  } else if (geojson.type === 'MultiPolygon') {
    return computeGeojsonBox({
      type: 'Polygon',
      coordinates: geojson.coordinates.flat(),
    });
  } else if (geojson.type === 'Polygon') {
    const coords = geojson.coordinates.flat();
    const latitudes = coords.map(([, lat]) => lat);
    const longitudes = coords.map(([lng]) => lng);

    return {
      lat: {
        min: Math.min(...latitudes),
        max: Math.max(...latitudes),
      },
      lng: {
        min: Math.min(...longitudes),
        max: Math.max(...longitudes),
      },
    };
  } else {
    throw new Error(
      `Unknown geojson type ${(geojson as { type: string }).type}`,
    );
  }
};

// Web Mercator's latitude limit: the projection has no value at the poles.
const MAX_LATITUDE = 85.0511287798066;
const MAX_LONGITUDE = 180;
const MAX_CELLS = 1_000_000;

const validateSize = (name: 'height' | 'width', value: unknown) => {
  if (
    value !== undefined &&
    (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
  ) {
    const got = typeof value === 'number' ? value : typeof value;
    throw new RangeError(
      `${name} must be a positive finite number, got ${got}`,
    );
  }
};

// The constructor's `countries` and the codes of `countryColors` are ids of
// `countries.geo.json`.
const checkCountryCodes = (codes: string[]) => {
  const validCountries = new Set(compactCountries.ids);
  const invalidCountries = codes.filter((c) => !validCountries.has(c));
  if (invalidCountries.length > 0) {
    const hint = invalidCountries.includes(SHARED_ID)
      ? ` (${SHARED_ID} was the id of two territories: use CYN for Northern Cyprus or SOL for Somaliland)`
      : '';
    throw new Error(
      `Invalid country codes: ${invalidCountries.join(', ')}${hint}`,
    );
  }
};

const validateMapSettings = ({
  height,
  width,
  countries,
  region,
  grid,
}: MapSettings = {}) => {
  validateSize('height', height);
  validateSize('width', width);
  if (height === undefined && width === undefined) {
    throw new Error('height or width is required');
  }

  if (countries && !Array.isArray(countries)) {
    throw new Error('Countries must be an array');
  }

  if (countries) checkCountryCodes(countries);

  if (grid && !['vertical', 'diagonal'].includes(grid)) {
    throw new Error('Grid must be "vertical" or "diagonal"');
  }

  if (region) {
    if (typeof region !== 'object' || !region.lat || !region.lng) {
      throw new Error('Region must have lat and lng properties');
    }

    if (
      typeof region.lat.min !== 'number' ||
      typeof region.lat.max !== 'number' ||
      typeof region.lng.min !== 'number' ||
      typeof region.lng.max !== 'number'
    ) {
      throw new Error('Region coordinates must be numbers');
    }

    for (const [axis, limit] of [
      ['lat', MAX_LATITUDE],
      ['lng', MAX_LONGITUDE],
    ] as const) {
      for (const bound of ['min', 'max'] as const) {
        const value = region[axis][bound];
        // Written so that NaN fails too.
        if (!(value >= -limit && value <= limit)) {
          throw new RangeError(
            `region.${axis}.${bound} must be between ${-limit} and ${limit}, got ${value}`,
          );
        }
      }
    }

    if (region.lat.min >= region.lat.max || region.lng.min >= region.lng.max) {
      throw new Error('Region min values must be less than max values');
    }
  }
};

const getMap = ({
  height,
  width,
  countries = [],
  region,
  grid = DEFAULT_GRID,
}: MapSettings): MapData & { land: BoxedPolygon[] } => {
  const world = getWorld();
  let geojson = world;
  if (countries.length > 0) {
    geojson = {
      type: 'FeatureCollection',
      features: countries.map(
        (country) => world.features[compactCountries.ids.indexOf(country)],
      ),
    };
    if (!region) {
      region = computeGeojsonBox(geojson);
    }
  } else if (!region) {
    region = DEFAULT_WORLD_REGION;
  }
  // The grid is cached and shared: it keeps a copy, never the caller's object.
  region = { ...region, lat: { ...region.lat }, lng: { ...region.lng } };

  const poly = geojsonToMultiPolygons(geojson);
  // Each polygon of `poly`, in its order, with its bounding box, worked out
  // once for the grid, and its country. A point is tested only against the
  // polygons whose box holds it, so open sea costs no point-in-polygon test. A
  // point in or on a polygon is in its box: the dots are those of a test
  // against every polygon.
  const land = geojson.features.flatMap(({ id, geometry }) =>
    geometry.coordinates.map((coordinates): BoxedPolygon => {
      const polygon = { type: 'Polygon' as const, coordinates };
      const { lat, lng } = computeGeojsonBox(polygon);
      return {
        ...polygon,
        bbox: [lng.min, lat.min, lng.max, lat.max],
        country: id,
      };
    }),
  );

  const [X_MIN, Y_MIN] = toMercator(region.lng.min, region.lat.min);
  const [X_MAX, Y_MAX] = toMercator(region.lng.max, region.lat.max);
  const X_RANGE = X_MAX - X_MIN;
  const Y_RANGE = Y_MAX - Y_MIN;

  // The callers validate the settings: one of the two sizes is given.
  width ??= Math.round(((height as number) * X_RANGE) / Y_RANGE);
  height ??= Math.round((width * Y_RANGE) / X_RANGE);

  const runsByRow: number[][] = [];
  // The country of each dot, in the order of the rows, as runs: the index of
  // the country in `countryIndex`, then the number of dots one after the
  // other that lie in it. A country's index is the order of its first dot.
  const countryIndex = new Map<string, number>();
  const countryRuns: number[] = [];
  const ystep = grid === 'diagonal' ? Math.sqrt(3) / 2 : 1;

  // The loop below runs a point-in-polygon test for each cell, so the limit
  // is checked before it starts.
  const columns = Math.ceil(width);
  const rows = Math.ceil(height / ystep);
  if (columns * rows > MAX_CELLS) {
    throw new RangeError(
      `The map grid has ${columns} columns × ${rows} rows = ${columns * rows} cells, above the limit of ${MAX_CELLS}: lower height or width`,
    );
  }

  for (let y = 0; y * ystep < height; y += 1) {
    // The dots of this row as runs: the column of a run's first dot, then the
    // number of dots in the run.
    const runs: number[] = [];
    for (let x = 0; x < width; x += 1) {
      const localx = y % 2 === 0 && grid === 'diagonal' ? x + 0.5 : x;
      const localy = y * ystep;

      const wgs84Point = fromMercator(
        (localx / width) * X_RANGE + X_MIN,
        Y_MAX - (localy / height) * Y_RANGE,
      );
      const [lng, lat] = wgs84Point;

      // A point on a border is in the first of its countries.
      const found = land.find(
        (polygon) =>
          lng >= polygon.bbox[0] &&
          lat >= polygon.bbox[1] &&
          lng <= polygon.bbox[2] &&
          lat <= polygon.bbox[3] &&
          inside(wgs84Point, polygon),
      );
      if (found) {
        const last = runs.length - 1;
        // A dot in the column after a run makes that run one dot longer.
        if (last > 0 && runs[last - 1] + runs[last] === x) runs[last] += 1;
        else runs.push(x, 1);

        let index = countryIndex.get(found.country);
        if (index === undefined) {
          index = countryIndex.size;
          countryIndex.set(found.country, index);
        }
        // A dot in the country of the dot before it makes that run longer.
        const lastRun = countryRuns.length - 1;
        if (countryRuns[lastRun - 1] === index) countryRuns[lastRun] += 1;
        else countryRuns.push(index, 1);
      }
    }
    runsByRow.push(runs);
  }

  // The format of a precomputed map, and the cached grid too. Nothing that
  // follows from these fields is stored but `land`, which only the cached
  // grid has: the `without-countries` entry rebuilds each dot, its country and
  // the projection values from them.
  return {
    version: 2,
    grid,
    width,
    height,
    region,
    rows: runsByRow,
    countries: [...countryIndex.keys()],
    countryRuns,
    poly, // the country polygons, for avoidOuterPins
    land, // the same polygons with their boxes, for the same feature
  };
};

type ComputedMap = ReturnType<typeof getMap>;

const getCacheKey = ({
  height = 0,
  width = 0,
  countries = [],
  region,
  grid = DEFAULT_GRID,
}: MapSettings) => {
  return [
    JSON.stringify(region),
    grid,
    height,
    width,
    JSON.stringify(countries),
  ].join(' ');
};

// The callers validate the settings before the lookup: `width: 0` has the
// cache key of no width.
const getCachedMap = (settings: MapSettings): ComputedMap => {
  const cacheKey = getCacheKey(settings);
  let map = CACHE.get(cacheKey);
  if (map) {
    CACHE.delete(cacheKey);
  } else {
    // Computed before a grid is dropped: settings that throw drop nothing.
    map = getMap(settings);
    if (CACHE.size >= CACHE_LIMIT) {
      CACHE.delete(CACHE.keys().next().value as string);
    }
  }
  CACHE.set(cacheKey, map);
  return map;
};

/** Empties the cache of computed grids, which holds at most 16 of them. */
export const clearCache = (): void => {
  CACHE.clear();
};

// Only `avoidOuterPins` reads the country polygons, and they are nearly all of
// the JSON (99% of the world map at height 60), so they are written only for
// it. `land` is never written: it is `poly` again, and no part of the format.
export const getMapJSON = (settings: Settings): string => {
  validateMapSettings(settings);
  const map = getCachedMap(settings);
  return JSON.stringify({
    ...map,
    poly: settings.avoidOuterPins ? map.poly : undefined,
    land: undefined,
  });
};

/**
 * A dotted map of the world, or of the `countries` in its settings. `TData`
 * is the type of a pin's `data`: `new DottedMap<{ name: string }>(settings)`.
 */
export class DottedMap<
  TData = unknown,
> extends DottedMapWithoutCountries<TData> {
  constructor(settings: Settings) {
    // `?? {}`: a call with no argument throws as one with `{}` does.
    const { avoidOuterPins = false, ...args } = settings ?? {};
    validateMapSettings(args);

    super({
      avoidOuterPins,
      // The cached grid is shared by every map with these settings, and a map
      // only reads it.
      map: getCachedMap(args),
    });
  }

  /**
   * As the `without-countries` entry draws it, and a code of `countryColors`
   * that is not in `countries.geo.json` throws as one in `countries` does.
   */
  override getSVG(settings?: SvgSettings): string {
    const countryColors: unknown = settings?.countryColors;
    // Anything else that is not undefined is refused by `super.getSVG`.
    if (
      typeof countryColors === 'object' &&
      countryColors !== null &&
      !Array.isArray(countryColors)
    ) {
      checkCountryCodes(Object.keys(countryColors));
    }
    return super.getSVG(settings);
  }
}

export default DottedMap;
