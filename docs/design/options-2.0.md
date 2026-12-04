# 2.0 options and defaults

This is the whole option set of `@setkernel/dotted-map-next` 2.0 and the reason for each default.
An option that is not in the table below is not part of 2.0. A change that adds or changes an
option edits its row here in the same pull request.

The defaults were picked by looking at rendered output, not by argument. The renders are in
[`renders/`](renders/) and come from [`scripts/render-candidates.mjs`](../../scripts/render-candidates.mjs).

## Rules

1. **One unit.** Every length is in grid units. One grid unit is the distance between two
   neighbouring dots in a row. `height`, `width`, `radius` and the `viewBox` all use it. The
   library never deals in pixels: the SVG scales, and the page sets its size with CSS.
2. **One word per concept.**

   | Concept | Word | Not used |
   | --- | --- | --- |
   | Colour | `color` (`color`, `backgroundColor`, `countryColors`) | `fill`, `colour`, `theme` |
   | Dot size | `radius` | `size`, `scale`, `spacing` |
   | Map bounds | `region` | `bounds`, `crop`, `bbox`, `padding` |
   | Country | ISO 3166-1 alpha-3 code in capitals (`FRA`), the ids of `countries.geo.json`. Northern Cyprus and Somaliland have no ISO code: they are `CYN` and `SOL`. | names, alpha-2, `-99` |
   | Dot layout | `grid` | `layout`, `pattern` |

3. **CSS first.** The map takes its colour from the page (`currentColor`). The library writes
   `data-` attributes as hooks and leaves `class` to the caller. A JS option for looks exists only
   where page CSS cannot reach: an SVG used as a file, an `<img>` or a CSS background.
