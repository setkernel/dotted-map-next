'use client';

import { useState } from 'react';
// <run>
import { DottedMap } from '@setkernel/dotted-map-next/without-countries';
import world from './world.json' with { type: 'json' };

const svg = new DottedMap({ map: world }).getSVG({ title: 'World map' });
// </run>

export function WorldMap() {
  const [country, setCountry] = useState('');
  const point = (event) =>
    setCountry(event.target.closest('[data-country]')?.dataset.country ?? '');
  return (
    <figure>
      <div onPointerOver={point} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption>{country || 'Point at a country'}</figcaption>
    </figure>
  );
}
