# Migrating from `svg-dotted-map`

This page is for code that uses [`svg-dotted-map`](https://www.npmjs.com/package/svg-dotted-map) 2.x, directly or through Magic UI's Dotted Map, and moves to `dotted-world-map`. The `dotted-world-map/svg-dotted-map` entry has svg-dotted-map's `createMap`: the same options, and the same `points` and `addMarkers`. Change the import and the code runs.

## In one minute

```sh
npm uninstall svg-dotted-map
npm install dotted-world-map
```

`dotted-world-map` needs Node.js 22.12 or later to run on the server; in the browser, any bundler that reads `exports` works. Change the import:

| `svg-dotted-map` 2.x | `dotted-world-map` |
| --- | --- |
| `import { createMap } from 'svg-dotted-map'` | `import { createMap } from 'dotted-world-map/svg-dotted-map'` |
| `createMap({ …, countries })` | `import { createMap } from 'dotted-world-map/svg-dotted-map/countries'` |

Nothing else changes:

```ts
import { createMap } from 'dotted-world-map/svg-dotted-map';

const { points, addMarkers } = createMap({ width: 150, height: 75, mapSamples: 4500 });
const markers = addMarkers([{ lat: 40.7128, lng: -74.006, size: 8 }]);
// points: [{ x, y }, …]; markers: [{ x, y, size: 8 }]
```

For Magic UI's Dotted Map, change the import at the top of `components/magicui/dotted-map.tsx` (or wherever `npx shadcn add` put it):

```diff
-import { createMap } from "svg-dotted-map"
+import { createMap } from "dotted-world-map/svg-dotted-map"
```

`test/svg-dotted-map.test.ts` runs svg-dotted-map's README example and Magic UI's `dotted-map.tsx` with only that line changed, and checks what they draw.

## Which entry

- **`dotted-world-map/svg-dotted-map`** finds land with a mask of half-degree cells made from the country outlines when the package is built, so it ships no outlines and no dependency. Its size, bundled with what it imports, is the row "`svg-dotted-map` (`createMap`, the API of svg-dotted-map) and its dependencies" of [`docs/numbers.md`](numbers.md), beside svg-dotted-map's own bundle in the comparison table there. It throws for a `countries` option.
- **`dotted-world-map/svg-dotted-map/countries`** tests each point against the country outlines, so it takes `countries`. It is about as large as the main entry, because it ships the outlines, and it depends on `@turf/boolean-point-in-polygon`, as the main entry does. Import it only when you use `countries`.

## What stays the same

- The options: `width`, `height`, `mapSamples` (default 6000), `radius` (default 0.3), `region` (default: latitude -56 to 71, longitude -179 to 179) and `countries`.
- The grid: `rows = round(√(mapSamples ÷ aspect))`, `columns = round(rows × aspect)`, inside a margin of 1.25 × `radius`. A point's `x` and `y` are the numbers svg-dotted-map gives for the same cell, to the last bit.
- `points`: a new array on each call, of `{ x, y }` objects and nothing else, row by row from the top and left to right in a row.
- `addMarkers(markers)`: each marker moves to its grid cell and keeps every field but `lat` and `lng`. For a map without `countries`, the `x` and `y` of each marker are svg-dotted-map's, to the last bit.
- The last map is kept: a component that calls `createMap` with the same options on each render builds the grid once.
- The latitude of `region` is clamped to -85 to 85.

## What differs

| What | `svg-dotted-map` 2.1.0 | `dotted-world-map` |
| --- | --- | --- |
| Which cells are land | Its own outlines, rounded to 0.01°. | The outlines of this package, at 0.001°, through a half-degree mask in `/svg-dotted-map` and directly in `/countries`. About 3% of svg-dotted-map's points are sea here, and there are about 2% more points, on coasts and islands: on the README's map, 1,540 points against 1,511, of which 1,471 are the same. |
| `countries` | Taken by `createMap`. | Taken by the `/countries` entry. `/svg-dotted-map` throws `The countries option needs the country outlines: import { createMap } from 'dotted-world-map/svg-dotted-map/countries'`. An empty array is the world, as before. |
| A country's box | The box of its outlines. | The box of this package's outlines, which are more detailed: the box, and so the grid and every marker of a `countries` map, are a little different. |
| A code that is not a country | Left out of the map; with only such codes, the map has no points. | Throws `Invalid country codes: XYZ`. |
| Northern Cyprus and Somaliland | Both have the code `-99`, which draws only one of them. | `CYN` and `SOL`; `-99` throws. |
| `width: 0` | Never returns. | Throws a `RangeError`: `width must be a positive finite number, got 0`. |
| `width` or `height` negative, 0 or `Infinity` otherwise | No points, and markers at `NaN`. | Throws the same `RangeError`. |
| `width` or `height` as a string, such as `'150'` | Works: JavaScript turns it into a number. | Throws the same `RangeError`: pass a number. |
| `countries` that is not an array | A string throws `TypeError: o.map is not a function`; a number is ignored. | Throws `TypeError: countries must be an array`. |
| `mapSamples` above about a million cells | Runs for as long as it takes. | Throws a `RangeError` that names the grid, as `DottedMap` does above 1,000,000 cells. |
| A `region` past the 180th meridian | No land past it. | `/svg-dotted-map` reads a longitude past 180 from the other side, so the land there is drawn; `/countries` has no land past it, as before. |
| Types | Only `createMap` is exported. | `CreateMapOptions`, `CreatedMap`, `Marker`, `Point` and `Region` are exported too. |
