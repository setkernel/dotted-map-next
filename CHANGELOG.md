# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `dotted-world-map/interactive`, an optional entry with no dependency: `interactive(element, { pins, arcs, countries, onHover, onClick })` adds one delegated listener to a map already in the page, drawn there or sent from a server, and calls `onHover` and `onClick` with `{ type: 'pin' | 'arc' | 'country', index, country, label, data, element }`. `onHover` gets `null` when the pointer or the focus leaves; Enter and Space on a focused pin call `onClick` (#176).
- `addPin({ label })`: a pin's name, written as its `data-label` and as a `<title>` inside it, the browser's tooltip and the name a screen reader reads (#176).
- `getSVG({ interactive: true })` gives each pin `tabindex="0"` and `role="button"`, and the root `role="group"` in place of `role="img"` or `aria-hidden="true"` (#176).
- A guide page, [How do I show a tooltip on a dotted map?](https://dotted-world-map.com/tooltips/), and a tooltip on the playground's pins and countries (#176).

### Changed
- Each pin in `<g data-pin="">` has a `data-index`: the number of `addPin()` calls on the map before the one that added it. Snapshot tests of maps with pins change by this attribute (#176).

## [2.0.1] - 2026-12-05

No change to the library's code.

### Fixed
- The site's Quick start imports `{ DottedMap }` by name, and the home page no longer says 2.0 is on its way (#170).
- The README and the comparison page describe dotted-map as an alternative, not as the library this one comes from (#170).

### Changed
- Published by the release workflow through an npm trusted publisher, with provenance. 2.0.0 was published by hand (#170).

## [2.0.0] - 2026-12-05

2.0 changes defaults, markup and the precomputed format, and it throws where 1.x drew something wrong without a word. Each breaking change below has a row in [Migrating from 1.x to 2.0](docs/api.md#migrating-from-1x-to-20) in the API reference, with what a 1.x caller does. Numbers in parentheses are the issues.

### Added
- `getSVG({ countryColors })` colours the dots of each country it lists, for an SVG that page CSS cannot reach: a file, an `<img>`, a CSS background. `{ FRA: '#e11d48' }` writes `fill="currentColor" color="#e11d48"` on `<g data-country="FRA">` and on no other element; no dot gets a `fill`. Each colour is checked as `color` is, and the main entry throws the constructor's `Invalid country codes: …` error for a code that is not in `countries.geo.json` (#74).
- `getSVG({ className })` sets the `class` of the root `<svg>`, to size and theme the map with utility classes or CSS modules. It is escaped, and with no `className` the root has no `class`. No other element has a `class` or an `id` (#75).
- `getSVG()` puts the dots of each country in a `<g data-country="FRA">` of their own, and every pin in one `<g data-pin="">` after them. Page CSS such as `[data-country="FRA"] { color: #0969da; }` colours a country, and one delegated listener handles hover and click. The groups cost 3.2% in SVG size: the world at `height: 60` is 120,218 bytes, from 116,481 (#73).
- `getMapJSON()` writes the country of each dot in two new fields, `countries` and `countryRuns`, and the `without-countries` entry draws the same groups from them. The world at `height: 60` is 6,356 bytes, from 2,115. A map without the two fields is drawn with every dot in one `<g>`, with no `data-country` (#73).
- `getSVG({ title, description })`: with a `title`, the root has `role="img"` and `aria-label`, with a `<title>` and a `<desc>` inside; without one, it has `aria-hidden="true"` (#48).
- `clearCache()`, a named export of the main entry, empties the cache of computed grids. The cache holds at most 16 grids and drops the least recently used one (1.x: it only grew) (#44).
- Colours in CSS syntax: hex of 3, 4, 6 or 8 digits, any word of letters, and `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()`, `color-mix()` and `var()` with the modern syntax (#46).
- `getSVG()` can be called with no argument (1.x threw) (#46).
- ES module builds, `index.mjs` and `without-countries.mjs`, beside the CommonJS files, with types for each in `exports` (#29).
- The source is strict TypeScript and the published types are generated from it. `Settings`, `MapSettings`, `WithoutCountriesSettings`, `MapData`, `Region`, `Pin`, `SvgOptions`, `Point`, `GridDot` and `SvgSettings` are named type exports, and a map's type argument types its pins' `data` (#28, #60).

### Changed
- **BREAKING:** renamed from `@setkernel/dotted-map-next` to `dotted-world-map`. Change the install line and the imports, including `dotted-world-map/without-countries`. 1.x stays on npm under the old name, which is deprecated (#125).
- **BREAKING:** the package needs Node.js 22.12 or newer (`engines`; 1.x: 14). Node 20 reached end of life in April 2026. CI tests Node 22, 24 and 26 (#144).
- **BREAKING:** `proj4` is no longer a dependency: the Web Mercator projection is two built-in functions. Code that imports `proj4` itself must depend on it (#52, #53).
- **BREAKING:** `DottedMap` is a class in both entries, exported by name and by default, and a map is an instance of it. Calling it without `new` throws (1.x worked without). Pin `data` is typed by the map's type argument, and is `unknown` without one (1.x: `any`) (#60).
- **BREAKING (types):** `getPoints()` returns `(GridDot | Point<TData>)[]` (1.x: `Point[]`). A dot of the grid is `{ x, y }` and never had `lat` or `lng`, so `getPoints()[0].lat.toFixed()` compiled and threw. `GridDot` is a new type export of both entries; `point.lat !== undefined` narrows a point to a pin's `Point`. `addPin()` and `getPin()` still return `Point` (#156).
- **BREAKING:** `grid` defaults to `'diagonal'` (1.x: `'vertical'`). `new DottedMap({ height: 60 })` and `getMapJSON({ height: 60 })` build the diagonal grid. `grid: 'vertical'` gives the same points as 1.x (#72).
- **BREAKING:** `radius` defaults to `0.3` (1.x: `0.5`) for both shapes. It is in grid units: one unit is the distance between two neighbouring dots in a row, so at `0.5` a dot touches the neighbouring dot. `getSVG()` with no `radius` draws separate dots, not a solid shape (#71).
- **BREAKING:** a hexagon's `radius` is in grid units, as a circle's is: the distance from the centre to the middle of a side, so a hexagon is 2 × `radius` wide. 1.x put the corners 2 × `radius` from the centre, which made a hexagon √3 times wider than a circle of the same `radius`. On the diagonal grid, hexagons of `radius: 0.5` tile with no gap and no overlap. A pin's `svgOptions.radius` uses the same unit (#50).
- **BREAKING:** `color` defaults to `currentColor` (1.x wrote `fill="current"`, which is not a colour, and browsers drew black) (#46).
- **BREAKING:** `getSVG()` and `addPin()` throw a `TypeError` or `RangeError` that names the option for a colour, radius or shape that cannot be drawn (1.x drew `#000000`, `0.5` or circles instead). A pin's `svgOptions.radius: 0` is drawn as `r="0"` (1.x: the map's `radius`) (#46).
- **BREAKING:** a pin with no `svgOptions.radius` is drawn at twice the map's `radius` (1.x: the map's `radius`, so a pin looked exactly like a dot). `map.addPin({ lat, lng })` draws a pin of 0.6 on dots of 0.3, and with `getSVG({ radius: 0.22 })` one of 0.44. A pin with no `svgOptions.color` is still drawn in the map's `color` (#82).
- **BREAKING:** a pin belongs to the map it was added to. 1.x wrote it into the cached grid, so every later map with the same settings drew it too. Changing a point from `getPoints()`, or `image.region`, changes no other map (#42).
- **BREAKING:** `addPin()` and `getPin()` return `undefined` and store nothing when `avoidOuterPins` keeps a pin off the map (1.x stored a pin with no coordinates, drawn at (0, 0)). A `lat` or `lng` that is missing, not finite or out of range throws an error that names it, and `lng: 181` no longer wraps round (#43).
- **BREAKING:** `new DottedMap()` and `getMapJSON()` check their settings: a `height` or `width` that is `0`, negative or not finite, a `region` outside the Web Mercator range and a grid over 1,000,000 cells throw (1.x: no cap on cells, 10,000 on each side) (#58).
- **BREAKING:** Northern Cyprus is `CYN` and Somaliland is `SOL`. `'-99'`, which 1.x gave to both, throws an error that names the two (#59).
- **BREAKING:** smaller SVG markup: the dots share one `fill` on a `<g>`, numbers have at most 3 decimals, and there is no padding (#51). `backgroundColor` is drawn as a `<rect>`, with no inline `style`, so a Content Security Policy that blocks inline styles shows it (#47). The dots are in one group for each country, and the pins are drawn after every dot, in their own group (1.x: each pin was drawn in the place of the dot under it) (#73).
- **BREAKING:** every string written into the SVG is XML-escaped and every number is a finite number, the `viewBox` included; a precomputed map with values that are not what `getMapJSON` writes throws (#45).
- **BREAKING:** the `viewBox` starts at `-0.5` and is up to one unit larger, so the dots on the edges are not cut in half (#49).
- **BREAKING:** `getMapJSON()` writes a compact, versioned format (`"version": 2`, rows of runs of dots). The `without-countries` entry throws on a map made by 1.x and names the field that is wrong. The world at `height: 60` on the vertical grid is 5,688 bytes, from 64,429 (#57).
- **BREAKING:** `getMapJSON()` leaves the country polygons out unless `avoidOuterPins` is `true`, and the `without-countries` entry throws when `avoidOuterPins` is set and the map has none (#56).

### Fixed
- Pins no longer appear on later maps with the same settings, and a pin on the diagonal grid replaces the dot under it instead of overlapping it (#42).
- A pin that `avoidOuterPins` refuses is no longer drawn at (0, 0) (#43).
- The `viewBox` no longer cuts the dots on the edges of the map (#49).
- Northern Cyprus can be drawn on its own (#59).

### Performance
- The grid is built with a bounding-box check before each point-in-polygon test, and the projection is built in: the world at `height: 60` builds in about 40 ms in a fresh process, and the main entry with its dependency is 61,930 bytes minified (#52, #54). [`docs/numbers.md`](docs/numbers.md) has every figure, from `node scripts/measure.mjs`.
- The country outlines ship as quantised integers, decoded on first use (#55).

### Removed
- The `proj4` dependency (#53) and the webpack build, replaced by tsup (#29).

## [1.0.0] - 2024-07-09

> Corrected in 2.0: no command in this repository reproduces the figures in this entry (100% test coverage, 24 tests, 796 ms to 0 ms, 99.9%, 100% API compatibility), and no coverage tool was set up for 1.0.0. They are kept as they were published. 2.0 measures its numbers with `node scripts/measure.mjs` (`docs/numbers.md`), and CI checks test coverage.

### 🚀 **INITIAL RELEASE - @setkernel/dotted-map-next**

This is the initial release of the enhanced version of dotted-map, published under the @setkernel organization. This version includes significant improvements, bug fixes, and modern development practices while maintaining 100% API compatibility with the original dotted-map.

### ✅ **Added**
- **Comprehensive input validation** - Validates all user inputs with helpful error messages
- **SVG sanitization** - Prevents XSS attacks by sanitizing color and numeric inputs
- **Enhanced test suite** - 24 comprehensive test cases with 100% success rate
- **Modern build configuration** - Optimized webpack setup with terser minification
- **Development tools** - Prettier config, enhanced npm scripts, and modern tooling
- **Security hardening** - All user inputs are properly validated and sanitized
- **Performance monitoring** - Bundle size tracking and performance benchmarks
- **Comprehensive documentation** - Implementation guides, enhancement plans, and publishing guides

### 🔧 **Fixed**
- **CRITICAL: Fixed broken cache mechanism** - Cache now properly stores results (99.9% performance improvement)
- **CRITICAL: Fixed undefined `poly` variable** - `avoidOuterPins` feature now works correctly
- **CRITICAL: Fixed Node.js 22+ compatibility** - Resolved JSON import assertion issues
- **Security: Fixed XSS vulnerability** - SVG output is now properly sanitized
- **Reliability: Fixed runtime crashes** - Added comprehensive input validation

### 📈 **Performance Improvements**
- **Cache performance**: 796ms → 0ms for repeated map generation (99.9% improvement)
- **Error handling**: Graceful failures with helpful error messages
- **Bundle optimization**: Modern minification and tree shaking
- **Memory efficiency**: Improved data structures and algorithms

### 🔐 **Security**
- **XSS prevention**: All user inputs are sanitized before SVG generation
- **Input validation**: Comprehensive validation prevents injection attacks
- **Dependency updates**: All dependencies updated to latest secure versions
- **Modern CI/CD**: Updated GitHub Actions with security scanning

### 🛠️ **Changed**
- **BREAKING: Minimum Node.js version** - Now requires Node.js 14+ (up from 13)
- **BREAKING: Enhanced error messages** - More descriptive error messages may break error handling code
- **BREAKING: Stricter input validation** - Previously accepted invalid inputs now throw errors
- **Improved TypeScript definitions** - Better type safety and IDE support
- **Enhanced package metadata** - Better npm discoverability with comprehensive keywords
- **Optimized package distribution** - Removed unnecessary documentation files from npm package to reduce size

### 🧪 **Testing**
- **100% test coverage** - 24 comprehensive test cases covering all functionality
- **Security testing** - XSS and injection attack prevention
- **Performance testing** - Cache performance and memory usage validation
- **Compatibility testing** - Node.js version compatibility verification

### 📚 **Documentation**
- **Comprehensive README** - Complete API reference, usage examples, and migration guide
- **Enhanced TypeScript definitions** - Full type coverage for better IDE support
- **Inline documentation** - Well-documented source code for contributors
- **Package optimization** - Development documentation kept in repository, not in npm package

### 🔄 **Migration Guide**

#### From original dotted-map to @setkernel/dotted-map-next:

**✅ No Breaking Changes for Basic Usage:**
```javascript
// OLD: Original dotted-map
const DottedMap = require('dotted-map').default;

// NEW: @setkernel/dotted-map-next
const DottedMap = require('@setkernel/dotted-map-next').default;

// All the same API calls work identically
const map = new DottedMap({ height: 60, grid: 'diagonal' });
map.addPin({ lat: 40.7, lng: -74.0 });
const svg = map.getSVG({}); // 1.x needs the argument: map.getSVG() throws
```

**⚠️ Breaking Changes:**
1. **Error Handling**: Invalid inputs now throw descriptive errors instead of failing silently
2. **Input Validation**: Stricter validation may reject previously "accepted" invalid inputs
3. **Node.js Version**: Minimum Node.js 14+ required

**🔄 Update Required:**
```javascript
// OLD (may fail silently)
const map = new DottedMap({ height: -1 }); // Silent failure

// NEW (throws helpful error)
try {
  const map = new DottedMap({ height: -1 });
} catch (error) {
  console.error('Invalid height:', error.message);
}
```

### 📦 **Package Distribution**
- **npm package** contains only essential files: built JS, TypeScript definitions, README, and LICENSE
- **Development documentation** (implementation guides, enhancement plans) available in GitHub repository
- **Optimized package size** for faster installation and reduced bundle overhead

### 🎯 **Performance Benchmarks**

| Operation | Original dotted-map | @setkernel/dotted-map-next | Improvement |
|-----------|---------------------|---------------------------|-------------|
| First map creation (50x50) | 177ms | 177ms | Same |
| Cached map creation | 796ms | 0ms | **99.9%** |
| SVG generation | 3ms | 3ms | Same |
| Test coverage | ~5% | 100% | **2000%** |
| Package size | N/A | 218KB | Optimized |

### 🏆 **Achievements**
- 🔐 **Zero security vulnerabilities**
- ⚡ **99.9% cache performance improvement**
- 🧪 **100% test success rate**
- 🛡️ **Comprehensive input validation**
- 📦 **Modern build and tooling**
- 🚀 **Production-ready quality**

---

## Migration Support

For help migrating from original dotted-map to @setkernel/dotted-map-next, please:
1. Review the comprehensive README documentation
2. Run the comprehensive test suite with your code
3. Open an issue on GitHub if you encounter problems

The @setkernel/dotted-map-next v1.0.0 release represents a significant quality improvement while maintaining backward compatibility for most use cases.

### 📚 **Additional Resources**
- **GitHub Repository**: Contains full development documentation and implementation guides
- **npm Package**: Contains only essential runtime files for optimal performance
- **TypeScript Support**: Full type definitions included for better development experience

---

*This changelog follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).*