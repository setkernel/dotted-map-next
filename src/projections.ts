// The ten projections of dotted-map 3.x, by its names. dotted-map 3.1.0 hands
// each one to proj4 as a string with `+datum=WGS84`. These are the maths that
// proj4 2.23.0 does for those strings: on the WGS84 ellipsoid for mercator,
// equirectangular, equalEarth, sinusoidal, orthographic and gallPeters, and on
// the sphere of its semi-major axis for robinson, mollweide, miller and
// vanDerGrinten. The plane is in units of that axis: the grid divides by the
// map's size, so proj4's 6378137 metres would change no dot and no pin.
//
// A forward function takes the longitude from the centre and the latitude, in
// radians, and gives `[x, y]`, or `undefined` for a place the projection does
// not draw: the far side of the orthographic globe. An inverse function gives
// that longitude and latitude back, or `undefined` for a position off the
// projection's outline. proj4 moves such a position onto the outline, and a
// dot there would fall outside the drawn shape of the world.
//
// Each projection is an object whose maths are built when `setup` is called,
// with nothing worked out when the module loads: a bundler then leaves out
// every projection that a program does not import.

import type { Region } from './without-countries';

export type ProjectionName =
  | 'mercator'
  | 'equirectangular'
  | 'robinson'
  | 'equalEarth'
  | 'mollweide'
  | 'miller'
  | 'sinusoidal'
  | 'orthographic'
  | 'gallPeters'
  | 'vanDerGrinten';

/** A projection by its name, as dotted-map 3.x takes it. */
export interface Projection {
  name: ProjectionName;
  /**
   * In degrees. `lng` is the central meridian of every projection. `lat` is
   * the latitude the orthographic globe is seen from, and the other
   * projections leave it out. Default: `{ lat: 0, lng: 0 }`.
   */
  center?: { lat: number; lng: number };
}

type Plane = [number, number];
type Maths = readonly [
  forward: (lambda: number, phi: number) => Plane | undefined,
  inverse: (x: number, y: number) => Plane | undefined,
];

/** A projection's maths for one centre, in degrees, as the grid uses them. */
export interface Planar {
  /** `[x, y]` of a `lng` and `lat`, or `undefined` where nothing is drawn. */
  forward: (lng: number, lat: number) => Plane | undefined;
  /** `[lng, lat]` of an `x` and `y`, or `undefined` off the outline. */
  inverse: (x: number, y: number) => Plane | undefined;
  /**
   * The box of the region on the plane, by dotted-map 3.1.0's method: 101
   * points along each side of the region and along its diagonal, the ones
   * the projection draws. `[xMin, yMin, xMax, yMax]`, infinite when it draws
   * none.
   */
  box: (region: Region) => [number, number, number, number];
}

/**
 * The maths of one projection: pass it as `projection` to the
 * `without-countries` entry to place pins on a map drawn in it.
 */
export interface ProjectionMaths {
  readonly name: ProjectionName;
  /**
   * The maths for a centre, in degrees: a `lat` or `lng` left out is 0. The
   * library calls it; nothing else needs to.
   */
  readonly setup: (center?: { lat?: number; lng?: number }) => Planar;
}

const PI = Math.PI;
const HALF_PI = PI / 2;
const D2R = PI / 180;
const R2D = 180 / PI;
const EPSLN = 1e-10;
// proj4's limit for a longitude in radians, a little above π: one further
// from the centre is taken from the other side, once.
const SPI = 3.14159265359;

// WGS84: its eccentricity squared, from its flattening, and its eccentricity.
const ES = (2 - 1 / 298.257223563) / 298.257223563;
const E = ES ** 0.5;

const wrap = (lambda: number) =>
  Math.abs(lambda) <= SPI ? lambda : lambda - Math.sign(lambda) * 2 * PI;

// The distance along a meridian from the equator, as proj4's pj_mlfn works it
// out, with the coefficients its pj_enfn gives for WGS84.
const meridian = (phi: number) => {
  const s = Math.sin(phi);
  const t = s * s;
  return (
    0.9983242984313436 * phi -
    s *
      Math.cos(phi) *
      (0.005018678421484986 +
        t *
          (0.000021002980978867826 +
            t * (1.0936603392140145e-7 + t * 6.178058818421671e-10)))
  );
};

// proj4's qsfnz: the authalic q for the sine of a latitude.
const q = (s: number) =>
  (1 - ES) * (s / (1 - ES * s * s) + Math.atanh(E * s) / E);

