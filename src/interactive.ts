/// <reference lib="dom" />
// The `dotted-world-map/interactive` entry: hover, focus, click and Enter on
// the pins, arcs and countries of a map that `getSVG` drew, in the page or on
// a server. It reads only the SVG's hooks: `data-index` and `data-label` on a
// pin or an arc, and the `data-country` of each country's group. It imports
// nothing, and the DOM is only in its types and in the element it is given.

interface Target<TType extends string, TData> {
  /** A pin, an arc, or the dots of one country. */
  type: TType;
  /** The `data-label` of a pin or an arc, when it has one. */
  label?: string;
  /**
   * `pins[index]` or `arcs[index]` of the options for a pin or an arc, and
   * `countries[country]` for a country: the caller's own data, which the SVG
   * does not hold.
   */
  data?: TData;
  /** The pin's or the arc's own element, or the `<g>` of the country. */
  element: Element;
}

interface Indexed<TType extends string, TData> extends Target<TType, TData> {
  /** The `data-index` of the pin or the arc. */
  index: number;
  country?: undefined;
}

/**
 * What the pointer, the focus or a click is on. `type` tells which, and the
 * type of its `data`: `TPin`, `TArc` or `TCountry`.
 */
export type MapTarget<TPin = unknown, TArc = unknown, TCountry = unknown> =
  | Indexed<'pin', TPin>
  | Indexed<'arc', TArc>
  | (Target<'country', TCountry> & {
      index?: undefined;
      /** The code of the country, from its `data-country`. */
      country: string;
    });

export interface InteractiveOptions<
  TPin = unknown,
  TArc = unknown,
  TCountry = unknown,
> {
  /** The data of the pins, by their `data-index`: the list they came from. */
  pins?: readonly TPin[];
  /** The data of the arcs, by their `data-index`. */
  arcs?: readonly TArc[];
  /** The data of the countries, by their code. */
  countries?: Readonly<Record<string, TCountry>>;
  /**
   * Called when the pointer or the focus moves onto a pin, an arc or a
   * country, with what it is on, and with `null` when it moves off it to
   * anything else. Moving from one dot of a country to another dot of the
   * same country is no move.
   */
  onHover?: (
    target: MapTarget<TPin, TArc, TCountry> | null,
    event: Event,
  ) => void;
  /**
   * Called on a click, and on Enter or Space, on a pin, an arc or a country.
   * Space has its default, scrolling the page, prevented.
   */
  onClick?: (target: MapTarget<TPin, TArc, TCountry>, event: Event) => void;
}

const EVENTS = [
  'pointerover',
  'pointerout',
  'focusin',
  'focusout',
  'click',
  'keydown',
];

/**
 * Listens to `root`, an SVG of `getSVG` or an element around it, with one
 * listener that every pin, arc and country shares, so an SVG that is drawn
 * again inside `root` needs no new call. Returns a function that removes the
 * listener.
 */
export const interactive = <TPin = unknown, TArc = unknown, TCountry = unknown>(
  root: Element,
  {
    pins = [],
    arcs = [],
    countries = {},
    onHover,
    onClick,
  }: InteractiveOptions<TPin, TArc, TCountry>,
): (() => void) => {
  type Found = MapTarget<TPin, TArc, TCountry>;
  // The element of the last target given to `onHover`.
  let hovered: Element | undefined;

  // The target that holds `node`: the nearest element inside `root` with a
  // hook. A pin or an arc is drawn outside every country's group.
  const find = (node: EventTarget | null): Found | undefined => {
    const element = (node as Element | null)?.closest?.(
      '[data-index],[data-country]',
    );
    if (!element || !root.contains(element)) return;
    const label = element.getAttribute('data-label') ?? undefined;
    const country = element.getAttribute('data-country');
    if (country) {
      return {
        type: 'country',
        country,
        label,
        data: {}.hasOwnProperty.call(countries, country)
          ? countries[country]
          : undefined,
        element,
      };
    }
    const index = Number(element.getAttribute('data-index'));
    return element.closest('[data-arc]')
      ? { type: 'arc', index, label, data: arcs[index], element }
      : { type: 'pin', index, label, data: pins[index], element };
  };

  const listener = (event: Event) => {
    const { type } = event;
    if (type === 'click' || type === 'keydown') {
      const { key } = event as KeyboardEvent;
      const target = find(event.target);
      if (target && (type === 'click' || key === 'Enter' || key === ' ')) {
        if (key === ' ') event.preventDefault();
        onClick?.(target, event);
      }
      return;
    }
    // `pointerover` and `focusin` come with the element they moved onto, and
    // `pointerout` and `focusout` with the one they moved to.
    const target = find(
      type.endsWith('out') ? (event as FocusEvent).relatedTarget : event.target,
    );
    if (target?.element !== hovered) {
      hovered = target?.element;
      onHover?.(target ?? null, event);
    }
  };

  for (const type of EVENTS) root.addEventListener(type, listener);
  return () => {
    for (const type of EVENTS) root.removeEventListener(type, listener);
  };
};

export default interactive;
