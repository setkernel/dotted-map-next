// The playground: each change of the form draws the map again with the built
// ESM entry. Run npm run build && npm run site, then serve _site/.
/* global document, navigator, performance, requestAnimationFrame, cancelAnimationFrame */
import { DottedMap } from '@setkernel/dotted-map-next';

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const status = document.getElementById('status');
const code = document.getElementById('code');
const copied = document.getElementById('copied');
const region = [...form.querySelectorAll('[name^="region."]')];

// The fields whose text is not the option's value as it is. The text comes
// trimmed, so splitting on line breaks leaves no empty line.
const PARSE = {
  countries: (text) => text.toUpperCase().match(/[^\s,]+/g) ?? [],
  countryColors: (text) =>
    Object.fromEntries(
      text.split(/\s*\n\s*/).map((line) => {
        const [id, ...color] = line.split(/[\s:]+/);
        return [id.toUpperCase(), color.join(' ')];
      }),
    ),
  pins: (text) =>
    text.split(/\s*\n\s*/).map((line) => {
      const [lat, lng, ...name] = line.split(',');
      const pin = { lat: parseFloat(lat), lng: parseFloat(lng) };
      if (name.length) pin.data = { name: name.join(',').trim() };
      return pin;
    }),
};

// A control's value, or undefined while it holds the library's default: each
// control starts at it. height and width (data-keep) have no default.
const valueOf = (el) => {
  if (el.type === 'radio' || el.type === 'checkbox') {
    if (!el.checked || el.defaultChecked) return undefined;
    return el.type === 'radio' ? el.value : true;
  }
  const text = el.value.trim();
  const kept = el.value !== el.defaultValue || 'keep' in el.dataset;
  if (!text || !kept) return undefined;
  if (el.type === 'number' || el.type === 'range') return Number(text);
  return PARSE[el.name] ? PARSE[el.name](text) : text;
};

const set = (target, path, value) => {
  const keys = path.split('.');
  const last = keys.pop();
  for (const key of keys) target = target[key] ??= {};
  target[last] = value;
};

// The options of each call. A region needs all four bounds: a bound left
// empty is the one of the map drawn before, which its placeholder shows.
const read = () => {
  const calls = { map: {}, svg: {}, pin: {} };
  for (const el of form.querySelectorAll('[name]:not([name^="region."])')) {
    const value = valueOf(el);
    const call = el.closest('[data-call]').dataset.call;
    if (value !== undefined) set(calls[call], el.name, value);
  }
  if (region.some((el) => el.value)) {
    for (const el of region) {
      set(calls.map, el.name, Number(el.value || el.placeholder));
    }
  }
  const { pins = [], svgOptions } = calls.pin;
  if (svgOptions) for (const pin of pins) pin.svgOptions = svgOptions;
  return { map: calls.map, svg: calls.svg, pins };
};

// The options as JavaScript: an object stays on one line while it is short.
const quote = (text) => `'${text.replace(/[\\']/g, '\\$&')}'`;
const literal = (value, indent = '') => {
  if (typeof value === 'string') return quote(value);
  if (Array.isArray(value))
    return `[${value.map((v) => literal(v)).join(', ')}]`;
  if (typeof value !== 'object') return String(value);
  const entries = Object.entries(value).map(
    ([key, v]) =>
      `${/^[a-z_$][\w$]*$/i.test(key) ? key : quote(key)}: ${literal(v, `${indent}  `)}`,
  );
  const flat = entries.length ? `{ ${entries.join(', ')} }` : '';
  if (flat.length + indent.length <= 56 && !flat.includes('\n')) return flat;
  return `{\n${entries.map((e) => `${indent}  ${e},\n`).join('')}${indent}}`;
};

const draw = () => {
  const options = read();
  code.textContent = [
    "import { DottedMap } from '@setkernel/dotted-map-next';\n",
    `const map = new DottedMap(${literal(options.map)});`,
    ...options.pins.map((pin) => `map.addPin(${literal(pin)});`),
    `const svg = map.getSVG(${literal(options.svg)});`,
  ].join('\n');
  copied.textContent = '';
  form.elements['radius-value'].value = form.elements.radius.value;
  const start = performance.now();
  try {
    const map = new DottedMap(options.map);
    for (const pin of options.pins) map.addPin(pin);
    const svg = map.getSVG(options.svg);
    preview.innerHTML = svg;
    status.textContent = `${map.getPoints().length.toLocaleString('en')} points, ${Math.round(svg.length / 1000)} kB, drawn in ${Math.round(performance.now() - start)} ms`;
    // The placeholders show what the library chose for the empty fields.
    const { image } = map;
    for (const el of region) {
      const [, axis, bound] = el.name.split('.');
      el.placeholder = +image.region[axis][bound].toFixed(2);
    }
    form.elements.width.placeholder = image.width;
    form.elements.height.placeholder = image.height;
    form.elements['svgOptions.radius'].placeholder =
      2 * (options.svg.radius ?? 0.3);
    form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    preview.parentElement.classList.remove('stale');
  } catch (error) {
    // The mark stays on the field that broke the map first.
    status.textContent = error.message;
    preview.parentElement.classList.add('stale');
    if (!form.querySelector('[aria-invalid]')) {
      changed?.setAttribute('aria-invalid', 'true');
    }
  }
};

// One drawing a frame, however fast the input events come.
let changed;
let frame;
const schedule = (event) => {
  changed = event.target;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
};
form.addEventListener('input', schedule);
form.addEventListener('reset', schedule);

document.getElementById('copy').addEventListener('click', () =>
  navigator.clipboard.writeText(code.textContent).then(
    () => (copied.textContent = 'Copied.'),
    () => (copied.textContent = 'Not copied: select the code to copy it.'),
  ),
);

draw();
