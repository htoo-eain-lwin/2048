// Western (tropical) astrology — computed from real planetary positions.
//
// Rules implemented:
//   • Sun, Moon and planets: geocentric apparent longitude, equinox of date.
//   • Rising sign needs birth time + place; the Moon is flagged when it changes
//     sign during the birth day and no time is given.
//   • Year readings: Jupiter & Saturn transits measured in whole signs from
//     your natal Sun, sampled monthly; Jupiter/Saturn returns are called out.
//   • Couples (synastry-lite): Sun/Moon/Venus/Mars cross-aspects by sign.

import { ASPECTS, defineSystem, signDistance } from '../core/system.js';
import { ascendant, tropicalLongitude } from '../core/astro.js';
import { ELEMENT_TAGS, SIGNS, formatPosition, signIndex } from '../core/zodiac.js';
import { mean } from '../core/util.js';

const BODIES = [
  { id: 'sun', name: 'Sun', glyph: '☉' },
  { id: 'moon', name: 'Moon', glyph: '☽' },
  { id: 'mercury', name: 'Mercury', glyph: '☿' },
  { id: 'venus', name: 'Venus', glyph: '♀\uFE0E' },
  { id: 'mars', name: 'Mars', glyph: '♂\uFE0E' },
  { id: 'jupiter', name: 'Jupiter', glyph: '♃' },
  { id: 'saturn', name: 'Saturn', glyph: '♄' },
];

// Whole-sign transit effects (index = sign distance 0..6) on the natal Sun.
const TRANSIT = {
  jupiter: [20, 0, 10, -4, 18, 0, 4],
  saturn: [-14, 0, 4, -12, 6, -4, -10],
};

// Couple aspect quality by sign distance 0..6.
const ASPECT_SCORE = [78, 52, 80, 42, 92, 48, 66];