// The maths of the projections whose `x` is the longitude times a function of
// the latitude, and whose `y` is a function of the latitude that grows with
// it: all but the orthographic and Van der Grinten. The inverse finds the
// latitude of a `y` by halving the interval to the last bit, once for each
// row of the grid.
const cylindrical = (
  X: (phi: number) => number,
  Y: (phi: number) => number,
): Maths => {
  let lastY: number | undefined;
  let lastPhi: number | undefined;
  return [
    (lambda, phi) => [lambda * X(phi), Y(phi)],
    (x, y) => {
      if (y !== lastY) {
        lastY = y;
        let low = -HALF_PI;
        let high = HALF_PI;
        for (let i = 0; i < 64; i += 1) {
          const middle = (low + high) / 2;
          if (Y(middle) < y) low = middle;
          else high = middle;
        }
        // None for a `y` past a pole.
        lastPhi = Math.abs(Y(low) - y) <= 1e-9 ? low : undefined;
      }
      if (lastPhi === undefined) return undefined;
      const lambda = x / X(lastPhi);
      // None for an `x` past the edge of its row.
      return Math.abs(lambda) <= SPI ? [lambda, lastPhi] : undefined;
    },
  ];
};

export const mercator: ProjectionMaths = {
  name: 'mercator',
  setup: (center) =>
    planar(center, () =>
      cylindrical(
        () => 1,
        (phi) => Math.atanh(Math.sin(phi)) - E * Math.atanh(E * Math.sin(phi)),
      ),
    ),
};

export const equirectangular: ProjectionMaths = {
  name: 'equirectangular',
  setup: (center) => planar(center, () => cylindrical(() => 1, meridian)),
};

// Robinson's table: the length of the parallel and its distance from the
// equator, every 5° from the equator to the pole, in ten-thousandths.
const ROBINSON = [
  [
    10000, 9986, 9954, 9900, 9822, 9730, 9600, 9427, 9216, 8962, 8679, 8350,
    7986, 7597, 7186, 6732, 6213, 5722, 5322,
  ],
  [
    0, 620, 1240, 1860, 2480, 3100, 3720, 4340, 4958, 5571, 6176, 6769, 7346,
    7903, 8435, 8936, 9394, 9761, 10000,
  ],
];
// proj4 holds a cubic for each 5° of each column, in the degrees past its
// start: a cubic spline through the table, flat at the equator for the
// lengths and straight there for the distances, one cubic from 80° to 90°,
// with each coefficient to six digits. They are those coefficients, rebuilt
// here the first time they are needed.
let robinsonCubics: number[][][] | undefined;
const robinsonColumn = (column: 0 | 1, scale: number) => (phi: number) => {
  robinsonCubics ??= ROBINSON.map((table, straight) => {
    const v = table.map((value) => value / 1e4);
    // The slope at each 5°, by Gauss–Seidel.
    const m = v.map(() => 0);
    for (let k = 0; k < 200; k += 1) {
      if (straight) m[0] = ((3 * (v[1] - v[0])) / 5 - m[1]) / 2;
      for (let i = 1; i < 18; i += 1) {
        m[i] = ((3 * (v[i + 1] - v[i - 1])) / 5 - m[i - 1] - m[i + 1]) / 4;
      }
      m[18] = m[16] - (2 * (2 * v[17] - v[16] - v[18])) / 5;
    }
    return v.slice(0, 18).map((a, i) => {
      const d = (v[i + 1] - a) / 5;
      return [
        a,
        m[i],
        (3 * d - 2 * m[i] - m[i + 1]) / 5,
        (m[i] + m[i + 1] - 2 * d) / 25,
      ].map((c) => +c.toPrecision(6));
    });
  });
  // The interval and the degrees past its start, in proj4's order.
  const i = Math.min(Math.floor(Math.abs(phi) * (R2D / 5)), 17);
  const d = R2D * (Math.abs(phi) - (1 / (R2D / 5)) * i);
  const [a, b, c, e] = robinsonCubics[column][i];
  return scale * (a + d * (b + d * (c + d * e)));
};

export const robinson: ProjectionMaths = {
  name: 'robinson',
  setup: (center) =>
    planar(center, () => {
      const Y = robinsonColumn(1, 1.3523);
      return cylindrical(robinsonColumn(0, 0.8487), (phi) =>
        phi < 0 ? -Y(phi) : Y(phi),
      );
    }),
};

