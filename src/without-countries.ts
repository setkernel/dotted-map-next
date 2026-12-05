import inside from '@turf/boolean-point-in-polygon';
import { fromMercator, toMercator } from './projection';

export interface Region {
  lat: { min: number; max: number };
  lng: { min: number; max: number };
}

export type Grid = 'vertical' | 'diagonal';

export type Shape = 'circle' | 'hexagon';

export interface SvgOptions {
  color?: string;
  /**
   * This pin's size, in grid units: it means what the `radius` of `getSVG`
   * means. Default: twice the map's `radius`, so 0.6 with no option (1.x: the
   * map's `radius`).
   */
  radius?: number;
}

/** `TData` is the type of the pin's `data`: the type argument of its map. */
export interface Pin<TData = unknown> {
  lat: number;
  lng: number;
  data?: TData;
  svgOptions?: SvgOptions;
}

/** The look of one arc: each option left out takes the arc group's. */
export interface ArcSvgOptions {
  /** The arc's stroke. Default: the map's `color`. */
  color?: string;
  /** The width of the stroke, in grid units, 0 or more. Default: 0.3. */
  width?: number;
  /**
   * How far the middle of the arc is from the straight line between its
   * ends, as a fraction of that line's length: 0 draws the line, and a
   * negative curvature bows the arc the other way. A positive one bows it
   * toward the top of the map, or to the right for an arc straight up or
   * down. Default: 0.2.
   */
  curvature?: number;
}

/**
 * The argument of `addArc()`. `from` and `to` are places in degrees, as a
 * pin's `lat` and `lng` are, or points that the map's `addPin()` returned:
 * the arc then ends on that pin. `TData` is the type of the arc's `data`:
 * the type argument of its map.
 */
export interface Arc<TData = unknown> {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  data?: TData;
  svgOptions?: ArcSvgOptions;
}

/**
 * An arc as `addArc()` returns it: each end has the `lat` and `lng` it was
 * given, and the `x` and `y` where it is drawn, in full.
 */
export interface PlacedArc<TData = unknown> {
  from: { x: number; y: number; lat: number; lng: number };
  to: { x: number; y: number; lat: number; lng: number };
  data?: TData;
  svgOptions?: ArcSvgOptions;
}

export interface SvgSettings {
  shape?: Shape;
  color?: string;
  backgroundColor?: string;
  /**
   * The size of every dot, in grid units: one unit is the distance between
   * two neighbouring dots in a row, so a dot of radius 0.5 touches the next
   * one. For a circle it is the radius. For a hexagon it is the distance from
   * the centre to the middle of a side, so a hexagon wraps the circle of the
   * same radius (1.x: the corners were 2 × radius from the centre).
   * Default: 0.3 (1.x: 0.5).
   */
  radius?: number;
  /**
   * The map's name for a screen reader. With it the root has `role="img"` and
   * `aria-label`, and a `<title>` is its first child. Without it, or when it
   * is empty or only white space, the root has `aria-hidden="true"`.
   */
  title?: string;
  /**
   * A sentence that says what the map shows, in a `<desc>` after the
   * `<title>`. Written only with a `title`.
   */
  description?: string;
  /**
   * The `class` of the root `<svg>`, to size and theme the map with utility
   * classes or CSS modules. Trimmed and escaped. Without it, or when it is
   * empty or only white space, the root has no `class`. No other element of
   * the SVG has a `class` or an `id`.
   */
  className?: string;
  /**
   * A colour for the dots of each country it lists, by the country's code
   * (`{ FRA: '#e11d48' }`), for an SVG that page CSS cannot reach: a file, an
   * `<img>`, a CSS background. Each colour is checked as `color` is, and goes
   * on the country's `<g data-country>` as its `color`, with
   * `fill="currentColor"`, so page CSS on `data-country` still wins. No dot
   * and no pin gets a `fill` from it. The main entry throws the constructor's
   * `Invalid country codes: …` error for a code that is not in
   * `countries.geo.json`. A country with no dots on the map draws nothing.
   */
  countryColors?: Readonly<Record<string, string>>;
}

/**
 * The point of a pin, as `addPin()` and `getPin()` return it, and as
 * `getPoints()` returns a pin. `TData` is the type of its `data`.
 */
export interface Point<TData = unknown> {
  x: number;
  y: number;
  lat: number;
  lng: number;
  data?: TData;
  svgOptions?: SvgOptions;
}

/**
 * A dot of the grid, as `getPoints()` returns it: its position alone. The
 * fields it does not have are typed `undefined`, so a check such as
 * `point.lat !== undefined` tells a pin's `Point` from it.
 */
export interface GridDot {
  x: number;
  y: number;
  lat?: undefined;
  lng?: undefined;
  data?: undefined;
  svgOptions?: undefined;
}

/** Land outline used by `avoidOuterPins`, as produced by `getMapJSON`. */
export interface MultiPolygonFeature {
  type: 'Feature';
  geometry: { type: 'MultiPolygon'; coordinates: number[][][][] };
}