const SYNASTRY = [
  { a: 'sun', b: 'sun', weight: 0.25, label: 'Sun ↔ Sun (core identity)' },
  { a: 'moon', b: 'moon', weight: 0.2, label: 'Moon ↔ Moon (emotional rhythm)' },
  { a: 'sun', b: 'moon', weight: 0.15, label: 'Sun A ↔ Moon B' },
  { a: 'moon', b: 'sun', weight: 0.15, label: 'Moon A ↔ Sun B' },
  { a: 'venus', b: 'mars', weight: 0.125, label: 'Venus A ↔ Mars B (attraction)' },
  { a: 'mars', b: 'venus', weight: 0.125, label: 'Mars A ↔ Venus B (attraction)' },
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Sign of a slow planet on the 15th of each month of a year.
const monthlySigns = (body, year) => MONTH_NAMES.map((_, m) => signIndex(tropicalLongitude(body, new Date(Date.UTC(year, m, 15, 12)))));

// Collapse [3,3,3,4,4,...] into [{sign:3, from:'Jan', to:'Mar'}, ...].
const segments = (signs) => signs.reduce((acc, s, m) => {
  const last = acc[acc.length - 1];
  if (last && last.sign === s) last.to = MONTH_NAMES[m];
  else acc.push({ sign: s, from: MONTH_NAMES[m], to: MONTH_NAMES[m] });
  return acc;
}, []);

const range = (seg) => (seg.from === seg.to ? seg.from : `${seg.from}–${seg.to}`);

export default defineSystem({
  id: 'western',
  name: 'Western Astrology',
  short: 'Western',
  nativeName: 'Tropical zodiac',
  glyph: '♈\uFE0E',
  blurb: 'Sun, Moon, Rising and planets from real astronomical positions.',
  yearBasis: 'Calendar year (Jupiter & Saturn transits)',
  method: [
    'Real geocentric positions of the Sun, Moon and planets (tropical zodiac, equinox of date).',
    'Rising sign from local sidereal time, latitude and obliquity — needs birth time and place.',
    'Year reading: Jupiter (expansion) and Saturn (pressure) transits measured in whole signs from your natal Sun, month by month, plus Jupiter and Saturn returns.',
    'Couples: Sun, Moon, Venus and Mars cross-aspects (trine > sextile > conjunction > opposition > quincunx/semi-sextile > square).',
  ],

  natal(birth) {
    const at = birth.utc;
    const lon = Object.fromEntries(BODIES.map((b) => [b.id, tropicalLongitude(b.id, at)]));
    const notes = [];

    const moonSigns = birth.dayBounds.map((t) => signIndex(tropicalLongitude('moon', t)));
    const moonUncertain = !birth.hasTime && moonSigns[0] !== moonSigns[1];
    if (moonUncertain) notes.push(`The Moon changed sign on your birth day (${SIGNS[moonSigns[0]].name} → ${SIGNS[moonSigns[1]].name}); add a birth time to be sure.`);

    const asc = birth.hasTime && birth.hasLocation ? ascendant(at, birth.place.lat, birth.place.lon) : null;
    if (asc === null) notes.push('Rising sign needs birth time and birthplace.');

    const sun = SIGNS[signIndex(lon.sun)];
    const moon = SIGNS[signIndex(lon.moon)];
    const weighted = [[lon.sun, 3], [lon.moon, 2], [asc, 2], [lon.mercury, 1], [lon.venus, 1], [lon.mars, 1]]
      .filter(([l]) => l !== null);
    const elements = { fire: 0, earth: 0, air: 0, water: 0 };
    weighted.forEach(([l, w]) => { elements[SIGNS[signIndex(l)].element] += w; });
    const dominant = Object.keys(elements).reduce((x, y) => (elements[y] > elements[x] ? y : x));

    return {
      lon, asc, sun, moon,
      signs: Object.fromEntries(Object.entries(lon).map(([k, v]) => [k, signIndex(v)])),
      headline: sun.name,
      subtitle: `Moon in ${moon.name}${moonUncertain ? '?' : ''}${asc !== null ? ` · ${SIGNS[signIndex(asc)].name} rising` : ''}`,
      glyph: sun.glyph,
      summary: `Sun in ${sun.name}: ${sun.keywords}. Moon in ${moon.name} colours your emotions: ${moon.keywords}.`,
      facts: [
        ...BODIES.map((b) => ({ label: `${b.glyph} ${b.name}`, value: formatPosition(lon[b.id]), note: b.id === 'moon' && moonUncertain ? 'uncertain' : '' })),
        { label: '↑ Rising', value: asc !== null ? formatPosition(asc) : '—' },
        { label: 'Element balance', value: Object.entries(elements).map(([e, n]) => `${e} ${n}`).join(' · ') },
        { label: 'Dominant', value: `${dominant} (${sun.modality} Sun)` },
      ],
      tags: [...sun.tags, moon.tags[0], ELEMENT_TAGS[dominant]],
      notes,
    };
  },

  year(natal, birth, year) {
    const jup = monthlySigns('jupiter', year);
    const sat = monthlySigns('saturn', year);
    const sunSign = natal.signs.sun;
    const monthly = jup.map((j, m) => 55
      + TRANSIT.jupiter[signDistance(j, sunSign)]
      + TRANSIT.saturn[signDistance(sat[m], sunSign)]
      + (j === natal.signs.jupiter ? 6 : 0)
      + (sat[m] === natal.signs.saturn ? -6 : 0));
    const describe = (planet, segs) => segs.map((s) => `${planet} in ${SIGNS[s.sign].name} (${range(s)}) — ${ASPECTS[signDistance(s.sign, sunSign)].toLowerCase()} your ${natal.sun.name} Sun`).join('; ');
    const jupSegs = segments(jup);
    const satSegs = segments(sat);
    const highlights = [describe('Jupiter', jupSegs) + '.', describe('Saturn', satSegs) + '.'];
    if (jup.includes(natal.signs.jupiter)) highlights.push('Jupiter return: a 12-year cycle of growth renews — expansion and opportunity.');
    if (sat.includes(natal.signs.saturn)) highlights.push('Saturn return: a ~29-year maturity checkpoint — restructuring and responsibility.');
    const main = jupSegs.reduce((a, b) => (MONTH_NAMES.indexOf(b.to) - MONTH_NAMES.indexOf(b.from) > MONTH_NAMES.indexOf(a.to) - MONTH_NAMES.indexOf(a.from) ? b : a));
    return {
      score: mean(monthly),
      headline: `♃ ${SIGNS[main.sign].name}`,
      caption: `♄ ${SIGNS[satSegs[satSegs.length - 1].sign].name}`,
      highlights,
      details: [
        { label: 'Best months', value: monthly.map((s, m) => [s, MONTH_NAMES[m]]).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([, m]) => m).join(', ') },
      ],
    };
  },

  match(a, b) {
    const factors = SYNASTRY.map(({ a: pa, b: pb, weight, label }) => {
      const dist = signDistance(a.signs[pa], b.signs[pb]);
      return {
        label, weight, score: ASPECT_SCORE[dist], max: 100,
        value: `${SIGNS[a.signs[pa]].name} · ${SIGNS[b.signs[pb]].name} — ${ASPECTS[dist]}`,
      };
    });
    return {
      score: factors.reduce((acc, f) => acc + f.score * f.weight, 0),
      headline: `${a.sun.name} ${a.sun.glyph} × ${b.sun.name} ${b.sun.glyph}`,
      factors,
      notes: ['Trines and sextiles flow easily; squares create friction; oppositions attract and challenge.'],
    };
  },
});