4. **1.x names stay.** No option is renamed. 2.0 changes defaults and one unit; each is listed
   under [Breaking changes](#breaking-changes).

## Options

"Map" options go to `new DottedMap(…)` and `getMapJSON(…)`. "SVG" options go to `getSVG(…)`.
"Pin" options go to `addPin(…)`. "Export" rows are named exports of the package, not options of a
call: they are in the table so that it holds the whole public surface.

A few cells name an issue in place of a value, such as "#58 sets it". That issue decides the value,
and its pull request writes it here.

| Option | Where | Type | Default | What it does | Use case |
| --- | --- | --- | --- | --- | --- |
| `height` | Map | finite number above 0, grid units | none: `height` or `width` is required | Sets the map's height. The width follows from the region. `NaN`, `Infinity` and a call with neither size throw an error that names the setting (1.x: `NaN` built a map with no dots). A map with more grid cells than the cap throws before the grid is built: the world at `height: 2000` is over it. #58 sets the cap (1.x: no cap on cells, 10,000 on each side). | Choosing the density: 60 is a hero image, 120 shows small islands. It also decides compute time and file size, so the caller picks it. |
| `width` | Map | finite number above 0, grid units | none | Sets the map's width. The height follows from the region. The checks and the cell cap of `height` apply. | A layout that is bound by width, such as a narrow column. |
| `countries` | Map | array of country codes | `[]`: the whole world | Draws only these countries and crops to their bounding box. Northern Cyprus is `CYN` and Somaliland is `SOL`. `'-99'` throws an error that names both (1.x: both had the id `-99`, and `['-99']` drew Somaliland alone). | A country or market page. |
| `region` | Map | `{ lat: { min, max }, lng: { min, max } }`, degrees | World: lat −56 to 71, lng −179 to 179. With `countries`: their bounding box. | Crops the map to this box. A bound outside the Mercator range throws a `RangeError` that names the field: `lat.max: 90`, `lat.min: -90` and `lng.max: 181` do. #58 sets the exact bounds (1.x: took all three and built a map with no dots). | Zooming on a continent, or cutting off overseas territories. |
| `grid` | Map | `'vertical'` or `'diagonal'` | `'diagonal'` (1.x: `'vertical'`) | `vertical` puts dots in straight columns. `diagonal` shifts every other row by half a unit. | `diagonal` follows coastlines. `vertical` gives a pixel-grid look. |
| `avoidOuterPins` | Map, and the `without-countries` entry | boolean | `false` | `getPin` and `addPin` return `undefined` for a point outside the drawn countries, and `addPin` stores nothing (1.x: `addPin` returned an object with no position and stored a point that was drawn at `0,0`). `getMapJSON` writes the country outlines only with this option (1.x: always; on the vertical grid they are 237,175 of the 301,604 bytes of the world at `height: 60`). The `without-countries` entry throws when the option is set and the `map` has no outlines (1.x: placed the pin anyway). | Plotting raw coordinates without pins in the sea. |
| `map` | `without-countries` entry only | parsed `getMapJSON` output of 2.0 | required | Supplies the precomputed grid. The object is read and never changed (1.x: `addPin` wrote the pin into it). No field of it can put markup into the SVG (1.x: a string in `width` went into the `viewBox` as it was). | Shipping the small entry to a browser. |
| `map.version` | `getMapJSON` output, read by the `without-countries` entry, **new** | #57 sets it | none: `getMapJSON` always writes it (1.x: no such field) | Names the format of a precomputed map. A `map` without it, such as 1.x output with its `points` object, throws an error that says to make the map again. | A map file left over from 1.x fails at once with a message that says what to do, and does not draw a wrong map. |
| `shape` | SVG | `'circle'` or `'hexagon'` | `'circle'` | Sets the shape of every dot. Any other value, such as `'square'`, throws (1.x: drew circles). | Hexagons for a honeycomb look. |
| `radius` | SVG | number, grid units | `0.3` (1.x: `0.5`) | Sets the dot size, from the centre to the edge (hexagon: to a flat side). At `0.5` a dot touches its neighbours. A string such as `'5px'`, a negative number and `NaN` throw (1.x: `'5px'` drew a radius of 5, the other two drew `0.5`). | A lighter or heavier map at the same density. |
| `color` | SVG | CSS colour | `'currentColor'` (1.x: `'current'`, which is not a colour) | Sets the dot colour. A colour in CSS syntax is written as given; #46 lists the forms. A value that is not a colour throws: `#12345`, `notacolour(`, `url(#a)`, `red; x` (1.x: took hex of 3 to 6 digits, `rgb()`, `rgba()`, `hsl()` and `hsla()` with commas and whole numbers, and any bare word; it wrote `#000000` for the rest, `#11223344` and `rgb(0 0 0 / 50%)` among them). | The default follows the page's text colour, so light and dark themes work with no JS. |
| `backgroundColor` | SVG | CSS colour | none: nothing is drawn (1.x: `transparent`, in a `style` attribute) | Draws an opaque rectangle behind the dots. Checked as `color` is. | A file that stands alone: a social image, an export. A page uses CSS instead. |
| `className` | SVG, **new** | string | none | Sets `class` on the root `<svg>`. | Sizing and theming the returned string with utility classes or CSS modules, without string surgery. |
| `countryColors` | SVG, **new** | object: country code to CSS colour | none | Colours the dots of the listed countries. Each colour is checked as `color` is. | Highlighting markets, or a simple choropleth, where page CSS cannot reach. |
| `title` | SVG, **new** | string | none: the root has `aria-hidden="true"` | Adds `<title>` as the first child, and `role="img"` and `aria-label` on the root. The text is escaped. | An accessible name when the map carries information, such as office locations. |
| `description` | SVG, **new** | string | none | Adds `<desc>` after the `<title>`. The text is escaped. | A sentence for screen readers that says what the map shows: "Our 4 offices". |
| `lat`, `lng` | Pin | finite number, degrees | required | Places the pin on the nearest grid dot. A value that is missing, not a finite number or out of range (`lat: 90`, `lng: 181`) throws an error that names `lat` or `lng`; `getPin` checks the same (1.x: an error from proj4 that named neither, and `lng: 181` put the pin at −179). | Marking a place. |
| `data` | Pin | `Data`, the type parameter of the map: `new DottedMap<{ name: string }>(…)` (1.x: `any`) | none | Comes back with the point from `getPoints()`. | Joining a pin to the app's own record, for a tooltip or a link. A misspelt field is a compile error. |
| `svgOptions.color` | Pin | CSS colour | the map's `color`, so `'currentColor'` with no option (as in 1.x) | Sets this pin's colour. Checked as `color` is. | Making one place stand out, or giving the pins a brand colour. |
| `svgOptions.radius` | Pin | number, grid units | twice the map's `radius`, so `0.6` with no option (1.x: the map's `radius`) | Sets this pin's size. Checked as `radius` is. `0` is written as `r="0"` (1.x: `0` drew the map's `radius`). | A heavier or a lighter pin. The default alone makes a pin visible. |
| `clearCache()` | Export, main entry, **new** | function, no argument | none: nothing is cleared without a call. The cache holds at most 16 grids, and the 17th pushes the first one out (1.x: every grid, with no limit) | Empties the cache of computed grids. | A server that builds maps from many settings and wants the memory back. A test that needs a cold start. |
| `DottedMap` | Export, main entry, **new** as a named export | class, with the type parameter `Data` for a pin's `data` | none | `import { DottedMap } from '@setkernel/dotted-map-next'`. In both entries a map is an instance of its class, so `instanceof` is `true` (1.x: `false`, the constructor returned a plain object). | CommonJS code that does not want `require(…).default`. Code that tells a map from other objects with `instanceof`. |
| `Pin`, `Point`, `SvgSettings`, `Region` | Export, main entry, types only, **new** | TypeScript types | none: nothing at run time (1.x: `import type { Pin }` fails with TS2614) | Names the argument of `addPin`, a point from `getPoints()`, the argument of `getSVG` and the `region`. | Typing the props of a wrapper component or a list of pins under `strict`, without copying the shapes. |

