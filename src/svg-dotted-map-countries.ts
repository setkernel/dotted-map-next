// `dotted-world-map/svg-dotted-map/countries`: the `createMap` of
// `dotted-world-map/svg-dotted-map`, with the country outlines. It takes
// svg-dotted-map's `countries` option, and tests each point against the
// outlines instead of the half-degree land mask.
import inside from '@turf/boolean-point-in-polygon';
import { createMapFor } from './create-map';
import { getWorld } from './outlines';
// The types come from the other entry, so that the build writes them there
// and this entry's types import them from it.
import type { CreatedMap, CreateMapOptions, Region } from './svg-dotted-map';

export type {
  CreatedMap,
  CreateMapOptions,
  Marker,
  Point,
  Region,
} from './svg-dotted-map';

/**
 * As `createMap` of `dotted-world-map/svg-dotted-map`, and with `countries`,
 * the map shows only those countries, in their box unless `region` is given.
 * A code that is not a country of `dotted-world-map` throws.
 */
export const createMap: (options: CreateMapOptions) => CreatedMap =
  createMapFor((countries) => {
    const world = getWorld();
    const ids = world.features.map(({ id }) => id);
    const unknown = countries.filter((country) => !ids.includes(country));
    if (unknown.length > 0) {
      throw new Error(`Invalid country codes: ${unknown.join(', ')}`);
    }
    const features =
      countries.length > 0
        ? countries.map((country) => world.features[ids.indexOf(country)])
        : world.features;

    // Each polygon with its box (west, south, east, north): a point is tested
    // only against the polygons whose box holds it.
    const polygons = features.flatMap(({ geometry }) =>
      geometry.coordinates.map((coordinates) => {
        const vertices = coordinates.flat();
        const lngs = vertices.map(([lng]) => lng);
        const lats = vertices.map(([, lat]) => lat);
        return {
          polygon: { type: 'Polygon' as const, coordinates },
          box: [
            Math.min(...lngs),
            Math.min(...lats),
            Math.max(...lngs),
            Math.max(...lats),
          ],
        };
      }),
    );
    const region: Region | undefined =
      countries.length > 0
        ? {
            lat: {
              min: Math.min(...polygons.map(({ box }) => box[1])),
              max: Math.max(...polygons.map(({ box }) => box[3])),
            },
            lng: {
              min: Math.min(...polygons.map(({ box }) => box[0])),
              max: Math.max(...polygons.map(({ box }) => box[2])),
            },
          }
        : undefined;

    return {
      region,
      isLand: (lng, lat) =>
        polygons.some(
          ({ polygon, box }) =>
            lng >= box[0] &&
            lat >= box[1] &&
            lng <= box[2] &&
            lat <= box[3] &&
            inside([lng, lat], polygon),
        ),
    };
  });
