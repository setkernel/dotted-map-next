# Migrating from `dotted-map`

This page is for code that uses [`dotted-map`](https://www.npmjs.com/package/dotted-map) 3.x and moves to `dotted-world-map` 2.0. Coming from `@setkernel/dotted-map-next` 1.x, this package's earlier name, instead? See [Migrating from 1.x to 2.0](api.md#migrating-from-1x-to-20) in the API reference.

> **`projection` comes after 2.0.1.** `dotted-map` 3.x has a `projection` option with ten projections (`mercator`, `equirectangular`, `robinson`, `equalEarth`, `mollweide`, `miller`, `sinusoidal`, `orthographic`, `gallPeters`, `vanDerGrinten`) and a `center`. The release after 2.0.1 takes the same option, with the same names and `center`, and puts a city in the same cell of the grid as `dotted-map` 3.1.0; [Projections](api.md#projections) in the API reference says what differs. 2.0.0 and 2.0.1 ignore a `projection` they are given and draw Web Mercator, with no error at run time (TypeScript reports the unknown option): **on them, if your map uses a projection other than `mercator`, stay on `dotted-map`.**

Most code runs on 2.0 with only the import changed, but the map looks different: 2.0 changes defaults, and it throws on values that `dotted-map` writes into the SVG unchecked. The sections below say what changes and what to type.

Every snippet marked "Before" ran against `dotted-map` 3.1.0 and every snippet marked "After" against 2.0. The results quoted are what they printed.

## In one minute

```sh
npm uninstall dotted-map
npm install dotted-world-map
```

2.0 needs Node.js 22.12 or later (`dotted-map` 3.x: 18). Change the imports:

| `dotted-map` 3.x | 2.0 |
| --- | --- |
| `import DottedMap from 'dotted-map'` | `import DottedMap from 'dotted-world-map'` |
| `import DottedMap from 'dotted-map/without-countries'` | `import DottedMap from 'dotted-world-map/without-countries'` |
| `import { DottedMapWithoutCountries } from 'dotted-map'` | `import DottedMapWithoutCountries from 'dotted-world-map/without-countries'` |
| `require('dotted-map').default` | `require('dotted-world-map').default`, or `.DottedMap` |

Then look at three lines: the one that makes the map, the one that draws it and the one that precomputes it. Before:

```js before
import DottedMap, { getMapJSON } from 'dotted-map';

const map = new DottedMap({ height: 60 });
const svg = map.getSVG({ shape: 'hexagon', radius: 0.22 });
const json = getMapJSON({ height: 60 });
```

After, with the 3.x look kept:

```js after
import DottedMap, { getMapJSON } from 'dotted-world-map';

const map = new DottedMap({ height: 60, grid: 'vertical' });
const svg = map.getSVG({ shape: 'hexagon', radius: 0.38, color: '#000' });
const json = getMapJSON({ height: 60, grid: 'vertical' });
```

1. `grid` defaults to `'diagonal'` now. Pass `grid: 'vertical'` where you left it out.
2. A hexagon's `radius` is in grid units now: multiply it by 1.732. `color` and `radius` that you left out have new defaults (next section).
3. A precomputed map from `dotted-map` throws in 2.0. Make it again with 2.0's `getMapJSON`.

The quick start of `dotted-map` 3.1.0's README runs on 2.0 with only the import changed: it passes `grid`, `radius`, `color`, `shape` and `backgroundColor`, so none of the new defaults apply. The map comes out wider, because 2.0 draws more of the world (next section).

## What looks different with no code change

| What | `dotted-map` 3.1.0 | 2.0 | To keep the 3.x look |
| --- | --- | --- | --- |
| Grid | `grid` defaults to `'vertical'`. | `'diagonal'`: every other row is shifted by half a dot. | `grid: 'vertical'` |
| Dot size | `radius` defaults to `0.5`: the dots touch. | `0.3`, in grid units for both shapes. | `radius: 0.5` |
| Hexagon size | A hexagon's corners are at 2 × `radius`: √3 times wider than a circle of the same `radius`. | A hexagon's `radius` reaches the middle of a side, as a circle's does. | Multiply a hexagon's `radius`, and a pin's `svgOptions.radius` on a hexagon map, by 1.732: `0.22` becomes `0.38`. |
| Colour | `color` defaults to `current`, which is not a colour: browsers draw black. | `currentColor`: the page's text colour. In an `<img>`, that is black. | `color: '#000'` |
| Pin size | A pin with no `svgOptions.radius`, or with `svgOptions.radius: 0`, has the map's `radius`. | A pin with no `svgOptions.radius` has twice the map's `radius`. `svgOptions.radius: 0` is drawn as `r="0"`. | Pass the map's `radius` as the pin's `svgOptions.radius`. |
| World crop | The world runs from longitude −168 to 168: 119 units wide at `height: 60`. | −179 to 179: 126 units wide at `height: 60`. | `region: { lat: { min: -56, max: 71 }, lng: { min: -168, max: 168 } }` (118 units wide at `height: 60`) |
| `avoidOuterPins: true` | Every pin is dropped, on land too: `addPin` returns `undefined`. | A pin on land is placed. A pin outside the countries is not stored, and `addPin` returns `undefined`. | Nothing: the pins you added now show. |
| `viewBox` | Starts at `0 0`: the dots on the edges are cut in half. | Starts at `-0.5 -0.5` and is up to one unit larger, so every dot is whole. | Nothing, unless an overlay is placed by a fraction of the image: measure it again. |
| Markup | Each dot has its own `fill`. The background is a `style` attribute on the root (`transparent` when not set). | The dots share one `fill` on a `<g>`. The dots of each country are in a `<g data-country="…">`, the pins come after every dot in a `<g data-pin="">`, `backgroundColor` is a `<rect>` (nothing when not set), numbers have at most 3 decimals and every string is escaped. | Change CSS selectors, scripts and snapshot tests that read the markup. |

The defaults and the renders that chose them are in [`docs/design/options-2.0.md`](design/options-2.0.md).

## What throws now

`dotted-map` 3.1.0 writes an option into the SVG as it is given. 2.0 checks it first and throws an error that names the option. Catch the error where a value comes from user input.

| Call | `dotted-map` 3.1.0 | 2.0 |
| --- | --- | --- |
| `getSVG({ color: '#12345' })`, also `'notacolour('`, `'url(#a)'`, `'red; x'` | Writes `fill="#12345"` on every dot. | `RangeError: color must be a CSS colour, got "#12345"` |
| `getSVG({ backgroundColor: 'red; x' })` | Writes `style="background-color: red; x"`. | `RangeError: backgroundColor must be a CSS colour, …` |
| A pin's `svgOptions.color` and `svgOptions.radius`, a colour of `countryColors` | Written as given (there is no `countryColors`). | Checked as `color` and `radius` are. |
| `getSVG({ radius: '5px' })` | Writes `r="5px"`. | `TypeError: radius must be a finite number, got "5px"` |
| `getSVG({ radius: -1 })` | Writes `r="-1"`. | `RangeError: radius must be 0 or more, got -1` |
| `getSVG({ shape: 'square' })` | Draws no dots. | `RangeError: shape must be 'circle' or 'hexagon', got "square"` |
| `addPin({ lat: 90, lng: 0 })` | Returns `undefined`. | `RangeError: lat must be between -85.0511287798066 and 85.0511287798066, got 90` |
| `addPin({ lat: 0, lng: 181 })` | Wraps round: the pin is drawn at longitude −178. | `RangeError: lng must be between -180 and 180, got 181` |
| `new DottedMap({ height: NaN })` | A map with no dots. | `RangeError: height must be a positive finite number, got NaN` |
| `region: { lat: { min: -10, max: 90 }, … }` | A map with one dot. | `RangeError: region.lat.max must be between -85.0511287798066 and 85.0511287798066, got 90` |
| `new DottedMap({ height: 2000 })` | Builds 2,924,382 dots. | `RangeError: The map grid has 4204 columns × 2310 rows = 9711240 cells, above the limit of 1000000: lower height or width` |
| `countries: ['-99']` | Draws Somaliland. | `Error: Invalid country codes: -99 (-99 was the id of two territories: use CYN for Northern Cyprus or SOL for Somaliland)` |
| `countries: ['SOL']` | `TypeError: Cannot read properties of undefined (reading 'type')` | Draws Somaliland. |
| A precomputed map from `dotted-map`, or from `@setkernel/dotted-map-next` 1.x | Draws a map from `dotted-map`. | `Error: map.version must be 2, got undefined: regenerate the map with getMapJSON from 2.x` |
| `import { DottedMapWithoutCountries } from …` | The light class. | `SyntaxError: The requested module 'dotted-world-map' does not provide an export named 'DottedMapWithoutCountries'` |

## What we do not have

- **`projection`**, and its `center`, in 2.0.0 and 2.0.1. They draw Web Mercator only, and ignore the option: `new DottedMap({ height: 60, projection: { name: 'robinson' } })` draws the same map as `new DottedMap({ height: 60 })`. The release after 2.0.1 has it.
- **`DottedMapWithoutCountries` as a named export of the main entry.** Import the default export of `dotted-world-map/without-countries`.
- **The TypeScript name `DottedMapSettings`.** It is `Settings` in 2.0. `MapSettings`, `Point` and `Region` keep their names; a `Point` is a pin, and a dot of the grid is a `GridDot`. `Projection` and `ProjectionName` keep theirs from the release after 2.0.1.

## What you gain

**Theming with CSS.** The dots take the page's text colour, so one SVG is right on a light and a dark page, with no JS. This works when the SVG is in the page, not in an `<img>`.

```js after
import DottedMap from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ className: 'map' });
// CSS: .map { color: #1f2328 } @media (prefers-color-scheme: dark) { .map { color: #e6edf3 } }
```

**A name for screen readers.** With `title`, the root gets `role="img"` and an `aria-label`. Without it, the map is `aria-hidden="true"`.

```js after
import DottedMap from 'dotted-world-map';

const map = new DottedMap({ height: 60 });
const svg = map.getSVG({ title: 'Our offices', description: 'Pins on New York and Paris' });
```

**Countries you can style.** The dots of each country are in a `<g data-country="FRA">`, for CSS and for one event listener. `countryColors` colours them where CSS cannot reach, such as in an `<img>`.

```js after
import DottedMap from 'dotted-world-map';

const map = new DottedMap({ height: 60 });
const svg = map.getSVG({ countryColors: { FRA: '#0969da', DEU: '#cf222e' } });
// CSS: [data-country="FRA"] { color: #0969da }
```

**Typed pin data.** The type argument types a pin's `data`, and a misspelt field is a compile error.

```ts after
import DottedMap from 'dotted-world-map';

const map = new DottedMap<{ city: string }>({ height: 60 });
map.addPin({ lat: 48.8534, lng: 2.3488, data: { city: 'Paris' } });
```

**A class on the root.** `className` sets `class` on the `<svg>`, for utility classes or CSS modules.

```js after
import DottedMap from 'dotted-world-map';

const svg = new DottedMap({ height: 60 }).getSVG({ className: 'h-auto w-full text-sky-600' });
```

## Precomputed maps

2.0 writes a different JSON format, with a `version` field, and its `without-countries` entry throws on a map from `dotted-map`. Make every precomputed map again with `getMapJSON` from 2.0. Code that reads `points` or `X_MIN` from the JSON must change: [Precomputing the map](api.md#precomputing-the-map) describes the format.

Before:

```js before
import { writeFileSync } from 'node:fs';
import { getMapJSON } from 'dotted-map';

writeFileSync('map.json', getMapJSON({ height: 60, grid: 'diagonal' }));
```

After:

```js after
import { writeFileSync } from 'node:fs';
import { getMapJSON } from 'dotted-world-map';

writeFileSync('map.json', getMapJSON({ height: 60, grid: 'diagonal' }));
```

The code that reads the map changes only its import. Before:

```js before
import { readFileSync } from 'node:fs';
import DottedMap from 'dotted-map/without-countries';

const map = new DottedMap({ map: JSON.parse(readFileSync('map.json', 'utf8')) });
map.addPin({ lat: 48.8534, lng: 2.3488 });
console.log(map.getSVG().length);
```

After:

```js after
import { readFileSync } from 'node:fs';
import DottedMap from 'dotted-world-map/without-countries';

const map = new DottedMap({ map: JSON.parse(readFileSync('map.json', 'utf8')) });
map.addPin({ lat: 48.8534, lng: 2.3488 });
console.log(map.getSVG().length);
```

`dotted-map`'s `getMapJSON` writes no country outlines. 2.0's writes them only with `avoidOuterPins: true`, and the `without-countries` entry throws when the map in the app sets `avoidOuterPins` and the JSON has no outlines. If the app sets `avoidOuterPins`, pass it to `getMapJSON` too: `getMapJSON({ height: 60, grid: 'diagonal', avoidOuterPins: true })`.

## A worked example

A component of the kind UI kits ship: a world map drawn into an `<img>`, light or dark. Before:

```jsx before
import { useMemo } from 'react';
import DottedMap from 'dotted-map';

export function WorldMap({ dark = false }) {
  const src = useMemo(() => {
    const map = new DottedMap({ height: 100, grid: 'diagonal' });
    const svg = map.getSVG({
      radius: 0.22,
      color: dark ? '#FFFFFF40' : '#00000040',
      shape: 'circle',
      backgroundColor: dark ? 'black' : 'white',
    });
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }, [dark]);

  return <img src={src} alt="" className="h-full w-full select-none" draggable={false} />;
}
```

After: only the import changes.

```jsx after
import { useMemo } from 'react';
import DottedMap from 'dotted-world-map';

export function WorldMap({ dark = false }) {
  const src = useMemo(() => {
    const map = new DottedMap({ height: 100, grid: 'diagonal' });
    const svg = map.getSVG({
      radius: 0.22,
      color: dark ? '#FFFFFF40' : '#00000040',
      shape: 'circle',
      backgroundColor: dark ? 'black' : 'white',
    });
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }, [dark]);

  return <img src={src} alt="" className="h-full w-full select-none" draggable={false} />;
}
```

| `dotted-map` 3.1.0 | 2.0, only the import changed |
| --- | --- |
| ![The world in grey dots on white, drawn by dotted-map 3.1.0](migrating-from-dotted-map/worked-example-dotted-map-3.1.0.svg) | ![The same world drawn by 2.0: wider, from longitude −179 to 179](migrating-from-dotted-map/worked-example-2.0.svg) |

The component passes every option that changed its default, so the dots have the same size, colour and layout. The map is wider, because 2.0 draws the world from longitude −179 to 179: New Zealand and the east of Siberia come into view, and the rest of the land is a little smaller in the same box. Add `region: { lat: { min: -56, max: 71 }, lng: { min: -168, max: 168 } }` to `new DottedMap(…)` to keep the 3.x crop. An overlay drawn over the image, such as lines between places, is placed by its own maths: check it against the new width and `viewBox`.

With 2.0 the `dark` prop can go. Put the SVG in the page, and let CSS colour it:

```jsx after
import { useMemo } from 'react';
import DottedMap from 'dotted-world-map';

export function WorldMap() {
  const svg = useMemo(
    () => new DottedMap({ height: 100 }).getSVG({ radius: 0.22, className: 'world-map', title: 'Where we work' }),
    [],
  );
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
// CSS: .world-map { color: rgb(0 0 0 / 25%) } .dark .world-map { color: rgb(255 255 255 / 25%) }
```

The string comes from the library, which escapes every value it writes, so it is safe to put into the page.

## Changes `dotted-map` 3.1.0 already has

2.0 lists these as breaking changes for its own 1.x users. Code written for `dotted-map` 3.1.0 needs nothing:

- **Pins stay on their map.** A pin belongs to the map it was added to, in both.
- **`DottedMap` is a class.** Both throw when it is called without `new`, and a map is an `instanceof` its class. 2.0 also exports it by name: `import { DottedMap } from 'dotted-world-map'`.