/** A precomputed map: `JSON.parse(getMapJSON(settings))`. */
export interface MapData {
  /**
   * The format of the map. `getMapJSON` of 2.x writes 2, and a map with no
   * version (1.x wrote none) or with another one is refused.
   */
  version: 2;
  grid: Grid;
  width: number;
  height: number;
  region: Region;
  /**
   * The dots: one array for each row of the grid, from the top. A row holds
   * its runs of dots from the left, two numbers for each run: the column of
   * its first dot, then the number of dots in it.
   */
  rows: number[][];
  /**
   * The countries that have dots, as the ids of `countries.geo.json`
   * (ISO 3166-1 alpha-3 codes in capitals, such as `FRA`), in the order of
   * their first dot in `rows`. `getSVG` draws the dots of each one in a
   * `<g data-country="…">`. A map with no `countries` and no `countryRuns`
   * has its dots drawn in one `<g>` with no `data-country`.
   */
  countries?: string[];
  /**
   * The country of each dot, in the order of `rows`, as runs: two numbers for
   * each run, the index of its country in `countries`, then the number of
   * dots in it. Together the runs cover every dot of `rows`.
   */
  countryRuns?: number[];
  /**
   * The country polygons. `getMapJSON` writes them only when it is given
   * `avoidOuterPins: true`.
   */
  poly?: MultiPolygonFeature;
}

export interface WithoutCountriesSettings {
  /**
   * Read and never changed. Its dots are read once, for the first map built
   * from the object: a change made to it after that may not be seen.
   */
  map: MapData;
  /** Needs `map.poly`: the constructor throws when the map has none. */
  avoidOuterPins?: boolean;
}

export interface Image {
  region: Region;
  /**
   * The size of the grid, in grid units, as it was asked for. It is not the
   * size of the `viewBox`, which starts at -0.5 and ends half a unit after
   * the last column and the last row.
   */
  width: number;
  height: number;
}

/**
 * What a map does: the `DottedMap` class of each entry implements it.
 * `TData` is the type of a pin's `data`.
 */
export interface DottedMapInstance<TData = unknown> {
  /**
   * Stores the pin on the grid cell nearest to it and returns its point.
   * Returns `undefined` and stores nothing for a pin that `avoidOuterPins`
   * rejects. Throws as `getPin` does, and as `getSVG` does for a colour or a
   * radius in `svgOptions` that cannot be drawn. A pin outside the map's
   * region is stored like any other: its `x` or `y` is outside the viewBox.
   */
  addPin(pin: Pin<TData>): Point<TData> | undefined;
  /**
   * Returns the point of the grid cell nearest to the pin, and `undefined`
   * for a pin that `avoidOuterPins` rejects. Throws a `TypeError` when `lat`
   * or `lng` is not a finite number, and a `RangeError` when `lat` is outside
   * the Web Mercator range (±85.0511287798066) or `lng` outside ±180.
   */
  getPin(pin: Pin<TData>): Point<TData> | undefined;
  /**
   * Stores an arc from `from` to `to` and returns it. `getSVG` draws it as a
   * curve that starts and ends exactly where the two places fall on the map,
   * not on the grid cell a pin there snaps to. An end that is a point this
   * map's `addPin` returned is on that pin's cell, where `getSVG` draws the
   * pin, at the edge of the map too. `avoidOuterPins` does not
   * apply to it, and an end outside the map's region is outside the viewBox.
   * Throws as `getPin` does for each `lat` and `lng` (named `from.lat` …
   * `to.lng`), and as `getSVG` does for an `svgOptions` that cannot be drawn.
   */
  addArc(arc: Arc<TData>): PlacedArc<TData>;
  /**
   * Every point of the map: each dot of the grid, as `{ x, y }`, or the pin
   * on its cell, then the pins on cells that have no dot. Only a pin has
   * `lat`, `lng`, `data` and `svgOptions`.
   */
  getPoints(): (GridDot | Point<TData>)[];
  /**
   * Writes the map as an SVG string. With no argument, every setting has its
   * default: circles of radius 0.3 in `currentColor`. The colour is the `fill`
   * of the one `<g>` that holds the dots, and a number is written with at most
   * 3 decimals: `getPoints()` has every position in full. Throws a `TypeError`
   * or a `RangeError` that names the option when a `shape`, `color`,
   * `backgroundColor` or `radius`, a colour of `countryColors`, or a point's
   * or an arc's `svgOptions`, cannot be drawn, a `TypeError` when a `title`, a
   * `description` or a `className` is not a string, and one when
   * `countryColors` is not an object.
   */
  getSVG(settings?: SvgSettings): string;
  image: Image;
}

// The 1.x type names; the aliases avoid self-references in the namespace.
type RegionType = Region;
type SvgOptionsType = SvgOptions;
type PinType<TData> = Pin<TData>;
type SvgSettingsType = SvgSettings;
type PointType<TData> = Point<TData>;

