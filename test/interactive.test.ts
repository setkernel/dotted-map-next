// The `dotted-world-map/interactive` entry, on SVG that getSVG wrote, as a
// server would send it (setkernel/dotted-world-map#176). The tests run in
// Node, so the SVG is read into a few elements that have what the entry uses:
// attributes, `closest` and `contains`, and listeners that events bubble to.
import { describe, expect, it, vi } from 'vitest';
import DottedMap from '../src/with-countries.js';
import { interactive } from '../src/interactive.js';
import type { MapTarget } from '../src/interactive.js';

type Listener = (event: object) => void;

class Node {
  parent: Node | null = null;
  listeners = new Map<string, Set<Listener>>();
  constructor(
    readonly name: string,
    readonly attributes: Record<string, string>,
  ) {}
  getAttribute(name: string) {
    return this.attributes[name] ?? null;
  }
  // Only what the entry asks for: a list of `[attribute]` selectors.
  closest(selector: string): Node | null {
    const names = selector.split(',').map((s) => s.slice(1, -1));
    if (names.some((name) => name in this.attributes)) return this;
    return this.parent?.closest(selector) ?? null;
  }
  contains(other: Node | null) {
    for (let node = other; node; node = node.parent) {
      if (node === this) return true;
    }
    return false;
  }
  addEventListener(type: string, listener: Listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener);
  }
}

