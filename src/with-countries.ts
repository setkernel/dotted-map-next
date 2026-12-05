import inside from '@turf/boolean-point-in-polygon';
import compactCountries from './countries';
import { getWorld } from './outlines';
import type {
  CountryFeature,
  FeatureCollection,
  MultiPolygon,
} from './outlines';
import { fromMercator, toMercator } from './projection';
import { bounds, planar, PROJECTIONS } from './projections';
import type { Projection } from './projections';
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

export {
  equalEarth,
  equirectangular,
  gallPeters,
  mercator,
  miller,
  mollweide,
  orthographic,
  robinson,
  sinusoidal,
  vanDerGrinten,
} from './without-countries';
export type {
  DottedMapInstance,
  Grid,
  GridDot,
  Image,
  MapData,
  MultiPolygonFeature,
  Pin,
  Point,
  Projection,
  ProjectionMaths,
  ProjectionName,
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
  /**
   * One of dotted-map 3.x's ten projections, by name, and its centre:
   * `{ name: 'robinson', center: { lat: 0, lng: 10 } }`. `mercator` is
   * Mercator on the WGS84 ellipsoid, as in dotted-map. Default: none, which
   * is spherical Web Mercator (EPSG:3857), the projection of 1.x.
   */
  projection?: Projection;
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
// A polygon with its GeoJSON `bbox` (west, south, east, north) and the id of
// its country.
type BoxedPolygon = Polygon & {
  bbox: [number, number, number, number];
  country: string;
};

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

// The projection of the settings with its centre in full, as the map stores
// it and the cache keys it: a `center`, `lat` or `lng` left out is 0, as in
// dotted-map 3.x. `undefined` for spherical Web Mercator.
const projectionOf = ({ projection }: MapSettings) =>
  projection && {
    name: projection.name,
    center: {
      lat: projection.center?.lat ?? 0,
      lng: projection.center?.lng ?? 0,
    },
  };

// The maths of a projection named in the settings, which are checked.
const mathsOf = (projection: Projection) =>
  PROJECTIONS.find(({ name }) => name === projection.name)!;

// A projection is one of the ten names, and a centre on the globe.
const checkProjection = (projection: unknown) => {
  if (typeof projection !== 'object' || projection === null) {
    throw new TypeError(
      `projection must be an object, got ${projection === null ? 'null' : typeof projection}`,
    );
  }
  const { name, center } = projection as Projection;
  if (!PROJECTIONS.some((maths) => maths.name === name)) {
    throw new RangeError(
      `projection.name must be one of ${PROJECTIONS.map((maths) => `'${maths.name}'`).join(', ')}, got ${typeof name === 'string' ? JSON.stringify(name) : typeof name}`,
    );
  }
  if (center === undefined) return;
  if (typeof center !== 'object' || center === null) {
    throw new TypeError('projection.center must be an object');
  }
  for (const [axis, limit] of [
    ['lat', 90],
    ['lng', MAX_LONGITUDE],
  ] as const) {
    const value: unknown = center[axis];
    if (
      value !== undefined &&
      !(typeof value === 'number' && value >= -limit && value <= limit)
    ) {
      throw new RangeError(
        `projection.center.${axis} must be between ${-limit} and ${limit}, got ${typeof value === 'number' ? value : typeof value}`,
      );
    }
  }
};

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
  projection,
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

  if (projection !== undefined) checkProjection(projection);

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

    // Only Mercator has no value at the poles.
    for (const [axis, limit] of [
      ['lat', projection && projection.name !== 'mercator' ? 90 : MAX_LATITUDE],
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

const getMap = (settings: MapSettings): MapData & { land: BoxedPolygon[] } => {
  const { countries = [], grid = DEFAULT_GRID } = settings;
  let { height, width, region } = settings;
  const projection = projectionOf(settings);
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

  // The box of the region on the plane: in Web Mercator, the one of its
  // corners; in another projection, dotted-map 3.1.0's box of the points
  // along its sides and its diagonal that the projection draws.
  const plane = projection && planar(mathsOf(projection), projection.center);
  let [X_MIN, Y_MIN] = toMercator(region.lng.min, region.lat.min);
  let [X_MAX, Y_MAX] = toMercator(region.lng.max, region.lat.max);
  if (plane) {
    [X_MIN, Y_MIN, X_MAX, Y_MAX] = bounds(plane.forward, region);
    // Written so that the infinite box of no point fails too.
    if (!(X_MAX - X_MIN > 0 && Y_MAX - Y_MIN > 0)) {
      throw new RangeError(
        `The ${projection.name} projection draws too little of the region to make a map: move the region or projection.center`,
      );
    }
  }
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

      const x0 = (localx / width) * X_RANGE + X_MIN;
      const y0 = Y_MAX - (localy / height) * Y_RANGE;
      const wgs84Point = plane ? plane.inverse(x0, y0) : fromMercator(x0, y0);
      // A cell off the projection's outline has no dot.
      if (!wgs84Point) continue;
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
    projection,
    rows: runsByRow,
    countries: [...countryIndex.keys()],
    countryRuns,
    poly, // the country polygons, for avoidOuterPins
    land, // the same polygons with their boxes, for the same feature
  };
};

type ComputedMap = ReturnType<typeof getMap>;

const getCacheKey = (settings: MapSettings) => {
  const {
    height = 0,
    width = 0,
    countries = [],
    region,
    grid = DEFAULT_GRID,
  } = settings;
  return [
    JSON.stringify(region),
    grid,
    height,
    width,
    JSON.stringify(countries),
    JSON.stringify(projectionOf(settings)),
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
      projection: args.projection && mathsOf(args.projection),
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