// eslint-disable-next-line @typescript-eslint/no-namespace -- the 1.x type names
export declare namespace DottedMapWithoutCountriesLib {
  export type Region = RegionType;
  export type Map = MapData;
  export type Settings = WithoutCountriesSettings;
  export type SvgOptions = SvgOptionsType;
  export type Pin<TData = unknown> = PinType<TData>;
  export type SvgSettings = SvgSettingsType;
  export type Point<TData = unknown> = PointType<TData>;
}

type InsidePolygon = Parameters<typeof inside>[1];

// A dot of the grid, and the id of its country, which `getPoints()` leaves
// out.
type Dot = GridDot & { country?: string };

// The error for a value that an option refuses. It shows a string in quotes,
// a number as it is, and the type of anything else. Unless `Kind` says which,
// it is a RangeError for a string and a TypeError for any other type.
const refused = (
  option: string,
  rule: string,
  value: unknown,
  Kind = typeof value === 'string' ? RangeError : TypeError,
): Error =>
  new Kind(
    `${option} must be ${rule}, got ${
      typeof value === 'string'
        ? JSON.stringify(value)
        : typeof value === 'number'
          ? value
          : typeof value
    }`,
  );

// A hex colour of 3, 4, 6 or 8 digits, or a word of letters: a named colour,
// `currentColor`, `transparent`, `inherit`.
const HEX_OR_WORD = /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|[a-z]+)$/i;
// A CSS colour function, or `var()`, with nothing inside but letters, digits,
// spaces, brackets and `. , % / + - #`.
const COLOR_FUNCTION =
  /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|var)\([a-z\d .,%/+\-#()]*\)$/i;

const isColor = (color: string): boolean => {
  if (HEX_OR_WORD.test(color)) return true;
  if (!COLOR_FUNCTION.test(color) || /url\(/i.test(color)) return false;
  // The brackets are balanced: the function's own bracket closes at the end
  // of the value and not before.
  let depth = 0;
  for (let i = 0; i < color.length; i += 1) {
    if (color[i] === '(') depth += 1;
    else if (color[i] === ')' && --depth === 0) return i === color.length - 1;
  }
  return false;
};

// These checks are for correct output: a value that is not a colour, a radius
// or a shape throws an error that names its option, and nothing is drawn in
// its place. `escapeAttribute` stays the security boundary.
const checkColor = (option: string, value: unknown): string => {
  const color = typeof value === 'string' ? value.trim() : value;
  if (typeof color !== 'string' || !isColor(color)) {
    throw refused(option, 'a CSS colour', value);
  }
  return color;
};

// The colour of each country that `countryColors` names, by its code, each
// checked as `color` is. The main entry checks the codes too: this entry has
// no list of them, and a code that no group has colours nothing.
const checkCountryColors = (value: unknown): Map<string, string> => {
  const colors = new Map<string, string>();
  if (value === undefined) return colors;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw refused('countryColors', 'an object', value, TypeError);
  }
  for (const [code, color] of Object.entries(value)) {
    colors.set(code, checkColor(`countryColors.${code}`, color));
  }
  return colors;
};

const checkFinite = (option: string, value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw refused(option, 'a finite number', value, TypeError);
  }
  return value;
};

const checkRadius = (option: string, value: unknown): number => {
  if (checkFinite(option, value) < 0) {
    throw refused(option, '0 or more', value, RangeError);
  }
  return value as number;
};

// A pin's own colour and radius; each is `undefined` where the pin sets none.
// `addPin` checks them, so the error points at the pin. `getSVG` checks them
// again as it writes them: a point may have changed since.
const checkSvgOptions = (svgOptions: SvgOptions): SvgOptions => {
  const { color, radius } = svgOptions;
  return {
    color: color === undefined ? color : checkColor('svgOptions.color', color),
    radius:
      radius === undefined ? radius : checkRadius('svgOptions.radius', radius),
  };
};

// An arc's own colour, width and curvature, checked as a pin's are: by
// `addArc`, then again by `getSVG`.
const checkArcOptions = ({
  color,
  width,
  curvature,
}: ArcSvgOptions): ArcSvgOptions => ({
  color: color === undefined ? color : checkColor('svgOptions.color', color),
  width: width === undefined ? width : checkRadius('svgOptions.width', width),
  curvature:
    curvature === undefined
      ? curvature
      : checkFinite('svgOptions.curvature', curvature),
});

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// Every string written into the SVG, in an attribute or as text, goes through
// this one function, whatever filter ran before it.
const escapeAttribute = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);