// The elements of `svg`, the markup getSVG writes: tags with attributes in
// double quotes, and text only inside a <title> or a <desc>.
const read = (svg: string) => {
  const all: Node[] = [];
  const open: Node[] = [new Node('#document', {})];
  for (const [, close, name, rest, empty] of svg.matchAll(
    /<(\/?)([\w-]+)([^>]*?)(\/?)>/g,
  )) {
    if (close) {
      open.pop();
      continue;
    }
    const attributes = Object.fromEntries(
      [...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
    );
    const node = new Node(name, attributes);
    node.parent = open.at(-1)!;
    all.push(node);
    if (!empty) open.push(node);
  }
  return all;
};

// An event that bubbles from `target` to the document.
const fire = (
  type: string,
  target: Node | null,
  fields: Record<string, unknown> = {},
) => {
  const event = { type, target, preventDefault: vi.fn(), ...fields };
  for (let node = target; node; node = node.parent) {
    for (const listener of node.listeners.get(type) ?? []) listener(event);
  }
  return event;
};

const setup = () => {
  const map = new DottedMap({ height: 20, countries: ['FRA', 'DEU'] });
  map.addPin({ lat: 48.8566, lng: 2.3522, label: 'Paris' });
  map.addPin({ lat: 52.52, lng: 13.405 });
  const nodes = read(map.getSVG({ interactive: true }));
  const svg = nodes[0];
  const pin = (index: number) =>
    nodes.find((n) => n.attributes['data-index'] === String(index))!;
  const dotsOf = (country: string) =>
    nodes.filter((n) => n.parent?.attributes['data-country'] === country);
  const onHover = vi.fn();
  const onClick = vi.fn();
  const pins = [{ city: 'Paris' }, { city: 'Berlin' }];
  const countries = { FRA: { name: 'France' } };
  const detach = interactive(svg as unknown as Element, {
    pins,
    countries,
    onHover,
    onClick,
  });
  return { nodes, svg, pin, dotsOf, onHover, onClick, pins, detach };
};

// What the callback got, with the element as its tag and attributes.
const seen = (mock: ReturnType<typeof vi.fn>) =>
  mock.mock.calls.map((call) => {
    const target = call[0] as MapTarget | null;
    return target === null
      ? null
      : {
          ...target,
          element: (target.element as unknown as Node).attributes,
        };
  });

describe('interactive', () => {
  it('calls onHover once for each pin or country the pointer moves onto, and with null when it leaves', () => {
    const { svg, pin, dotsOf, onHover } = setup();
    const [first, second] = dotsOf('FRA');
    fire('pointerover', first);
    // From one dot of France to another: still France.
    fire('pointerout', first, { relatedTarget: second });
    fire('pointerover', second);
    fire('pointerout', second, { relatedTarget: pin(0) });
    fire('pointerover', pin(0));
    // Off the pin, onto the space between the dots.
    fire('pointerout', pin(0), { relatedTarget: svg });
    fire('pointerover', svg);
    expect(seen(onHover)).toEqual([
      {
        type: 'country',
        country: 'FRA',
        label: undefined,
        data: { name: 'France' },
        element: { 'data-country': 'FRA' },
      },
      {
        type: 'pin',
        index: 0,
        label: 'Paris',
        data: { city: 'Paris' },
        element: expect.objectContaining({
          'data-index': '0',
          'data-label': 'Paris',
          tabindex: '0',
          role: 'button',
        }),
      },
      null,
    ]);
  });

  it('gives a country that the options do not list no data', () => {
    const { dotsOf, onHover } = setup();
    fire('pointerover', dotsOf('DEU')[0]);
    expect(seen(onHover)).toEqual([
      expect.objectContaining({ country: 'DEU', data: undefined }),
    ]);
  });

  it('calls onClick for a click, Enter or Space on a pin or a country, and for nothing else', () => {
    const { svg, pin, dotsOf, onClick } = setup();
    fire('click', pin(1));
    fire('click', dotsOf('DEU')[0]);
    fire('click', svg);
    fire('keydown', pin(0), { key: 'Enter' });
    fire('keydown', pin(0), { key: 'a' });
    const space = fire('keydown', pin(1), { key: ' ' });
    expect(seen(onClick)).toEqual([
      expect.objectContaining({
        type: 'pin',
        index: 1,
        data: { city: 'Berlin' },
      }),
      expect.objectContaining({ type: 'country', country: 'DEU' }),
      expect.objectContaining({ type: 'pin', index: 0, label: 'Paris' }),
      expect.objectContaining({ type: 'pin', index: 1 }),
    ]);
    // Space would scroll the page; Enter has no default to prevent.
    expect(space.preventDefault).toHaveBeenCalledOnce();
    expect(onClick.mock.calls[2][1]).toMatchObject({ key: 'Enter' });
  });

  it('calls onHover when the focus moves onto a pin, and with null when it leaves the map', () => {
    const { pin, onHover } = setup();
    fire('focusin', pin(0));
    fire('focusout', pin(0), { relatedTarget: pin(1) });
    fire('focusin', pin(1));
    fire('focusout', pin(1), { relatedTarget: null });
    expect(seen(onHover).map((t) => t && t.index)).toEqual([0, 1, null]);
  });

  it('reads an arc in a <g data-arc> with its own data, and no hook outside the root', () => {
    const [outer, svg, arc] = read(
      '<div data-index="9"><svg><g data-arc=""><path data-index="1" data-label="LHR to JFK"/></g></svg></div>',
    ).filter((n) => n.name !== 'g');
    const onClick = vi.fn();
    interactive(svg as unknown as Element, {
      arcs: ['first', 'second'],
      onClick,
    });
    fire('click', arc);
    fire('click', svg);
    expect(outer.attributes).toEqual({ 'data-index': '9' });
    expect(seen(onClick)).toEqual([
      {
        type: 'arc',
        index: 1,
        label: 'LHR to JFK',
        data: 'second',
        element: { 'data-index': '1', 'data-label': 'LHR to JFK' },
      },
    ]);
  });

  it('works from an element around the SVG, and stops when the returned function is called', () => {
    const map = new DottedMap({ height: 20, countries: ['FRA'] });
    map.addPin({ lat: 48.8566, lng: 2.3522 });
    const [container, , ...rest] = read(`<div>${map.getSVG()}</div>`);
    const pin = rest.find((n) => 'data-index' in n.attributes)!;
    const onClick = vi.fn();
    const detach = interactive(container as unknown as Element, { onClick });
    fire('click', pin);
    detach();
    fire('click', pin);
    expect(seen(onClick)).toEqual([
      expect.objectContaining({ type: 'pin', index: 0, data: undefined }),
    ]);
    expect([...container.listeners.values()].every((s) => !s.size)).toBe(true);
  });
});