A pin with no `svgOptions` is drawn in the map's colour at twice the radius of a dot. In 1.x it
looked exactly like a dot and could not be seen.
[Pins](#pins-twice-the-dot-radius-wins) has the comparison.

### What #42 to #60 add or change

Each of these issues has its rows above, or a reason why it needs none.

| Issue | Rows | Without a row, and why |
| --- | --- | --- |
| #42 pins stay on their map | `map` | `addPin` has no new option. It changes one map, not the cached grid: see [Breaking changes](#breaking-changes). |
| #43 a pin that cannot be placed | `lat`, `lng`, `avoidOuterPins` | |
| #44 cache limit and `clearCache` | `clearCache()` | The limit of 16 grids is fixed, so it is not an option. It is in the `clearCache()` row. |
| #45 escaped SVG output | `map` | No option. Every string is escaped and every number is coerced before it is written. |
| #46 colour syntax and thrown errors | `color`, `backgroundColor`, `countryColors`, `svgOptions.color`, `radius`, `svgOptions.radius`, `shape` | |
| #47 background as a `<rect>` | `backgroundColor` | |
| #48 accessible output | `title`, `description` | |
| #49 `viewBox` that holds the edge dots | none | No option. [Candidates](#candidates) says why there is no `padding`. |
| #50 hexagon `radius` | `radius` | |
| #51 smaller SVG output | none | No option: it changes how the markup is written, not what a caller passes. |
| #52, #53 no proj4 | none | No option: the same grid from built-in maths. The `lat` and `lng` checks are #43's. |
| #54 bounding-box check | none | No option: the same grid, built faster. |
| #55 quantised outlines | none | No option: the same countries in a smaller bundle. |
| #56 `getMapJSON` without outlines | `avoidOuterPins` | |
| #57 versioned map format | `map`, `map.version` | |
| #58 validation limits | `height`, `width`, `region` | The limits are fixed, so they are not options. They are in these rows. |
| #59 ids of Northern Cyprus and Somaliland | `countries` | |
| #60 exported types | `DottedMap`, `Pin`, `Point`, `SvgSettings`, `Region`, `data` | |

## Candidates

| Candidate | Decision | Reason |
| --- | --- | --- |
| Dot spacing or density | Dropped | `height` and `width` already are the density: they count grid units. Size on the page is CSS. A `spacing` in pixels would be a second unit system (rule 1). |
| More shapes | Dropped for 2.0 | No use case here needs one. `getPoints()` gives every dot's position for a custom shape. Each built-in shape needs its own size rule and render comparison, and adding one later breaks nothing. |
| Per-country colours or highlight | Kept, as CSS on `data-country`, plus `countryColors` | Highlighting the countries a company works in is the most common thing 1.x cannot do. CSS covers a page. `countryColors` covers files and images (rule 3). One map of code to colour covers both highlight and choropleth, so there is no separate `highlight` option. |
| `data-country` attributes | Kept, always on, no option | Dots are grouped: `<g data-country="FRA">`. That costs one element per country, not one attribute per dot. `[data-country="FRA"] { color: … }` styles a country, and one delegated listener handles hover and click. It needs each dot to know its country, so the grid and the precomputed JSON must carry it; the cost in time and bytes has to be measured first. |
| Padding | Dropped | Space around the map is the page's CSS `padding`. What users hit in 1.x is clipping, and that is fixed without an option: the `viewBox` holds every dot whole. |
| Bounds and crop | Kept as `region` | `region` already is both. No second word (rule 2). |
| `className` | Kept, root element only | See the table. Classes on inner elements are not needed: the hooks are `data-country` and `data-pin`. |
| Id prefix | Dropped | The output has no `id`, so nothing can collide when a page holds two maps. |
| CSS custom properties | Dropped | `currentColor` and the `data-` hooks already let CSS set every colour. A custom property would be a second way to say the same thing, and it also has no effect inside an `<img>`. |
| Output helpers | No new one | `getSVG()` and `getPoints()` stay. A data-URL helper is one line (`'data:image/svg+xml;utf8,' + encodeURIComponent(svg)`) and belongs in the README. Framework components belong in their own packages. PNG export needs a rasteriser as a dependency. |

## Defaults, chosen by comparison

Each sheet shows its candidates on a light page (`#ffffff`, text `#1f2328`) and a dark page
(`#0d1117`, text `#e6edf3`). The cells named "1.x" are drawn as 1.1.2 drew them: the vertical
grid, radius 0.5 in the unit 1.x gave each shape, black dots, and a `viewBox` that starts at the
centre of the first dot. The library no longer draws that, so the script does. The other
cells take the page's text colour through `currentColor`. A candidate is named `grid-radius`.

### Grid: `diagonal` wins

Rows, top to bottom: 1.x, `vertical-0.3`, `diagonal-0.3`. World, height 40.

![World, circles: 1.x, vertical 0.3, diagonal 0.3, each on a light and a dark page](renders/world-circle.svg)

On the vertical grid the dots line up in rows and columns, and the eye reads the lines before the
land. Coasts turn into stairs: see the west coast of Africa and both coasts of South America. On
the diagonal grid every dot has six neighbours at the same distance, so the texture is even in
every direction and slanted coasts stay smooth. The diagonal grid also has 14% more dots at the
same `height` (3,085 against 2,701 at height 60), which is why small islands survive.

### Radius: `0.3` wins

Columns, left to right: 1.x (radius 0.5), `diagonal-0.35`, `diagonal-0.3`, `diagonal-0.25`. France, height 40.

![France, circles: 1.x, then radius 0.35, 0.3 and 0.25 on the diagonal grid](renders/country-circle.svg)

- `0.5` (1.x): the dots touch. The map is a solid shape with a rough edge, not a dotted map.
- `0.35`: reads well on the light page. On the dark page light dots look larger than they are,
  and at thumbnail size they start to merge.
- `0.25`: clean on the dark page, washed out on the light page. The gaps are wider than the dots.
- `0.3`: the gap between two dots (0.4) is a little more than a dot's radius. The dots stay
  separate at thumbnail size and the shape still holds on both pages.

### Hexagons: the same unit and the same default

Columns, left to right: 1.x (`radius: 0.5`), `diagonal-0.5`, `diagonal-0.38`, `diagonal-0.3`. France, height 40.

![France, hexagons: 1.x, then radius 0.5, 0.38 and 0.3 in grid units](renders/country-hexagon.svg)

In 1.x a hexagon is √3 times wider than its `radius` says. At the default, each hexagon is 1.73
units wide on a grid of 1, so they overlap into a blob (first column). The README's own hexagon
images avoid this by hand: `images/france-diagonal-hexagon-light.svg` was drawn at `radius: 0.22`.
In 2.0 `radius` means the same for both shapes: centre to edge, and `0.5` touches the neighbour.
On the diagonal grid hexagons at `0.5` tile with no gap (second column), which is a silhouette, not
a dotted map. `0.38` is that hand-tuned 0.22 in the new unit; it is heavy for the same reason
`0.35` is heavy for circles. `0.3` wins again, so one default serves both shapes. The winner on
the world:

![World, hexagons at the winning defaults, on a light and a dark page](renders/world-hexagon.svg)

### Pins: twice the dot radius wins

The call is `map.addPin({ lat, lng })` with no `svgOptions`, on the winning dots. There are three
pins: New York (on a coast), Paris (inland) and Honolulu (at sea, beside a lone dot). No candidate
uses a colour the page did not give: each one draws with `currentColor` only. World, height 60.

Rows, top to bottom: `same`, `radius-0.6`, `radius-0.75`, `ring`, `dim`, `gap`.

![World, circles: six looks for a default pin, each on a light and a dark page](renders/pins-circle.svg)

![World, hexagons: the same six looks for a default pin](renders/pins-hexagon.svg)

- `same` (the 1.x rule: the map's colour and the map's radius): the pin is a dot. On land it
  cannot be found. At sea it reads as an island.
- `radius-0.6` (the map's colour, twice the map's radius): the pin has four times the area of a
  dot. It can be found on both pages, on land, on the coast and at sea. It stays a dot of its own:
  0.1 of a unit is left between it and each neighbour. Nothing else on the map changes.
- `radius-0.75`: easier to spot at the size of this page. But it overlaps its six neighbours
  (0.75 + 0.3 is more than 1). Up close the pin is a blot with six bumps, and a hexagon pin loses
  its shape.
- `ring` (a hollow pin: outer radius 0.7, line width 0.2): the best marker at sea. On land, at
  the size of this page, it reads as a missing dot, a hole in the map. Most pins are on land.
- `dim` (dots at 40% opacity; the pin at full colour and radius 0.6): the pins are the clearest of
  all. But a second colour taken from `currentColor` can only be weaker than it, so the map has to
  change, not the pin. Every dot fades. The light page gets the washed-out look that ruled out
  radius 0.25, and a map with one pin would look different from a map with none.
- `gap` (radius 0.6; the six dots around the pin are left out): the cleanest look with three
  pins. But each pin hides up to six dots of land. At height 60 one dot is 2.8° of longitude wide,
  so a country the size of Belgium is one or two dots. A pin on Paris can then remove a
  neighbouring country, and its `data-country` group with it. The damage grows with every pin.
  It also needs a rule of its own and an option to turn it off.

`radius-0.6` wins. It is one default and no new markup: a pin with no `svgOptions.radius` gets
twice the map's `radius`. It follows the map: a caller who sets `radius: 0.22` gets pins of 0.44.
The README's quick start chose almost the same ratio by hand (pins of 0.4 on dots of 0.22). The
default of `svgOptions.color` stays the map's `color`, so a default pin is right on both pages
with no option.

It is also the quietest of the candidates that can be seen. A caller who wants a louder pin sets
`svgOptions.color`, or styles `[data-pin]` in the page's CSS.

## The zero-config call

`new DottedMap({ height: 60 }).getSVG()`

**Before (1.1.2).** The call throws `TypeError: Cannot read properties of undefined (reading
'shape')`, because `getSVG` needs an argument. The render below shows `getSVG({})`:

![1.x zero-config output on a light and a dark page](renders/zero-config-before.svg)

- Every dot has `fill="current"`. That is not a colour, so browsers fall back to black. On a dark
  page the map cannot be seen.
- The dots touch (`radius` 0.5 on a grid of 1).
- The `viewBox` starts at the centre of the first dot, so the top row and the left column are cut
  in half.
- The root carries `style="background-color: transparent"`. It does nothing, and a strict
  Content-Security-Policy reports it.

**After (2.0).** The same call, no argument:

![2.0 zero-config output on a light and a dark page](renders/zero-config-after.svg)

The map takes the page's text colour, so it is right on both pages with no option and no JS. The
string is 110,237 bytes against the 134,825 of 1.1.2, with 14% more dots, because the colour is
written once.

## Output markup

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.5 -0.5 126.5 60.76" fill="currentColor" class="…">
  <title>…</title>                                          <!-- only with `title`, with role="img" and aria-label on the root -->
  <desc>…</desc>                                            <!-- only with `description` -->
  <rect x="-0.5" y="-0.5" width="100%" height="100%" fill="…"/>  <!-- only with `backgroundColor` -->
  <g data-country="FRA"><circle cx="64.5" cy="13.86" r=".3"/>…</g>
  <g data-country="DEU" color="…">…</g>                     <!-- `countryColors` sets `color` on the group -->
  <g data-pin=""><circle cx="64" cy="16.45" r=".6"/><circle cx="37" cy="19.92" r=".4" color="…"/>…</g>
</svg>
```

- A pin with no `svgOptions` has `r` at twice the dots' and no `color` of its own. `data-pin` is
  written with an empty value: the output must be XML, and a bare `<g data-pin>` does not parse in
  a file or an `<img>`.
- The root has `fill="currentColor"`. A `color` option sets the `color` attribute on the root, a
  group or a pin, never `fill` on a dot. So CSS themes every part the same way, with `color`.
- No `style` attribute and no `id` anywhere.
- Without `title`, the root has `aria-hidden="true"`.
- The `viewBox` starts at −0.5 and holds every grid dot whole.
- Numbers have at most two decimals.

## Breaking changes

Each needs a line in the 2.0 migration notes.

| Change | What a 1.x caller does |
| --- | --- |
| `grid` defaults to `'diagonal'` | Pass `grid: 'vertical'`. |
| `radius` defaults to `0.3` | Pass `radius: 0.5`. |
| A hexagon's `radius` is in grid units | Multiply the old value by √3 (1.732): `0.22` becomes `0.38`. |
| `color` defaults to `'currentColor'` | Pass `color: '#000'`. |
| A pin's `svgOptions.radius` defaults to twice the map's `radius` | Pass the map's radius as the pin's `svgOptions.radius`. |
| The `viewBox` starts at −0.5 and is up to one unit larger | Nothing to do; `map.image` reports the new size. |
| Dots have no `fill` of their own; the background is a `<rect>` | Change selectors or snapshot tests that read the markup. |
| A pin belongs to the map it was added to. In 1.x it went into the cached grid, so every later map with the same settings drew it too. Changing a point from `getPoints()`, or `image.region`, changes no other map (#42) | Call `addPin` on each map that shows the pin. |
| `addPin` and `getPin` can return `undefined`: with `avoidOuterPins`, a pin outside the countries is not stored (#43) | Check the result before reading `x` or `y`. |
| `addPin` and `getPin` throw on a `lat` or `lng` that is missing, not finite or out of range. `lng: 181` no longer wraps round (#43) | Check coordinates that come from user input, or catch the error. |
| Strings are escaped and numbers are coerced before they are written (#45) | Nothing to do, unless a precomputed map was edited by hand: make it again with `getMapJSON`. |
| `getSVG` throws on an invalid `color`, `backgroundColor`, `radius` or `shape`, and on an invalid pin colour or radius. 1.x drew `#000000`, `0.5` or circles (#46) | Fix the value. Catch the error where the value comes from user input. |
| A pin with `svgOptions.radius: 0` is drawn with `r="0"`, not at the map's `radius` (#46) | Leave `svgOptions.radius` out to get the default size. |
| `getMapJSON` leaves the country outlines out. The `without-countries` entry throws when `avoidOuterPins` is set and the map has none (#56) | Pass `avoidOuterPins: true` to `getMapJSON` as well. |
| Precomputed maps have a new format with a `version`. A 1.x map throws (#57) | Make every precomputed map again with `getMapJSON` from 2.0. |
| `height: NaN` throws. A `region` outside the Mercator range throws a `RangeError`. A map over the cell cap throws; 1.x allowed up to 10,000 on each side (#58) | Clamp a `region` that reaches a pole. Lower `height` or `width` for a map over the cap. |
| `countries: ['-99']` throws (#59) | Use `'CYN'` for Northern Cyprus or `'SOL'` for Somaliland. |
| `DottedMap` is a named export, and a map is an instance of it (#60) | Import `{ DottedMap }`, and call it with `new`: 1.x also worked without. |

## Regenerating the renders

```sh
npm run build && node scripts/render-candidates.mjs
```

The script imports the built package and draws every cell from its grid, so the dots are where the
build in the tree puts them. The files in `renders/` are generated: change the script, not the
files. `.gitignore` ignores `*.svg`, so a new render file needs `git add -f`.