// What XML 1.0 cannot hold, not even as `&#0;`: the control characters other
// than tab, line feed and carriage return, half a surrogate pair, U+FFFE and
// U+FFFF. One of them stops an XML parser, and the map in a file or an
// `<img>` is then not drawn at all.
const NOT_XML = /[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

// A `title`, a `description` or a `className` as it is written, in an
// attribute or as text.
// It is free text: cleaned and escaped, and never refused for what it says.
// '' when there is none: left out, empty or only white space.
const checkText = (option: string, value: unknown): string => {
  if (value === undefined) return '';
  if (typeof value !== 'string') throw refused(option, 'a string', value);
  return escapeAttribute(value.replace(NOT_XML, '').trim());
};

// A coordinate written into the SVG is finite and comes from `Number`, which
// reads the whole value or none of it (`parseFloat` reads '5px' as 5). The
// viewBox height goes through it too, in `short`: the constructor took
// `width` and `height` only as finite numbers, but on the diagonal grid, where
// a row is less than a unit high, the row count of a `height` close to
// `Number.MAX_VALUE` is not finite. The viewBox width comes from `width`
// alone, so it needs none of this.
const sanitizeNumericValue = (value: unknown): number => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

// A number as the SVG holds it: with at most 3 decimals, a thousandth of the
// distance between two dots, which no render shows. On the diagonal grid a
// `y` is a multiple of √3 / 2, and takes 17 digits when it is written whole.
// `getPoints()` keeps every digit. Every number of a dot, a pin or the viewBox
// is written through it, so each is finite: one past 1.8e305, where the
// product is not finite, is written as 0.
const short = (value: number): number =>
  sanitizeNumericValue(Math.round(value * 1000) / 1000);

const notFinite = (field: string): TypeError =>
  new TypeError(`${field} must be a finite number`);

// Web Mercator's latitude limit: the projection has no value at the poles.
const MAX_LATITUDE = 85.0511287798066;
const MAX_LONGITUDE = 180;

// A pin's `lat` or `lng`, or an arc's `from.lat` …, checked before it is
// projected: the maths takes any number, and gives NaN or a position off the
// map for one out of range.
const checkCoordinate = (
  field: string,
  value: unknown,
  limit: number,
): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    const got = typeof value === 'number' ? value : typeof value;
    throw new TypeError(`${field} must be a finite number, got ${got}`);
  }
  if (value < -limit || value > limit) {
    throw refused(field, `between ${-limit} and ${limit}`, value, RangeError);
  }
  return value;
};

// The most dots one map holds: the main entry builds no grid with more cells.
// A run is two numbers whatever its length, so without a limit a few bytes of
// `rows` could ask for any number of dots.
const MAX_DOTS = 1_000_000;

// The dots of each map that was read. The main entry builds every map from one
// cached grid, and a map only reads its dots. So the rows of a map are checked
// and turned into dots once, when it is first used: a map from the cache then
// costs no walk over every dot.
const dotsOf = new WeakMap<MapData, Dot[]>();

// The dots of `rows`, each where the main entry put it. In the precomputed
// entry `rows` comes from the caller's JSON, so a row that is not made of runs
// of whole columns, each after the run before, is refused here, before a map
// exists: the `x` and `y` of every dot are finite numbers, and no cell has
// two dots.
const readDots = ({ rows, grid }: MapData, ystep: number): Dot[] => {
  if (!Array.isArray(rows)) throw new TypeError('map.rows must be an array');
  const dots: Dot[] = [];
  rows.forEach((runs, row) => {
    const shift = row % 2 === 0 && grid === 'diagonal' ? 0.5 : 0;
    // The first column that the next run may start in.
    let free = 0;
    // A row that is not an array is read as one run with no numbers.
    const numbers: number[] = Array.isArray(runs) ? runs : [NaN];
    for (let i = 0; i < numbers.length; i += 2) {
      const start = numbers[i];
      const length = numbers[i + 1];
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(length) ||
        start < free ||
        length < 1
      ) {
        throw new TypeError(
          `map.rows[${row}] must be pairs of a column and a number of dots, each run after the one before`,
        );
      }
      if (dots.length + length > MAX_DOTS) {
        throw new RangeError(`map.rows must hold at most ${MAX_DOTS} dots`);
      }
      // Counted, not `column < free`: past 2 ** 53 a column plus one is the
      // same column.
      for (let dot = 0; dot < length; dot += 1) {
        dots.push({ x: start + dot + shift, y: row * ystep } as Dot);
      }
      free = start + length;
    }
  });
  return dots;
};

