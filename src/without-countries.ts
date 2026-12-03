import proj4 from 'proj4';
import inside from '@turf/boolean-point-in-polygon';
import { def } from './projection';

export interface Region {
  lat: { min: number; max: number };
  lng: { min: number; max: number };
}

export type Grid = 'vertical' | 'diagonal';

export type Shape = 'circle' | 'hexagon';

export interface SvgOptions {
  color?: string;
  radius?: number;
}

export interface Pin {
  lat: number;
  lng: number;
  data?: any;
  svgOptions?: SvgOptions;
}

export interface SvgSettings {
  shape?: Shape;
  color?: string;
  backgroundColor?: string;
  radius?: number;
}

export interface Point {
  x: number;
  y: number;
  lat: number;
  lng: number;
  data?: any;
  svgOptions?: SvgOptions;
}

/** Land outline used by `avoidOuterPins`, as produced by `getMapJSON`. */
export interface MultiPolygonFeature {
  type: 'Feature';
  geometry: { type: 'MultiPolygon'; coordinates: number[][][][] };
}

/** A precomputed map, for example `JSON.parse(getMapJSON(settings))`. */
export interface MapData {
  /** Typed as in 1.x; `getMapJSON` gives an object keyed by `"x;y"`. */
  points: Point[];
  X_MIN: number;
  Y_MAX: number;
  X_RANGE: number;
  Y_RANGE: number;
  region: Region;
  grid: Grid;
  width: number;
  height: number;
  ystep: number;
  poly?: MultiPolygonFeature;
}

export interface WithoutCountriesSettings {
  map: MapData;
  avoidOuterPins?: boolean;
}

export interface Image {
  region: Region;
  width: number;
  height: number;
}

/** What `new DottedMap()` and `new DottedMapWithoutCountries()` return. */
export interface DottedMapInstance {
  addPin(pin: Pin): Point;
  /** Returns `undefined` for a pin that `avoidOuterPins` rejects. */
  getPin(pin: Pin): Point;
  getPoints(): Point[];
  getSVG(settings: SvgSettings): string;
  image: Image;
}

// The 1.x type names; the aliases avoid self-references in the namespace.
type RegionType = Region;
type SvgOptionsType = SvgOptions;
type PinType = Pin;
type SvgSettingsType = SvgSettings;
type PointType = Point;

export declare namespace DottedMapWithoutCountriesLib {
  export type Region = RegionType;
  export type Map = MapData;
  export type Settings = WithoutCountriesSettings;
  export type SvgOptions = SvgOptionsType;
  export type Pin = PinType;
  export type SvgSettings = SvgSettingsType;
  export type Point = PointType;
}

type InsidePolygon = Parameters<typeof inside>[1];

// SVG sanitization functions to prevent XSS
const sanitizeColor = (color: unknown): string => {
  if (typeof color !== 'string') return '#000000';
  // Allow hex colors (#000, #000000), named colors, rgb(), rgba(), hsl(), hsla()
  const validColorRegex =
    /^(#[0-9A-Fa-f]{3,6}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)|rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*[\d.]+\s*\)|hsl\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*\)|hsla\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*,\s*[\d.]+\s*\)|transparent|currentColor|inherit|[a-zA-Z]+)$/;
  return validColorRegex.test(color.trim()) ? color.trim() : '#000000';
};

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// Every string written into an attribute goes through this one function,
// whatever filter ran before it.
const escapeAttribute = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);

// Every number written into the SVG is finite and comes from `Number`, which
// reads the whole value or none of it (`parseFloat` reads '5px' as 5).
const sanitizeRadius = (radius: unknown): number => {
  const num = Number(radius);
  return !Number.isFinite(num) || num < 0 || num > 1000 ? 0.5 : num;
};

const sanitizeNumericValue = (value: unknown, fallback = 0): number => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const notFinite = (field: string): TypeError =>
  new TypeError(`${field} must be a finite number`);

// Grids whose points passed `checkMap`. The main entry builds every map from
// one cached grid, and `addPin` writes pins into the grid it is given, also a
// pin with no `x` and `y` (one that `avoidOuterPins` rejects). So the points
// of a grid are checked once, when it is first used, not on every `new`.
const checkedPoints = new WeakSet<object>();

// `width` and `height` go into the viewBox and `x` and `y` into every dot. In
// the precomputed entry they come from the caller's JSON, so a value that is
// not a finite number is refused here, before a map exists.
const checkMap = (
  width: unknown,
  height: unknown,
  points: Record<string, Point>,
): void => {
  if (!Number.isFinite(width)) throw notFinite('map.width');
  if (!Number.isFinite(height)) throw notFinite('map.height');

  if (typeof points !== 'object' || points === null) {
    throw new TypeError('map.points must be an object');
  }
  if (checkedPoints.has(points)) return;
  for (const key of Object.keys(points)) {
    const point = points[key];
    if (!Number.isFinite(point?.x)) {
      throw notFinite(`map.points[${JSON.stringify(key)}].x`);
    }
    if (!Number.isFinite(point?.y)) {
      throw notFinite(`map.points[${JSON.stringify(key)}].y`);
    }
  }
  checkedPoints.add(points);
};