// Equal Earth on the ellipsoid, from the parametric latitude of the authalic
// one, with the published coefficients.
export const equalEarth: ProjectionMaths = {
  name: 'equalEarth',
  setup: (center) =>
    planar(center, () => {
      const qp = q(1);
      const r = Math.sqrt(qp / 2);
      const m = Math.sqrt(3) / 2;
      const theta = (phi: number) => Math.asin((m * q(Math.sin(phi))) / qp);
      return cylindrical(
        (phi) => {
          const t = theta(phi);
          const t2 = t * t;
          return (
            (r * Math.cos(t)) /
            (m *
              (1.340264 +
                3 * -0.081106 * t2 +
                t2 * t2 * t2 * (7 * 0.000893 + 9 * 0.003796 * t2)))
          );
        },
        (phi) => {
          const t = theta(phi);
          const t2 = t * t;
          return (
            r *
            t *
            (1.340264 +
              -0.081106 * t2 +
              t2 * t2 * t2 * (0.000893 + 0.003796 * t2))
          );
        },
      );
    }),
};

// Mollweide's auxiliary angle, by proj4's Newton iteration. At a pole it
// creeps up on π, so the number of steps has a limit.
const mollweideTheta = (phi: number) => {
  const k = PI * Math.sin(phi);
  let t = phi;
  for (let i = 0; i < 99; i += 1) {
    const step = (t + Math.sin(t) - k) / (1 + Math.cos(t));
    t -= step;
    if (!(Math.abs(step) >= EPSLN)) break;
  }
  return t / 2;
};

export const mollweide: ProjectionMaths = {
  name: 'mollweide',
  setup: (center) =>
    planar(center, () =>
      cylindrical(
        (phi) => 0.900316316158 * Math.cos(mollweideTheta(phi)),
        (phi) => 1.4142135623731 * Math.sin(mollweideTheta(phi)),
      ),
    ),
};

export const miller: ProjectionMaths = {
  name: 'miller',
  setup: (center) =>
    planar(center, () =>
      cylindrical(
        () => 1,
        (phi) => 1.25 * Math.log(Math.tan(PI / 4 + phi / 2.5)),
      ),
    ),
};

export const sinusoidal: ProjectionMaths = {
  name: 'sinusoidal',
  setup: (center) =>
    planar(center, () =>
      cylindrical(
        (phi) => Math.cos(phi) / Math.sqrt(1 - ES * Math.sin(phi) ** 2),
        meridian,
      ),
    ),
};

// The cylindrical equal-area projection true at 45°.
export const gallPeters: ProjectionMaths = {
  name: 'gallPeters',
  setup: (center) =>
    planar(center, () => {
      const k = Math.SQRT1_2 / Math.sqrt(1 - ES / 2);
      return cylindrical(
        () => k,
        (phi) => q(Math.sin(phi)) / 2 / k,
      );
    }),
};

// The ellipsoid seen from far above the centre, along its normal there. The
// inverse goes back along that line to the ellipsoid, on the side that faces
// the viewer: proj4 finds the same point by Newton's method.
export const orthographic: ProjectionMaths = {
  name: 'orthographic',
  setup: (center) =>
    planar(center, (lat0) => {
      const s0 = Math.sin(lat0);
      const c0 = Math.cos(lat0);
      const shift = (ES * s0 * c0) / Math.sqrt(1 - ES * s0 * s0);
      const b2 = 1 - ES;
      return [
        (lambda, phi) => {
          const s = Math.sin(phi);
          const c = Math.cos(phi);
          // Behind the horizon.
          if (s0 * s + c0 * c * Math.cos(lambda) < -EPSLN) return undefined;
          const nu = 1 / Math.sqrt(1 - ES * s * s);
          return [
            nu * c * Math.sin(lambda),
            nu * (s * c0 - c * s0 * Math.cos(lambda)) +
              shift -
              ES * nu * s * c0,
          ];
        },
        (x, y) => {
          // The point is `x` east, `n` north and `t` towards the viewer from
          // the centre of the ellipsoid, whose polar semi-axis is √b2.
          const n = y - shift;
          const a = c0 * c0 + (s0 * s0) / b2;
          const b = n * c0 * s0 * (1 / b2 - 1);
          const d =
            b * b - a * (n * n * (s0 * s0 + (c0 * c0) / b2) + x * x - 1);
          if (d < 0) return undefined;
          const t = (Math.sqrt(d) - b) / a;
          const p = t * c0 - n * s0;
          return [
            Math.atan2(x, p),
            Math.atan2(n * c0 + t * s0, b2 * Math.hypot(p, x)),
          ];
        },
      ];
    }),
};