// Gives each dot the country that `countries` and `countryRuns` give it. A
// map with neither, such as one written before `getMapJSON` wrote them,
// leaves every dot without one. In the precomputed entry both come from the caller's
// JSON, so they are checked here: each dot is in exactly one run, and the id
// of each run's country is letters, digits and `-`, as the ids of
// `countries.geo.json` are (Kosovo is `CS-KM`).
const readCountries = ({ countries, countryRuns }: MapData, dots: Dot[]) => {
  if (countries === undefined && countryRuns === undefined) return;
  // Something that is not an array is read as one run with no numbers.
  const runs = Array.isArray(countryRuns) ? countryRuns : [NaN];
  let dot = 0;
  let i = 0;
  for (; i < runs.length; i += 2) {
    const length = runs[i + 1];
    // An index that is not one of `countries` gives no string.
    const country = Array.isArray(countries) ? countries[runs[i]] : undefined;
    if (
      typeof country !== 'string' ||
      !/^[\w-]+$/.test(country) ||
      !Number.isInteger(length) ||
      length < 1 ||
      dot + length > dots.length
    ) {
      break;
    }
    for (const end = dot + length; dot < end; dot += 1) {
      dots[dot].country = country;
    }
  }
  // A run that was refused, or dots left with no run.
  if (i < runs.length || dot < dots.length) {
    throw new TypeError(
      'map.countries and map.countryRuns must give each dot a country code',
    );
  }
};

