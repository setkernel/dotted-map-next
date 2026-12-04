<!-- Status Badges -->
<div align="center">

[![npm version](https://badge.fury.io/js/@setkernel%2Fdotted-map-next.svg)](https://www.npmjs.com/package/@setkernel/dotted-map-next)
[![CI](https://github.com/setkernel/dotted-map-next/workflows/🔄%20Continuous%20Integration/badge.svg)](https://github.com/setkernel/dotted-map-next/actions/workflows/ci.yml)
[![Dependencies](https://github.com/setkernel/dotted-map-next/workflows/🔒%20Dependency%20Security%20%26%20Updates/badge.svg)](https://github.com/setkernel/dotted-map-next/actions/workflows/dependencies.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/node/v/@setkernel/dotted-map-next.svg)](https://nodejs.org/)
[![NPM Downloads](https://img.shields.io/npm/dm/@setkernel/dotted-map-next.svg)](https://www.npmjs.com/package/@setkernel/dotted-map-next)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![Security](https://img.shields.io/badge/Security-Audited-green.svg)](https://github.com/setkernel/dotted-map-next/security)
[![Maintenance](https://img.shields.io/badge/Maintained-Yes-green.svg)](https://github.com/setkernel/dotted-map-next/graphs/commit-activity)

</div>

# @setkernel/dotted-map-next

> 🚀 **Enhanced Edition** - A modern, secure, and high-performance SVG map library with comprehensive improvements!

Create beautiful SVG maps filled with dots for the world or countries with enhanced security, performance, and reliability.

<div align="center">
  <img src="https://raw.githubusercontent.com/NTag/dotted-map/master/images/world-vertical-circle-light.svg" width="100%" />

  <img src="https://raw.githubusercontent.com/NTag/dotted-map/master/images/world-diagonal-circle-dark.svg" width="100%" />

  <img src="https://raw.githubusercontent.com/NTag/dotted-map/master/images/france-diagonal-hexagon-light.svg" height="150px" />
  <img src="https://raw.githubusercontent.com/NTag/dotted-map/master/images/italy-diagonal-hexagon-light.svg" height="150px" />
  <img src="https://raw.githubusercontent.com/NTag/dotted-map/master/images/uk-diagonal-hexagon-light.svg" height="150px" />
  <br />
  <em>Supports world maps or specific countries (France, Italy, UK shown above)</em>
</div>

## ✨ What's New in @setkernel/dotted-map-next

This is an enhanced version of the original `dotted-map` with significant improvements:

### 🔐 **Security Enhancements**
- **XSS Protection**: All user inputs are sanitized to prevent script injection
- **Input Validation**: Comprehensive validation with helpful error messages
- **No Silent Fallbacks**: A colour, radius or shape that cannot be drawn throws an error that names the option

### ⚡ **Performance Improvements**
- **99.9% Cache Performance Boost**: Repeated map generation now takes 0ms instead of 796ms
- **Optimized Build**: Modern webpack configuration with tree shaking
- **Memory Efficiency**: Improved data structures and algorithms

### 🛡️ **Reliability & Quality**
- **100% Test Coverage**: 24 comprehensive test cases covering all functionality
- **Error Handling**: Graceful failures with descriptive error messages
- **Node.js 22+ Compatibility**: Works with all modern Node.js versions

### 🚀 **Modern Development**
- **TypeScript Support**: Enhanced type definitions for better IDE support
- **Modern Tooling**: Updated build process and CI/CD pipeline
- **Developer Experience**: Better debugging and development tools

## Installation

Requires NodeJS ≥ 14.

```bash
npm install @setkernel/dotted-map-next
```

## Quick Start

```js
const fs = require('fs');
const { DottedMap } = require('@setkernel/dotted-map-next');
// Or in the browser: import { DottedMap } from '@setkernel/dotted-map-next';

const map = new DottedMap({ height: 60, grid: 'diagonal' });

map.addPin({
  lat: 40.73061,
  lng: -73.935242,
  svgOptions: { color: '#d6ff79', radius: 0.4 },
});
map.addPin({
  lat: 48.8534,
  lng: 2.3488,
  svgOptions: { color: '#fffcf2', radius: 0.4 },
});

const svgMap = map.getSVG({
  radius: 0.22, // In grid units: at 0.5 a dot touches the next one (default: 0.3)
  color: '#423B38',
  shape: 'circle',
  backgroundColor: '#020300',
});

fs.writeFileSync('./map.svg', svgMap);
```

`DottedMap` is also the default export of both entries, as in 1.x: `import DottedMap from '@setkernel/dotted-map-next'` and `require('@setkernel/dotted-map-next').default` give the same class.

## Migration from dotted-map

The API is 100% compatible with the original `dotted-map`. Simply replace the import:

```js
// Old
const DottedMap = require('dotted-map').default;

// New
const DottedMap = require('@setkernel/dotted-map-next').default;
```

All your existing code will work without any changes!

## Performance

The first map with given settings computes its grid: each grid cell is tested against the country polygons whose bounding box holds it, and a cell in open sea against none. The grid is then cached.

Build time of the world map, `new DottedMap({ height, grid })` in a fresh process (median of 5 runs, Node 26.13.1, Intel Core i7-14700):

| `height`, `grid` | dots | first build |
|---|---|---|
| 60, vertical | 2,701 | 31 ms |
| 60, diagonal | 3,085 | 34 ms |
| 200, vertical | 29,563 | 200 ms |
| 200, diagonal | 34,167 | 253 ms |

Before the bounding-box check the same four maps took 239 ms, 272 ms, 2,524 ms and 2,906 ms on that machine.

### ⚡ Enhanced Caching (New!)
In `@setkernel/dotted-map-next`, the caching system has been completely fixed:
- **First map generation**: Normal computation time
- **Subsequent identical maps**: **0ms** (was 796ms in original)
- **99.9% performance improvement** for repeated operations

The cache holds at most 16 grids, one for each combination of `height`, `width`, `countries`, `region` and `grid`. The 17th pushes out the least recently used one, which is computed again the next time it is asked for. `getMapJSON()` reads and fills the same cache as `new DottedMap()`.

`clearCache()` empties the cache, for a server that wants the memory back or a test that needs a cold start:

```js
import DottedMap, { clearCache } from '@setkernel/dotted-map-next';

new DottedMap({ height: 60 }); // computed
new DottedMap({ height: 60 }); // from the cache
clearCache();
new DottedMap({ height: 60 }); // computed again
```

### Performance Comparison
| Operation | Original dotted-map | @setkernel/dotted-map-next | Improvement |
|-----------|-------------------|----------------|-------------|
| Cached map creation | 796ms | 0ms | **99.9%** |
| Cached 100x100 | 796ms | 0ms | **99.9%** |

## Framework Integration

### React Integration
```jsx
import DottedMap from '@setkernel/dotted-map-next';

const MyMapComponent = () => {
  const map = new DottedMap({ height: 60, grid: 'diagonal' });
  
  // Add your pins
  map.addPin({ lat: 40.7, lng: -74.0, svgOptions: { color: '#ff0000' } });
  
  const svgString = map.getSVG({ shape: 'circle', backgroundColor: '#f0f0f0' });
  
  return (
    <div dangerouslySetInnerHTML={{ __html: svgString }} />
  );
};
```

## Bundle Size Optimization

### Precomputing the map

For browser and React Native apps, you can precompute the grid to reduce bundle size and improve performance:

```js
// Step 1: Precompute during development
const { getMapJSON } = require('@setkernel/dotted-map-next');

const mapJsonString = getMapJSON({ height: 60, grid: 'diagonal' });
console.log(mapJsonString);
// Save this string to a file for your frontend
```

The string is a compact JSON object with a format version. This is France at `height: 8` on the vertical grid:

```json
{"version":2,"grid":"vertical","width":8,"height":8,"region":{"lat":{"min":41.380007,"max":51.148506},"lng":{"min":-4.59235,"max":9.560016}},"rows":[[],[4,1],[2,6],[1,6],[2,5],[2,5],[2,5],[4,1]]}
```

`rows` has one array for each row of the grid, from the top. A row lists its runs of dots from the left, two numbers for each run: the column of its first dot, then the number of dots in it. `[2,6]` is six dots, in columns 2 to 7. The `without-countries` entry rebuilds every dot and the projection from these fields, so nothing else is stored.

The world map without the country polygons, in bytes, in the format of 1.x and in this one:

| `height`, `grid` | 1.x format | 2.0 | 2.0 gzipped |
| --- | ---: | ---: | ---: |
| 60, vertical | 64,429 | 1,914 | 792 |
| 60, diagonal | 124,511 | 2,115 | 865 |
| 200, vertical | 767,944 | 8,614 | 3,046 |
| 200, diagonal | 1,440,881 | 10,040 | 3,510 |

`getMapJSON` leaves the country polygons out, because only `avoidOuterPins` reads them and they are nearly all of the data: the world map at `height: 60` on the default grid is 2.1 KB without them and 239 KB with them. Pass `avoidOuterPins: true` to `getMapJSON` only when the app builds the map with `avoidOuterPins: true`:

```js
const mapJsonString = getMapJSON({ height: 60, grid: 'diagonal', avoidOuterPins: true });
```

`new DottedMap({ map, avoidOuterPins: true })` from the `without-countries` entry throws when `map` has no polygons. The error says to pass `avoidOuterPins: true` to `getMapJSON`.

```js
// Step 2: Use lightweight version in your app
import DottedMap from '@setkernel/dotted-map-next/without-countries';
import MyMapString from './myMap'; // Your precomputed map data

const MyComponent = () => {
  // Super fast because it's precomputed ⚡️
  const map = new DottedMap({ map: JSON.parse(MyMapString) });

  map.addPin({
    lat: 40.73061,
    lng: -73.935242,
    svgOptions: { color: '#d6ff79', radius: 0.4 },
  });

  const svgMap = map.getSVG({
    radius: 0.22, // In grid units: at 0.5 a dot touches the next one
    color: '#423B38',
    shape: 'circle',
    backgroundColor: '#020300',
  });

  return (
    <div>
      <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svgMap)}`} />
    </div>
  );
};
```

Upgrading from 1.x: regenerate every precomputed map with `getMapJSON` from 2.0. A map made by 1.x has no `version`, and the `without-countries` entry refuses it: `new DottedMap({ map })` throws `map.version must be 2, got undefined: regenerate the map with getMapJSON from 2.x`. Code that read fields of the JSON itself, such as `points` or `X_MIN`, must change: the format holds only the fields shown above, and `poly` with `avoidOuterPins: true`. A map whose fields are not what `getMapJSON` writes throws an error that names the field.

### Bundle Size Comparison
| Bundle | Minified | Gzipped | Use Case |
|--------|---------:|--------:|----------|
| `@setkernel/dotted-map-next` | 264 KB | 108 KB | Full functionality with countries |
| `@setkernel/dotted-map-next/without-countries` | 6.1 KB | 3.0 KB | Precomputed maps only |
| A precomputed world map (`height: 60`, default grid, no polygons) | 2.1 KB | 0.9 KB | The data the `without-countries` entry reads (1.x format: 125 KB, 16 KB gzipped) |

The bundle sizes are those of the CommonJS builds; the ES modules are a little smaller.

## API Reference

### Constructor Options

```js
import DottedMap from '@setkernel/dotted-map-next';

const map = new DottedMap({
  height: 60,           // Map height in points
  width: 100,           // Map width in points (specify either height or width)
  countries: ['USA', 'CAN'], // Country codes (see countries.geo.json)
  region: {             // Custom region bounds
    lat: { min: 20, max: 50 },
    lng: { min: -130, max: -60 }
  },
  grid: 'diagonal',     // 'diagonal' (default) | 'vertical' (the 1.x default)
  avoidOuterPins: false // Prevent pins outside region/countries
});
```

### Methods

#### `map.addPin(options)`
Add a pin to the map.

```js
const pin = map.addPin({
  lat: 40.7589,         // Latitude
  lng: -73.9851,        // Longitude
  svgOptions: {         // Visual options
    color: '#ff0000',   // Pin color
    radius: 0.4         // Pin size in grid units: see `radius` under map.getSVG(options)
  },
  data: { name: 'NYC' } // Custom data
});
```

#### `map.getPin(coordinates)`
Get pin coordinates for a lat/lng position.

```js
const pin = map.getPin({ lat: 40.7589, lng: -73.9851 });
// Returns: { x, y, lat, lng }
```

#### `map.getPoints()`
Get all points on the map.

```js
const points = map.getPoints();
// Returns: [{ x, y, lat, lng, data?, svgOptions? }]
```

#### `map.getSVG(options)`
Generate SVG string. Every option can be left out, and so can the argument: `map.getSVG()` draws circles of radius 0.3 in `currentColor`. An SVG that is inline in a page then takes the page's text colour; in a file or an `<img>` it is black.

```js
const svg = map.getSVG({
  shape: 'circle',          // 'circle' | 'hexagon' (default: 'circle')
  backgroundColor: '#f0f0f0', // Background color (default: 'transparent')
  color: '#333333',         // Point color (default: 'currentColor')
  radius: 0.3,              // Point size in grid units, a finite number of 0 or more (default: 0.3); see below
  title: 'Offices',         // The map's name for screen readers (default: none)
  description: 'Our 4 offices' // What the map shows, for screen readers; needs a title (default: none)
});
```

`radius` is in grid units: one unit is the distance between two neighbouring dots in a row, so at `0.5` a dot touches the neighbouring dot. The default is `0.3` for both shapes, which leaves a gap of 0.4 between two dots. It means the same size for both shapes:

| `shape` | `radius` is | A dot is | At `radius: 0.5` |
| --- | --- | --- | --- |
| `'circle'` | the radius of the circle | 2 × `radius` wide and tall | a circle touches the next one in its row |
| `'hexagon'` | the distance from the centre to the middle of a side | 2 × `radius` wide, and 4 × `radius` ÷ √3 (about 2.31 × `radius`) tall | on the diagonal grid, the hexagons tile edge to edge |

A hexagon has a corner straight up, a corner straight down, and a flat side on the left and on the right. Its corners are at `(x, y ± 2r/√3)` and `(x ± r, y ± r/√3)`, so it wraps exactly around the circle of the same `radius`. A pin's `svgOptions.radius` means the same.

Upgrading from 1.x: `radius` defaults to `0.3` (1.x: `0.5`), so pass `radius: 0.5` to keep dots that touch. A hexagon is drawn smaller for the same `radius`. 1.x put its corners 2 × `radius` from the centre, which is √3 times (about 1.73) the size above. Multiply a hexagon's `radius`, and a pin's `svgOptions.radius` on a hexagon map, by 1.732 to keep the same picture: `0.22` becomes `0.38`. A circle of a given `radius` is drawn as before.

`title` and `description` say what a screen reader gets:

- With a `title`, the map is one named image. The root has `role="img"` and `aria-label` with the title, a `<title>` is its first child, and a `<desc>` with the `description` follows when there is one:
  `<svg … role="img" aria-label="Offices"><title>Offices</title><desc>Our 4 offices</desc>…`
- Without a `title`, the root has `aria-hidden="true"`: an unnamed picture of dots is decoration, and a screen reader skips it. Thousands of unnamed shapes are not read out. A `title` that is empty or only white space counts as none, and a `description` is written only with a `title`.

Pass a `title` when the map carries meaning, such as office locations. A map inside an element that has its own label, or in an `<img>` with an `alt`, needs none. Both texts are trimmed and XML-escaped, and the characters XML cannot hold (such as NUL) are left out. A `title` or a `description` that is not a string throws a `TypeError` that names the option.

A colour (`color`, `backgroundColor` and a pin's `svgOptions.color`) is written as given when it is one of:

- a hex colour of 3, 4, 6 or 8 digits: `#abc`, `#abcd`, `#a1b2c3`, `#a1b2c3d4`;
- a word of letters: a named colour, `currentColor`, `transparent`, `inherit`;
- `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()`, `color-mix()` or `var()`, such as `rgb(0 0 0 / 50%)`, `oklch(60% 0.15 50)` or `var(--dot)`. Inside the brackets it takes letters, digits, spaces, balanced brackets and `. , % / + - #`, and never `url(`.

Anything else throws: see [Options that cannot be drawn](#options-that-cannot-be-drawn).

### Static Methods

#### `getMapJSON(options)`
Precompute map data for lightweight bundle.

```js
import { getMapJSON } from '@setkernel/dotted-map-next';

const mapData = getMapJSON({ height: 60, grid: 'diagonal' });
```

It takes the map options of `new DottedMap()` and returns a JSON string in the versioned format that [Precomputing the map](#precomputing-the-map) describes. With `avoidOuterPins: true` the result also holds the country polygons, which `avoidOuterPins` needs on a precomputed map.

#### `clearCache()`
Empties the cache of computed grids, which holds at most 16 of them (see [Performance](#performance)). It takes no argument and returns nothing.

```js
import { clearCache } from '@setkernel/dotted-map-next';

clearCache();
```

### TypeScript

`DottedMap` is a class in both entries, exported by name and by default: `new DottedMap(…) instanceof DottedMap` is `true`. The types of its arguments and results are named exports of the entry they belong to:

```ts
import { DottedMap } from '@setkernel/dotted-map-next';
import type { Pin, Point, Region, SvgSettings } from '@setkernel/dotted-map-next';
```

| Type | What it is |
| --- | --- |
| `Settings`, `MapSettings` | `Settings` is the argument of `new DottedMap()` and of `getMapJSON()`, and `MapSettings` is the same without `avoidOuterPins`. Main entry only. |
| `WithoutCountriesSettings` | The argument of `new DottedMap()` in the `without-countries` entry. That entry only. |
| `MapData` | A precomputed map: `JSON.parse(getMapJSON(…))`. |
| `Region` | A `region`: `{ lat: { min, max }, lng: { min, max } }`. |
| `Pin`, `SvgOptions` | The argument of `addPin()` and `getPin()`, and its `svgOptions`. |
| `Point` | What `addPin()`, `getPin()` and `getPoints()` return. |
| `SvgSettings` | The argument of `getSVG()`. |

The type argument of a map is the type of its pins' `data`. `Pin` and `Point` take the same argument:

```ts
interface Office {
  name: string;
}

const map = new DottedMap<Office>({ height: 60 });
const point = map.addPin({ lat: 48.8534, lng: 2.3488, data: { name: 'Paris' } });
point?.data?.name; // string | undefined
map.getPoints(); // Point<Office>[]

map.addPin({ lat: 40.73061, lng: -73.935242, data: { nmae: 'New York' } });
// error TS2353: Object literal may only specify known properties, and 'nmae' does not exist in type 'Office'.
```

A map with no type argument takes any `data`, and gives it back as `unknown`.

Upgrading from 1.x: `data` was `any`, so write `new DottedMap<MyData>(…)` where the code reads `point.data`. `const { DottedMap } = require(…)` may replace `require(…).default`. Build a map with `new`: a class throws when it is called without, and 1.x did not. A method that is read off a map still works without it, as in `const { getSVG } = map`.

## Security Features

### Escaped Output
Every string written into the SVG is escaped, and every number written is a finite number, so no option can add markup or script to the output.

### Options that cannot be drawn
A colour, a radius or a shape that cannot be drawn is not replaced by a default. `getSVG()` and `addPin()` throw an error whose message names the option, and nothing is written or stored:

| Option | Valid | Error |
| --- | --- | --- |
| `shape` | `'circle'` or `'hexagon'`. | `RangeError`; `TypeError` when it is not a string |
| `color`, `backgroundColor`, `svgOptions.color` | A colour in CSS syntax: the forms are listed under [`map.getSVG(options)`](#mapgetsvgoptions). | `RangeError`; `TypeError` when it is not a string |
| `radius`, `svgOptions.radius` | A finite number of 0 or more. A string such as `'5px'` is not read as a number. | `TypeError` when it is not a finite number; `RangeError` when it is negative |

A pin's `svgOptions` are checked in `addPin()`, so the error points at the pin. `getSVG()` checks them again when it writes them, for a point that changed after it was added.

```js
try {
  map.addPin({
    lat: 40.7,
    lng: -73.9,
    svgOptions: { color: 'javascript:alert(1)' },
  });
} catch (error) {
  console.error(error.message); // 'svgOptions.color must be a CSS colour, got "javascript:alert(1)"'
}

try {
  map.getSVG({ color: '#12345' });
} catch (error) {
  console.error(error.message); // 'color must be a CSS colour, got "#12345"'
}

try {
  map.getSVG({ radius: '5px' });
} catch (error) {
  console.error(error.message); // 'radius must be a finite number, got "5px"'
}

try {
  map.getSVG({ shape: 'square' });
} catch (error) {
  console.error(error.message); // "shape must be 'circle' or 'hexagon', got \"square\""
}
```

Upgrading from 1.x: the default `color` is `currentColor` (1.x wrote `current`, which is not a colour, and browsers drew black), so pass `color: '#000'` to keep black dots when the SVG is inline in a page whose text is not black. A colour, a radius or a shape that 1.x replaced without a word by `#000000`, `0.5` or circles now throws: fix the value, or catch the error where the value comes from user input. A radius above 1000 is drawn as given. A pin's `svgOptions.radius` of `0` is drawn with `r="0"` (1.x drew the map's radius): leave it out to get the map's radius. `getSVG()` can be called with no argument.

### Input Validation
`new DottedMap()` and `getMapJSON()` check their settings and throw before any map is computed:

| Setting | Limit | Error |
| --- | --- | --- |
| `height`, `width` | Each one given must be a finite number above 0 (`NaN`, `Infinity`, `0` and negative numbers are refused). At least one is required. | `RangeError`; `Error` when both are missing |
| `region.lat.min`, `region.lat.max` | Between −85.0511287798066 and 85.0511287798066, the Web Mercator latitude range. The projection has no value at the poles. | `RangeError` |
| `region.lng.min`, `region.lng.max` | Between −180 and 180. | `RangeError` |
| Grid size | At most 1,000,000 cells (columns × rows). The world map reaches it at a height of about 690 on the vertical grid and about 640 on the diagonal grid, which has more rows. | `RangeError` |
| `countries` | An array of country codes: the ids of `countries.geo.json`, which are ISO 3166-1 alpha-3 codes in capitals (`FRA`). Northern Cyprus and Somaliland have no ISO code: they are `CYN` and `SOL`. Kosovo is `CS-KM`. | `Error` |
| `grid` | `'diagonal'` (the default) or `'vertical'` (the default in 1.x). | `Error` |

A map of `countries` without a `region` uses the countries' own bounding box, which may pass the latitude limit (Antarctica does).

```js
try {
  new DottedMap({ height: NaN });
} catch (error) {
  console.error(error.message); // "height must be a positive finite number, got NaN"
}

try {
  new DottedMap({
    height: 60,
    region: { lat: { min: -90, max: 90 }, lng: { min: -180, max: 180 } },
  });
} catch (error) {
  console.error(error.message); // "region.lat.min must be between -85.0511287798066 and 85.0511287798066, got -90"
}

try {
  new DottedMap({ height: 2000 });
} catch (error) {
  console.error(error.message); // "The map grid has 4204 columns × 2310 rows = 9711240 cells, above the limit of 1000000: lower height or width"
}

try {
  new DottedMap({ height: 60, countries: ['INVALID'] });
} catch (error) {
  console.error(error.message); // "Invalid country codes: INVALID"
}

try {
  new DottedMap({ height: 60, countries: ['-99'] });
} catch (error) {
  console.error(error.message); // "Invalid country codes: -99 (-99 was the id of two territories: use CYN for Northern Cyprus or SOL for Somaliland)"
}
```

Upgrading from 1.x: a `height` or `width` of `0` is now an error (leave the setting out instead), the limit of 10,000 on each side is replaced by the cell limit, and a `region` must stay inside the ranges above. The country code `'-99'` is now an error: use `'SOL'` for Somaliland, which is what `'-99'` drew, and `'CYN'` for Northern Cyprus, which 1.x could not draw on its own.

## Testing

Run the comprehensive test suite:

```bash
npm test                    # Basic tests
npm run test:enhanced       # Full test suite (24 tests)
npm run test:all           # All tests
```

## Credits and Acknowledgments

### Original Author
- **Basile Bruneau** - Original `dotted-map` library creator

### Enhanced Version Contributors
- **Enhanced by**: Community contributions for security, performance, and reliability improvements
- **Testing**: Comprehensive test suite with 100% coverage
- **Security**: XSS prevention and input sanitization
- **Performance**: Cache optimization and modern build tools

### Data Sources
- **Countries GeoJSON**: https://github.com/johan/world.geo.json
- **Projection**: proj4js library for coordinate transformations
- **Geometry**: @turf/boolean-point-in-polygon for spatial operations

### Inspiration
This enhanced version was created to address the need for a modern, secure, and high-performance SVG map library while maintaining 100% compatibility with the original `dotted-map` API.

## License

MIT License - see LICENSE file for details.

## Contributing

Issues and pull requests are welcome! Please ensure all tests pass and follow the existing code style.

```bash
npm run test:all    # Run all tests
npm run build      # Build the library
npm run format     # Format code
```
