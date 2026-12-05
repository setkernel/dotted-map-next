// The playground: each change of the form draws the map again with the built
// ESM entry. Run npm run build && npm run site, then serve _site/.
/* global document, navigator, performance, requestAnimationFrame, cancelAnimationFrame,
   location, history, window, setTimeout, clearTimeout, URL, URLSearchParams, Blob, RadioNodeList */
import { DottedMap } from 'dotted-world-map';
import { interactive } from 'dotted-world-map/interactive';

// The presets, as the fields they change: each is a starting point that looks
// finished, for one use, which its button names in index.html.
const PRESETS = {
  offices: {
    height: '50',
    radius: '0.26',
    color: '#39414d',
    backgroundColor: '#0d1117',
    pins: '40.71, -74.01, New York\n51.51, -0.13, London\n-23.55, -46.63, São Paulo\n1.35, 103.82, Singapore\n-33.87, 151.21, Sydney',
    'svgOptions.color': '#ff7a3d',
    'svgOptions.radius': '0.7',
    avoidOuterPins: 'on',
    title: 'Our offices',
  },
  markets: {
    color: '#b9b4a9',
    countryColors:
      'USA #0969da\nCAN #0969da\nBRA #0969da\nGBR #0969da\nDEU #0969da\nIND #0969da\nAUS #0969da',
    title: 'The countries we ship to',
  },
  continent: {
    height: '40',
    'region.lat.min': '-36',
    'region.lat.max': '38',
    'region.lng.min': '-19',
    'region.lng.max': '53',
    shape: 'hexagon',
    radius: '0.46',
    color: '#c2410c',
    title: 'Africa',
  },
  country: {
    countries: 'JPN',
    grid: 'vertical',
    radius: '0.36',
    pins: '35.68, 139.69, Tokyo\n34.69, 135.5, Osaka\n43.06, 141.35, Sapporo\n33.59, 130.4, Fukuoka',
    'svgOptions.color': '#e8590c',
    title: 'Our stores in Japan',
  },
};

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const status = document.getElementById('status');
const code = document.getElementById('code');
const copied = document.getElementById('copied');
const region = [...form.querySelectorAll('[name^="region."]')];
const tip = document.getElementById('tip');

// The tooltip of the preview's pins and countries. The listener is on the
// preview, so it keeps working each time the map is drawn again inside it.
interactive(preview, {
  onHover(target) {
    tip.hidden = !target;
    if (!target) return;
    tip.textContent = target.label ?? target.country ?? `pin ${target.index}`;
    const box = target.element.getBoundingClientRect();
    const origin = tip.offsetParent.getBoundingClientRect();
    tip.style.left = `${box.left + box.width / 2 - origin.left}px`;
    tip.style.top = `${box.top - origin.top}px`;
  },
});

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
      if (name.length) pin.label = name.join(',').trim();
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

// The fields that differ from their defaults, as URL parameters: the hash of
// a link that draws the same map.
const state = () => {
  const params = new URLSearchParams();
  for (const el of form.querySelectorAll('[name]')) {
    if (el.type === 'radio' || el.type === 'checkbox') {
      if (el.checked && !el.defaultChecked) params.set(el.name, el.value);
    } else if (el.value !== el.defaultValue) params.set(el.name, el.value);
  }
  return params;
};

// The defaults, then the given fields; a name no field has is skipped. The
// reset event draws the map, after these fields are set.
const apply = (params) => {
  form.reset();
  for (const [name, value] of params) {
    const field = form.elements[name];
    if (field instanceof RadioNodeList) field.value = value;
    else if (field?.type === 'checkbox') field.checked = true;
    else if (field) field.value = value;
  }
};

// Only a hash with settings is ours: a link to #playground stays as it is.
const fromHash = () => {
  if (location.hash.includes('=')) {
    apply(new URLSearchParams(location.hash.slice(1)));
    return true;
  }
};

// The hash follows the form once it stops changing: Safari refuses more than
// 100 history changes in 30 seconds, and a dragged slider makes more.
let saving;
const save = () => {
  const hash = state().toString();
  if (!hash && !location.hash.includes('=')) return;
  const url = hash ? `#${hash}` : location.pathname + location.search;
  history.replaceState(null, '', url);
};

let markup = '';
const draw = () => {
  clearTimeout(saving);
  saving = setTimeout(save, 300);
  const options = read();
  code.textContent = [
    "import { DottedMap } from 'dotted-world-map';\n",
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
    markup = map.getSVG(options.svg);
    preview.innerHTML = markup;
    tip.hidden = true;
    status.textContent = `${map.getPoints().length.toLocaleString('en')} points, ${Math.round(markup.length / 1000)} kB, drawn in ${Math.round(performance.now() - start)} ms`;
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
  changed = event.type === 'input' ? event.target : undefined;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
};
form.addEventListener('input', schedule);
form.addEventListener('reset', schedule);
window.addEventListener('hashchange', fromHash);

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () =>
    apply(new URLSearchParams(PRESETS[button.dataset.preset])),
  );
}

const copy = (id, text, fallback) =>
  document.getElementById(id).addEventListener('click', () =>
    navigator.clipboard.writeText(text()).then(
      () => (copied.textContent = 'Copied.'),
      () => (copied.textContent = `Not copied: ${fallback}.`),
    ),
  );
copy('copy', () => code.textContent, 'select the code to copy it');
copy('copy-svg', () => markup, 'download the SVG instead');

document.getElementById('download').addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([markup], { type: 'image/svg+xml' }),
  );
  link.download = 'dotted-map.svg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href));
});

if (!fromHash()) draw();