function createDottedMapWithoutCountries<TData>({
  map,
  avoidOuterPins = false,
}: WithoutCountriesSettings): DottedMapInstance<TData> {
  const {
    version,
    grid,
    width,
    height,
    region,
    poly, // polygon data for avoidOuterPins feature
  } = map;
  // Every field comes from the caller's JSON in the precomputed entry, so each
  // one a map reads is checked here, before a map exists. 1.x wrote no
  // version, and its maps are refused by that.
  if (version !== 2) {
    throw new Error(
      `${refused('map.version', '2', version).message}: regenerate the map with getMapJSON from 2.x`,
    );
  }
  // `width` and `height` go into the viewBox.
  if (!Number.isFinite(width)) throw notFinite('map.width');
  if (!Number.isFinite(height)) throw notFinite('map.height');
  if (grid !== 'vertical' && grid !== 'diagonal') {
    throw refused('map.grid', "'vertical' or 'diagonal'", grid);
  }

  // What follows from the fields is rebuilt as the main entry computed it:
  // the row height, the corners of the region in Web Mercator, and the dots.
  const ystep = grid === 'diagonal' ? Math.sqrt(3) / 2 : 1;
  const corner = (bound: 'min' | 'max') => {
    for (const axis of ['lng', 'lat'] as const) {
      if (!Number.isFinite(region?.[axis]?.[bound])) {
        throw notFinite(`map.region.${axis}.${bound}`);
      }
    }
    return toMercator(region.lng[bound], region.lat[bound]);
  };
  const [X_MIN, Y_MIN] = corner('min');
  const [X_MAX, Y_MAX] = corner('max');
  const X_RANGE = X_MAX - X_MIN;
  const Y_RANGE = Y_MAX - Y_MIN;
  // Never written to: every map built from this `map` shares the dots.
  let dots = dotsOf.get(map);
  if (!dots) {
    dots = readDots(map, ystep);
    readCountries(map, dots);
    dotsOf.set(map, dots);
  }
  // 1.x ignored `avoidOuterPins` here, and placed every pin.
  if (avoidOuterPins && !poly) {
    throw new Error(
      'avoidOuterPins needs map.poly: pass avoidOuterPins: true to getMapJSON',
    );
  }
  // A grid from the main entry also has the polygons of `poly` one by one,
  // each with its bounding box as a GeoJSON `bbox`: the point-in-polygon test
  // reads it, and leaves a polygon whose box does not hold the pin. A
  // precomputed map has `poly` alone, and one test against all of it.
  const { land = [poly as InsidePolygon] } = map as { land?: InsidePolygon[] };
  // This map's own pins, by cell, and its own arcs, in the order they were
  // added.
  const pins = new Map<string, Point<TData>>();
  const arcs: PlacedArc<TData>[] = [];
  // Every point this map's `addPin` returned. An arc that ends on one ends on
  // its pin's cell: on an edge cell past 180° of longitude or past the
  // latitude limit, the cell's `lat` and `lng` are a place on the far side of
  // the map, or just out of range.
  const addedPoints = new WeakSet<object>();

  // Where `lng` and `lat` fall on this map, in grid units: a pin snaps from
  // there to the nearest cell, and an arc ends there.
  const project = (lng: number, lat: number): [number, number] => {
    const [googleX, googleY] = toMercator(lng, lat);
    return [
      (width * (googleX - X_MIN)) / X_RANGE,
      (height * (Y_MAX - googleY)) / Y_RANGE,
    ];
  };

  // An end of an arc: its place, checked as a pin's is, and its position.
  // A map whose region has no width or no height gives it none, as it gives
  // a pin none. The point of a pin of this map gives its cell.
  const arcEnd = (end: 'from' | 'to', place?: { lat: number; lng: number }) => {
    if (place && addedPoints.has(place)) {
      const { x, y, lat, lng } = place as Point<TData>;
      return { x, y, lat, lng };
    }
    const lat = checkCoordinate(`${end}.lat`, place?.lat, MAX_LATITUDE);
    const lng = checkCoordinate(`${end}.lng`, place?.lng, MAX_LONGITUDE);
    const [x, y] = project(lng, lat);
    if (!Number.isFinite(x + y)) {
      throw notFinite("the arc's position on this map");
    }
    return { x, y, lat, lng };
  };

  // The viewBox holds every dot of the grid whole, up to a radius of 0.5. The
  // first column and the first row have their centres at 0, so it starts half
  // a unit before them, and it ends half a unit after the last ones. On the
  // diagonal grid every other row is half a unit further right, and the rows
  // are `ystep` apart.
  //
  // The grid has a row for each `row * ystep < height`. The division can round
  // to the other side of a whole number when `height` is a whole number of
  // rows, or one float away from it, so the count is set right by that test.
  let rows = Math.ceil(height / ystep);
  if ((rows - 1) * ystep >= height) rows -= 1;
  else if (rows * ystep < height) rows += 1;
  // The last column's centre is at `Math.ceil(width) - 1`, or half a unit
  // more on the diagonal grid, and the last row's is at `(rows - 1) * ystep`.
  // The viewBox is one unit more than each. Only its height can be other than
  // a finite number (see `sanitizeNumericValue`).
  const boxWidth = Math.ceil(width) + (grid === 'diagonal' ? 0.5 : 0);
  const viewBox = `-0.5 -0.5 ${boxWidth} ${short((rows - 1) * ystep + 1)}`;

  // The cell (column, row) of a drawn position. On a diagonal grid the two
  // differ: x is half a column further on even rows, and y is the row * ystep.
  const cellKey = ({ x, y }: { x: number; y: number }) => {
    const row = Math.round(y / ystep);
    const column = Math.round(
      row % 2 === 0 && grid === 'diagonal' ? x - 0.5 : x,
    );
    return `${column};${row}`;
  };

  // Every point of this map: each dot of the grid, or the pin on its cell,
  // then the pins on cells that have no dot.
  const mergePoints = (ownDot: (dot: Dot) => Dot): (Dot | Point<TData>)[] => {
    if (pins.size === 0) return dots.map(ownDot);
    const unplaced = new Map(pins);
    const points = dots.map((dot) => {
      const key = cellKey(dot);
      const pin = unplaced.get(key);
      if (pin === undefined) return ownDot(dot);
      unplaced.delete(key);
      return pin;
    });
    return points.concat([...unplaced.values()]);
  };

  const mapInstance: DottedMapInstance<TData> = {
    addPin(pin) {
      const placed = mapInstance.getPin(pin);
      if (pin.svgOptions) checkSvgOptions(pin.svgOptions);
      // Nothing is stored for a pin that has no position.
      if (placed === undefined) return undefined;
      const point = { ...placed, data: pin.data, svgOptions: pin.svgOptions };

      pins.set(cellKey(point), point);
      addedPoints.add(point);

      return point;
    },
    getPin(pin) {
      // `pin?.`: a call with no argument names `lat` too.
      const lat = checkCoordinate('lat', pin?.lat, MAX_LATITUDE);
      const lng = checkCoordinate('lng', pin?.lng, MAX_LONGITUDE);
      if (avoidOuterPins) {
        if (!land.some((polygon) => inside([lng, lat], polygon))) {
          return undefined;
        }
      }
      let [rawX, rawY] = project(lng, lat);
      const y = Math.round(rawY / ystep);
      if (y % 2 === 0 && grid === 'diagonal') {
        rawX -= 0.5;
      }
      const x = Math.round(rawX);
      let [localx, localy] = [x, Math.round(y) * ystep];
      if (y % 2 === 0 && grid === 'diagonal') {
        localx += 0.5;
      }

      const cellX = (localx * X_RANGE) / width + X_MIN;
      const cellY = Y_MAX - (localy * Y_RANGE) / height;
      // The cell comes from the map's region. One with no width or no height,
      // or with a latitude that has no value on the projection, gives the pin
      // no position. It is refused here, so `addPin` never stores a pin at
      // NaN. The sum is finite only when both parts are.
      if (!Number.isFinite(cellX + cellY)) {
        throw notFinite("the pin's position on this map");
      }
      const [localLng, localLat] = fromMercator(cellX, cellY);

      return { x: localx, y: localy, lat: localLat, lng: localLng };
    },
    addArc(arc) {
      // `arc?.`: a call with no argument names `from.lat`, as `getPin` does.
      const placed = {
        from: arcEnd('from', arc?.from),
        to: arcEnd('to', arc?.to),
        data: arc.data,
        svgOptions: arc.svgOptions,
      };
      if (arc.svgOptions) checkArcOptions(arc.svgOptions);
      arcs.push(placed);
      return placed;
    },
    getPoints() {
      // Dots are copied, so a caller who changes one changes no other map.
      // The copy has the position alone: the country is for `getSVG`.
      return mergePoints(({ x, y }) => ({ x, y }));
    },
    getSVG({
      shape = 'circle',
      color = 'currentColor',
      backgroundColor = 'transparent',
      radius = 0.3,
      title,
      description,
      className,
      countryColors,
    } = {}) {
      if (shape !== 'circle' && shape !== 'hexagon') {
        throw refused('shape', "'circle' or 'hexagon'", shape);
      }
      const mapColor = checkColor('color', color);
      const mapBackgroundColor = checkColor('backgroundColor', backgroundColor);
      const colors = checkCountryColors(countryColors);
      const mapRadius = checkRadius('radius', radius);
      const name = checkText('title', title);
      const about = checkText('description', description);
      const classes = checkText('className', className);

      // The pins are told from the dots by identity: a pin may have no
      // `svgOptions`, as a dot has none.
      const pinPoints = new Set<Dot | Point<TData>>(pins.values());

      const getPoint = (point: Dot | Point<TData>) => {
        const { x, y, svgOptions } = point;
        const sanitizedX = sanitizeNumericValue(x);
        const sanitizedY = sanitizeNumericValue(y);
        // A pin with no radius of its own is drawn at twice the map's, so
        // that it can be seen among the dots. A radius of 0 is its own: only
        // `undefined` takes the default.
        const own = svgOptions && checkSvgOptions(svgOptions);
        const pointRadius =
          own?.radius ?? (pinPoints.has(point) ? 2 : 1) * mapRadius;
        // The group around the points holds the map's colour, so only a pin
        // that sets its own colour has a `fill`. A colour is never ''.
        const fill = own?.color ? ` fill="${escapeAttribute(own.color)}"` : '';

        if (shape === 'circle') {
          return `<circle cx="${short(sanitizedX)}" cy="${short(sanitizedY)}" r="${short(pointRadius)}"${fill}/>`;
        } else {
          // The radius is the distance from the centre to the middle of a
          // side, so the hexagon wraps the circle of the same radius: its
          // left and right sides are `radius` away, and each side is
          // 2 × radius / √3 long. On the diagonal grid, hexagons of radius 0.5
          // tile edge to edge. 1.x put the corners 2 × radius from the centre.
          const halfSide = pointRadius / Math.sqrt(3);

          const polyPoints = [
            [sanitizedX + pointRadius, sanitizedY - halfSide],
            [sanitizedX + pointRadius, sanitizedY + halfSide],
            [sanitizedX, sanitizedY + 2 * halfSide],
            [sanitizedX - pointRadius, sanitizedY + halfSide],
            [sanitizedX - pointRadius, sanitizedY - halfSide],
            [sanitizedX, sanitizedY - 2 * halfSide],
          ];

          return `<polygon points="${polyPoints
            .map((point) => point.map(short).join(','))
            .join(' ')}"${fill}/>`;
        }
      };

      // The hooks for the page's CSS and scripts: the dots of each country in
      // a `<g data-country="…">` of their own, in the order of the country's
      // first dot, then every pin in one `<g data-pin="">`. A group costs one
      // element for each country, where an attribute would cost one for each
      // dot. A map with no country data has its dots in one `<g>`. The pin
      // group is written on a map with no pin too, so the markup has the
      // same shape whatever pins the map has.
      const groups = new Map<string | undefined, string>();
      let pinGroup = '';
      for (const point of mergePoints((dot) => dot)) {
        if (pinPoints.has(point)) {
          pinGroup += getPoint(point);
        } else {
          const { country } = point as Dot;
          groups.set(country, (groups.get(country) ?? '') + getPoint(point));
        }
      }

      // Most of the SVG is its dots, thousands of them, so each is written
      // short: the map's colour once, on the one group that holds every
      // other group, and no white space between two elements. That group is
      // closed where the root is.
      const drawn = [`<g fill="${escapeAttribute(mapColor)}">`];
      // A country's id is never '': `readCountries` refuses it. A colour of
      // `countryColors` is the group's `color`, and its `fill` is
      // `currentColor`: the group of the map's colour may have another fill.
      // Page CSS that sets `color` or `fill` on the group still wins over both.
      groups.forEach((dots, country) => {
        let hook = '';
        if (country) {
          hook = ` data-country="${escapeAttribute(country)}"`;
          const own = colors.get(country);
          if (own) {
            hook += ` fill="currentColor" color="${escapeAttribute(own)}"`;
          }
        }
        drawn.push(`<g${hook}>${dots}</g>`);
      });
      drawn.push(`<g data-pin="">${pinGroup}</g>`);
      // Every arc in one `<g data-arc="">` after the pins, which holds the
      // stroke of an arc that sets none: the map's colour, 0.3 wide. Only a
      // map with an arc has the group, so a map with none is drawn as it was
      // before arcs. Each arc is a quadratic curve: its control point is on
      // the line square to the chord through its middle, twice the
      // curvature times the chord's length from it, so that the middle of
      // the curve is the curvature times that length from the chord, toward
      // the top of the map for a positive curvature (to the right for a
      // chord straight up or down). `pathLength="1"` makes the whole curve 1
      // long to CSS: a `stroke-dasharray` and `stroke-dashoffset` animate its
      // drawing with no script.
      if (arcs.length > 0) {
        let arcGroup = '';
        for (const { from, to, svgOptions } of arcs) {
          const own = svgOptions && checkArcOptions(svgOptions);
          const [x1, y1, x2, y2] = [from.x, from.y, to.x, to.y].map(
            sanitizeNumericValue,
          );
          const curvature = own?.curvature ?? 0.2;
          const bow =
            x2 < x1 || (x2 === x1 && y2 < y1) ? -2 * curvature : 2 * curvature;
          const d = [
            x1,
            y1,
            (x1 + x2) / 2 + bow * (y2 - y1),
            (y1 + y2) / 2 - bow * (x2 - x1),
            x2,
            y2,
          ].map(short);
          const stroke = own?.color
            ? ` stroke="${escapeAttribute(own.color)}"`
            : '';
          const strokeWidth =
            own?.width === undefined
              ? ''
              : ` stroke-width="${short(own.width)}"`;
          arcGroup += `<path d="M${d[0]} ${d[1]}Q${d[2]} ${d[3]} ${d[4]} ${d[5]}" pathLength="1"${stroke}${strokeWidth}/>`;
        }
        drawn.push(
          `<g data-arc="" fill="none" stroke="${escapeAttribute(mapColor)}" stroke-width="0.3" stroke-linecap="round">${arcGroup}</g>`,
        );
      }
      // The background is part of the drawing: a rectangle over the whole
      // viewBox, from its origin, under the dots, and none for `transparent`,
      // the default. A `style` attribute on the root is refused by a
      // Content-Security-Policy whose `style-src` has no 'unsafe-inline', and
      // dropped by tools that convert the SVG.
      if (!/^transparent$/i.test(mapBackgroundColor)) {
        drawn.unshift(
          `<rect x="-0.5" y="-0.5" width="100%" height="100%" fill="${escapeAttribute(mapBackgroundColor)}"/>`,
        );
      }

      // A map with a name is one image to a screen reader: the name, then the
      // description, and none of the dots. A map with no name is decoration,
      // and hidden: its thousands of unnamed shapes are not read out.
      let accessibility = 'aria-hidden="true"';
      if (name) {
        if (about) drawn.unshift(`<desc>${about}</desc>`);
        drawn.unshift(`<title>${name}</title>`);
        accessibility = `role="img" aria-label="${name}"`;
      }

      // The root is the one element with a `class`: the caller's, when there
      // is one.
      const root = classes ? ` class="${classes}"` : '';

      return `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg"${root} ${accessibility}>${drawn.join('')}</g></svg>`;
    },
    image: {
      // A copy: the region belongs to the caller's map or to the cached grid.
      region: { ...region, lat: { ...region.lat }, lng: { ...region.lng } },
      width,
      height,
    },
  };

  return mapInstance;
}