function createDottedMapWithoutCountries({
  map,
  avoidOuterPins = false,
}: WithoutCountriesSettings): DottedMapInstance {
  const {
    X_MIN,
    Y_MAX,
    X_RANGE,
    Y_RANGE,
    region,
    grid,
    width,
    height,
    ystep,
    poly, // polygon data for avoidOuterPins feature
  } = map;
  // An object keyed by grid position (from getMapJSON) or an array; pins are
  // added by key either way.
  const points = map.points as unknown as Record<string, Point>;
  checkMap(width, height, points);

  const mapInstance: DottedMapInstance = {
    addPin({ lat, lng, data, svgOptions }) {
      const pin = mapInstance.getPin({ lat, lng });
      const point = { ...pin, data, svgOptions };

      points[[point.x, point.y].join(';')] = point;

      return point;
    },
    getPin({ lat, lng }) {
      const [googleX, googleY] = proj4(def('GOOGLE'), [lng, lat]);
      if (avoidOuterPins && poly) {
        const wgs84Point = proj4(def('GOOGLE'), def('WGS84'), [
          googleX,
          googleY,
        ]);
        // Kept from 1.x: callers get undefined here although the type says Point.
        if (!inside(wgs84Point, poly as InsidePolygon))
          return undefined as unknown as Point;
      }
      let [rawX, rawY] = [
        (width * (googleX - X_MIN)) / X_RANGE,
        (height * (Y_MAX - googleY)) / Y_RANGE,
      ];
      const y = Math.round(rawY / ystep);
      if (y % 2 === 0 && grid === 'diagonal') {
        rawX -= 0.5;
      }
      const x = Math.round(rawX);
      let [localx, localy] = [x, Math.round(y) * ystep];
      if (y % 2 === 0 && grid === 'diagonal') {
        localx += 0.5;
      }

      const [localLng, localLat] = proj4(def('GOOGLE'), def('WGS84'), [
        (localx * X_RANGE) / width + X_MIN,
        Y_MAX - (localy * Y_RANGE) / height,
      ]);

      const pin = { x: localx, y: localy, lat: localLat, lng: localLng };

      return pin;
    },
    getPoints() {
      return Object.values(points);
    },
    getSVG({
      shape = 'circle',
      color = 'current',
      backgroundColor = 'transparent',
      radius = 0.5,
    }) {
      // Sanitize main parameters
      const sanitizedShape = ['circle', 'hexagon'].includes(shape)
        ? shape
        : 'circle';
      const sanitizedColor = sanitizeColor(color);
      const sanitizedBackgroundColor = sanitizeColor(backgroundColor);
      const sanitizedRadius = sanitizeRadius(radius);

      const getPoint = ({ x, y, svgOptions = {} }: Point) => {
        // Sanitize coordinates and options
        const sanitizedX = sanitizeNumericValue(x, 0);
        const sanitizedY = sanitizeNumericValue(y, 0);
        const pointRadius = sanitizeRadius(
          svgOptions.radius || sanitizedRadius,
        );
        const pointColor = sanitizeColor(svgOptions.color || sanitizedColor);

        if (sanitizedShape === 'circle') {
          return `<circle cx="${sanitizedX}" cy="${sanitizedY}" r="${pointRadius}" fill="${escapeAttribute(pointColor)}" />`;
        } else if (sanitizedShape === 'hexagon') {
          const sqrt3radius = Math.sqrt(3) * pointRadius;

          const polyPoints = [
            [sanitizedX + sqrt3radius, sanitizedY - pointRadius],
            [sanitizedX + sqrt3radius, sanitizedY + pointRadius],
            [sanitizedX, sanitizedY + 2 * pointRadius],
            [sanitizedX - sqrt3radius, sanitizedY + pointRadius],
            [sanitizedX - sqrt3radius, sanitizedY - pointRadius],
            [sanitizedX, sanitizedY - 2 * pointRadius],
          ];

          return `<polygon points="${polyPoints
            .map((point) => point.join(','))
            .join(' ')}" fill="${escapeAttribute(pointColor)}" />`;
        }
      };

      return `<svg viewBox="0 0 ${sanitizeNumericValue(width)} ${sanitizeNumericValue(height)}" xmlns="http://www.w3.org/2000/svg" style="background-color: ${escapeAttribute(sanitizedBackgroundColor)}">
        ${Object.values(points).map(getPoint).join('\n')}
      </svg>`;
    },
    image: {
      region,
      width,
      height,
    },
  };

  return mapInstance;
}

// A plain function, so `new` returns the instance object (methods do not rely
// on `this` and can be destructured), exactly as in 1.x.
const DottedMapWithoutCountries =
  createDottedMapWithoutCountries as unknown as {
    new (settings: WithoutCountriesSettings): DottedMapInstance;
  };
type DottedMapWithoutCountries = DottedMapInstance;

export default DottedMapWithoutCountries;