// Van der Grinten I, as proj4 writes Snyder's equations, in a circle of
// radius π.
export const vanDerGrinten: ProjectionMaths = {
  name: 'vanDerGrinten',
  setup: (center) =>
    planar(center, () => [
      (lambda, phi) => {
        if (Math.abs(phi) <= EPSLN) return [lambda, 0];
        const theta = Math.asin(Math.min(Math.abs(phi / HALF_PI), 1));
        if (
          Math.abs(lambda) <= EPSLN ||
          Math.abs(Math.abs(phi) - HALF_PI) <= EPSLN
        ) {
          return [0, Math.sign(phi) * PI * Math.tan(theta / 2)];
        }
        const a = Math.abs(PI / lambda - lambda / PI) / 2;
        const a2 = a * a;
        const sin = Math.sin(theta);
        const g = Math.cos(theta) / (sin + Math.cos(theta) - 1);
        const p = g * (2 / sin - 1);
        const p2 = p * p;
        const q = a2 + g;
        return [
          (Math.sign(lambda) *
            PI *
            (a * (g - p2) +
              Math.sqrt(a2 * (g - p2) ** 2 - (p2 + a2) * (g * g - p2)))) /
            (p2 + a2),
          (Math.sign(phi) *
            PI *
            (p * q - a * Math.sqrt((p2 + a2) * (a2 + 1) - q * q))) /
            (p2 + a2),
        ];
      },
      (x, y) => {
        const xx = x / PI;
        const yy = y / PI;
        const r = xx * xx + yy * yy;
        if (r > 1) return undefined;
        const c1 = -Math.abs(yy) * (1 + r);
        const c2 = c1 - 2 * yy * yy + xx * xx;
        const c3 = -2 * c1 + 1 + 2 * yy * yy + r * r;
        const d =
          (yy * yy) / c3 +
          ((2 * c2 ** 3) / c3 ** 3 - (9 * c1 * c2) / c3 ** 2) / 27;
        const a1 = (c1 - (c2 * c2) / 3 / c3) / c3;
        const m1 = 2 * Math.sqrt(-a1 / 3);
        const t1 = Math.acos(Math.max(-1, Math.min(1, (3 * d) / a1 / m1))) / 3;
        return [
          Math.abs(xx) < EPSLN
            ? 0
            : (PI * (r - 1 + Math.sqrt(1 + 2 * (xx * xx - yy * yy) + r * r))) /
              2 /
              xx,
          // On the equator the cubic has no root to find: proj4 gives NaN at
          // the centre.
          Math.abs(yy) < EPSLN
            ? 0
            : Math.sign(yy) * PI * (-m1 * Math.cos(t1 + PI / 3) - c2 / 3 / c3),
        ];
      },
    ]),
};

/** The ten projections, for the main entry to find one by its name. */
export const PROJECTIONS = [
  mercator,
  equirectangular,
  robinson,
  equalEarth,
  mollweide,
  miller,
  sinusoidal,
  orthographic,
  gallPeters,
  vanDerGrinten,
];

const finite = (point: Plane | undefined) =>
  point && Number.isFinite(point[0] + point[1]) ? point : undefined;

// A projection's maths for a centre, in degrees, from its maths in radians
// around the central meridian. Only `setup` calls it, so a program that
// imports no projection has none of this.
const planar = (
  { lat = 0, lng = 0 }: { lat?: number; lng?: number } = {},
  maths: (lat0: number) => Maths,
): Planar => {
  const [forward, inverse] = maths(lat * D2R);
  const lng0 = lng * D2R;
  const project: Planar['forward'] = (lng, lat) =>
    finite(forward(wrap(lng * D2R - lng0), lat * D2R));
  return {
    forward: project,
    inverse: (x, y) => {
      const point = finite(inverse(x, y));
      return point && [wrap(lng0 + point[0]) * R2D, point[1] * R2D];
    },
    box: ({ lat, lng }) => {
      const box: [number, number, number, number] = [
        Infinity,
        Infinity,
        -Infinity,
        -Infinity,
      ];
      for (let i = 0; i <= 100; i += 1) {
        const sampleLat = lat.min + (i / 100) * (lat.max - lat.min);
        const sampleLng = lng.min + (i / 100) * (lng.max - lng.min);
        for (const point of [
          project(sampleLng, lat.min),
          project(sampleLng, lat.max),
          project(lng.min, sampleLat),
          project(lng.max, sampleLat),
          project(sampleLng, sampleLat),
        ]) {
          if (point) {
            box[0] = Math.min(box[0], point[0]);
            box[1] = Math.min(box[1], point[1]);
            box[2] = Math.max(box[2], point[0]);
            box[3] = Math.max(box[3], point[1]);
          }
        }
      }
      return box;
    },
  };
};