// The methods of each map as `createDottedMapWithoutCountries` made them:
// closures over the map's grid and its pins. A WeakMap holds them and not a
// private field: the build's target, ES2020, has none, and each would be
// written as a WeakMap with helper code that this small entry then carries.
const closures = new WeakMap<object, unknown>();
const closuresOf = <TData>(map: DottedMap<TData>) =>
  closures.get(map) as DottedMapInstance<TData>;

/**
 * A dotted map drawn from a precomputed grid. `TData` is the type of a pin's
 * `data`: `new DottedMap<{ name: string }>({ map })`.
 */
export class DottedMap<TData = unknown> implements DottedMapInstance<TData> {
  image: Image;

  constructor(settings: WithoutCountriesSettings) {
    const own = createDottedMapWithoutCountries<TData>(settings);
    closures.set(this, own);
    // A 1.x map was a plain object, and its methods needed no `this`. Each
    // method is bound to its map, so one that is read off the map works as it
    // did: `const { getSVG } = map`, `places.map(map.addPin)`.
    this.addPin = this.addPin.bind(this);
    this.getPin = this.getPin.bind(this);
    this.addArc = this.addArc.bind(this);
    this.getPoints = this.getPoints.bind(this);
    this.getSVG = this.getSVG.bind(this);
    this.image = own.image;
  }

  addPin(pin: Pin<TData>): Point<TData> | undefined {
    return closuresOf(this).addPin(pin);
  }

  getPin(pin: Pin<TData>): Point<TData> | undefined {
    return closuresOf(this).getPin(pin);
  }

  addArc(arc: Arc<TData>): PlacedArc<TData> {
    return closuresOf(this).addArc(arc);
  }

  getPoints(): (GridDot | Point<TData>)[] {
    return closuresOf(this).getPoints();
  }

  getSVG(settings?: SvgSettings): string {
    return closuresOf(this).getSVG(settings);
  }
}

export default DottedMap;
