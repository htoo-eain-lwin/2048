// Vedic astrology (Jyotish) — sidereal zodiac, Lahiri ayanamsa.
//
// Rules implemented:
//   • Moon sign (Rashi), Nakshatra + pada, Lagna (with time & place).
//   • Vimshottari Dasha (120-year cycle) from the Moon's nakshatra balance,
//     with Antardasha sub-periods.
//   • Year readings: Dasha lords + Gochar (Saturn incl. Sade Sati, Jupiter)
//     counted from the natal Moon sign.
//   • Couples: full Ashtakoota / Guna Milan (36 points). Asymmetric kootas
//     (Varna, Gana) are averaged over both role orders to stay gender-neutral.

import { defineSystem } from '../core/system.js';
import { ascendant, lahiriAyanamsa, siderealLongitude } from '../core/astro.js';
import { SIGNS, formatPosition, signIndex } from '../core/zodiac.js';
import { formatDate, indexBy, mean, mod, ordinal, round } from '../core/util.js';

const NAK_SPAN = 360 / 27;
const YEAR_MS = 365.25 * 864e5;

const PLANETS = indexBy([
  { id: 'ketu', name: 'Ketu', years: 7, benefic: false },
  { id: 'venus', name: 'Venus', years: 20, benefic: true },
  { id: 'sun', name: 'Sun', years: 6, benefic: false },
  { id: 'moon', name: 'Moon', years: 10, benefic: true },
  { id: 'mars', name: 'Mars', years: 7, benefic: false },
  { id: 'rahu', name: 'Rahu', years: 18, benefic: false },
  { id: 'jupiter', name: 'Jupiter', years: 16, benefic: true },
  { id: 'saturn', name: 'Saturn', years: 19, benefic: false },
  { id: 'mercury', name: 'Mercury', years: 17, benefic: true },
]);

const DASHA_ORDER = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'];

const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];

// ---- Ashtakoota tables (index: nakshatra 0..26 or rashi 0..11) ----------

const GANAS = [
  { id: 'deva', name: 'Deva (divine)', tag: 'spirit' },
  { id: 'manushya', name: 'Manushya (human)', tag: 'practical' },
  { id: 'rakshasa', name: 'Rakshasa (fierce)', tag: 'passion' },
];
const NAK_GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
const GANA_POINTS = [[6, 6, 1], [5, 6, 0], [1, 0, 6]]; // [first][second]

const NADIS = ['Adi (Vata)', 'Madhya (Pitta)', 'Antya (Kapha)'];
const nadiOf = (nak) => [0, 1, 2, 2, 1, 0][nak % 6];

const YONIS = ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Deer', 'Monkey', 'Mongoose', 'Lion'];
const NAK_YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
const YONI_POINTS = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 2],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 2, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 2, 1],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 2, 1, 2, 2],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 2, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 2, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 2, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 2, 2, 1, 1, 1, 1, 1, 2, 1, 2, 2, 4],
];

const VARNAS = ['Shudra', 'Vaishya', 'Kshatriya', 'Brahmin'];
const varnaOf = (rashi) => [2, 1, 0, 3][rashi % 4];

const VASHYAS = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta'];
const vashyaOf = (moonLon) => {
  const r = signIndex(moonLon);
  const firstHalf = mod(moonLon, 30) < 15;
  if (r === 8) return firstHalf ? 1 : 0; // Sagittarius: human, then quadruped
  if (r === 9) return firstHalf ? 0 : 2; // Capricorn: quadruped, then water
  return [0, 0, 1, 2, 3, 1, 1, 4, null, null, 1, 2][r];
};
const VASHYA_POINTS = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0.5, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
];

const RASHI_LORD = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'];
const FRIENDSHIP = {
  sun: { friends: ['moon', 'mars', 'jupiter'], neutral: ['mercury'] },
  moon: { friends: ['sun', 'mercury'], neutral: ['mars', 'jupiter', 'venus', 'saturn'] },
  mars: { friends: ['sun', 'moon', 'jupiter'], neutral: ['venus', 'saturn'] },
  mercury: { friends: ['sun', 'venus'], neutral: ['mars', 'jupiter', 'saturn'] },
  jupiter: { friends: ['sun', 'moon', 'mars'], neutral: ['saturn'] },
  venus: { friends: ['mercury', 'saturn'], neutral: ['mars', 'jupiter'] },
  saturn: { friends: ['mercury', 'venus'], neutral: ['jupiter'] },
};
const attitude = (from, to) => (FRIENDSHIP[from].friends.includes(to) ? 'friend' : FRIENDSHIP[from].neutral.includes(to) ? 'neutral' : 'enemy');
const MAITRI_POINTS = { 'friend|friend': 5, 'friend|neutral': 4, 'neutral|neutral': 3, 'enemy|friend': 1, 'enemy|neutral': 0.5, 'enemy|enemy': 0 };

const symmetric = (fn) => (a, b) => (fn(a, b) + fn(b, a)) / 2;

// Each koota: (a, b) -> points. a/b are natal charts.
const KOOTAS = [
  { id: 'varna', name: 'Varna', max: 1, about: 'spiritual temperament', points: symmetric((a, b) => (varnaOf(a.rashi) >= varnaOf(b.rashi) ? 1 : 0)), show: (c) => VARNAS[varnaOf(c.rashi)] },
  { id: 'vashya', name: 'Vashya', max: 2, about: 'mutual influence', points: symmetric((a, b) => VASHYA_POINTS[a.vashya][b.vashya]), show: (c) => VASHYAS[c.vashya] },
  {
    id: 'tara', name: 'Tara', max: 3, about: 'birth-star fortune',
    points: (a, b) => [[a, b], [b, a]].reduce((acc, [x, y]) => {
      const tara = (mod(y.nak - x.nak, 27) + 1) % 9 || 9;
      return acc + ([3, 5, 7].includes(tara) ? 0 : 1.5);
    }, 0),
    show: (c) => NAKSHATRAS[c.nak],
  },
  { id: 'yoni', name: 'Yoni', max: 4, about: 'physical & intimate nature', points: (a, b) => YONI_POINTS[NAK_YONI[a.nak]][NAK_YONI[b.nak]], show: (c) => YONIS[NAK_YONI[c.nak]] },
  {
    id: 'maitri', name: 'Graha Maitri', max: 5, about: 'friendship of Moon-sign lords',
    points: (a, b) => {
      const la = RASHI_LORD[a.rashi];
      const lb = RASHI_LORD[b.rashi];
      if (la === lb) return 5;
      return MAITRI_POINTS[[attitude(la, lb), attitude(lb, la)].sort().join('|')];
    },
    show: (c) => PLANETS[RASHI_LORD[c.rashi]].name,
  },
  { id: 'gana', name: 'Gana', max: 6, about: 'temperament', points: symmetric((a, b) => GANA_POINTS[NAK_GANA[a.nak]][NAK_GANA[b.nak]]), show: (c) => GANAS[NAK_GANA[c.nak]].name },
  {
    id: 'bhakoot', name: 'Bhakoot', max: 7, about: 'Moon-sign positions (family, finance)',
    points: (a, b) => ([2, 12, 5, 9, 6, 8].includes(mod(a.rashi - b.rashi, 12) + 1) ? 0 : 7),
    show: (c) => SIGNS[c.rashi].sanskrit,
  },
  { id: 'nadi', name: 'Nadi', max: 8, about: 'constitution & health', points: (a, b) => (nadiOf(a.nak) === nadiOf(b.nak) ? 0 : 8), show: (c) => NADIS[nadiOf(c.nak)] },
];

const GUNA_VERDICT = (total) => (total >= 33 ? 'Excellent match' : total >= 25 ? 'Very good match' : total >= 18 ? 'Acceptable match' : 'Below the 18-point threshold');

// ---- Vimshottari ----------------------------------------------------------

const dashaTimeline = (birthMs, moonLon) => {
  const nak = Math.floor(moonLon / NAK_SPAN);
  const elapsed = mod(moonLon, NAK_SPAN) / NAK_SPAN;
  const first = nak % 9;
  let t = birthMs - elapsed * PLANETS[DASHA_ORDER[first]].years * YEAR_MS;
  return Array.from({ length: 10 }, (_, i) => {
    const lord = PLANETS[DASHA_ORDER[(first + i) % 9]];
    const period = { lord, start: t, end: t + lord.years * YEAR_MS };
    t = period.end;
    return period;
  });
};

const subPeriods = (md) => {
  const startIdx = DASHA_ORDER.indexOf(md.lord.id);
  let t = md.start;
  return DASHA_ORDER.map((_, k) => {
    const lord = PLANETS[DASHA_ORDER[(startIdx + k) % 9]];
    const p = { lord, start: t, end: t + (md.lord.years * lord.years / 120) * YEAR_MS };
    t = p.end;
    return p;
  });
};

const dashaAt = (timeline, ms) => {
  const md = timeline.find((p) => ms >= p.start && ms < p.end) || timeline[timeline.length - 1];
  const ad = subPeriods(md).find((p) => ms >= p.start && ms < p.end) || subPeriods(md)[0];
  return { md, ad };
};

const fmt = (ms) => formatDate(new Date(ms));
const fmtYear = (ms) => new Date(ms).getUTCFullYear();

// ---- Gochar (transits from natal Moon sign) -------------------------------

const SATURN_GOCHAR = {
  1: [-16, 'Sade Sati peak — pressure, responsibility, inner growth'],
  2: [-10, 'Sade Sati setting phase — finances & family need care'],
  12: [-12, 'Sade Sati rising phase — expenses, sleep, letting go'],
  8: [-14, 'Ashtama Shani — obstacles; avoid risks'],
  4: [-8, 'Kantaka Shani — home & peace of mind tested'],
  7: [-4, 'Saturn opposite the Moon — partnerships demand effort'],
  10: [-4, 'Saturn in the 10th — heavy workload, slow recognition'],
  3: [10, 'Saturn in the 3rd — courage and steady success'],
  6: [10, 'Saturn in the 6th — victory over rivals and debts'],
  11: [10, 'Saturn in the 11th — gains and fulfilled wishes'],
};
const JUPITER_GOOD = [2, 5, 7, 9, 11];

const houseFromMoon = (sign, moonRashi) => mod(sign - moonRashi, 12) + 1;

const moonPosition = (date) => siderealLongitude('moon', date);

export default defineSystem({
  id: 'vedic',
  name: 'Vedic Astrology',
  short: 'Vedic',
  nativeName: 'Jyotish · ज्योतिष',
  glyph: 'ॐ',
  blurb: 'Sidereal Moon sign, Nakshatra, Vimshottari Dasha and Guna Milan.',
  yearBasis: 'Calendar year (Dasha + Saturn/Jupiter Gochar)',
  method: [
    'Sidereal positions = tropical − Lahiri ayanamsa (≈24.2° in 2026).',
    'Nakshatra and pada from the Moon; Vimshottari Mahadasha/Antardasha from the unexpired portion of the birth nakshatra (120-year cycle).',
    'Year reading: Dasha lords (natural benefics vs malefics) plus Gochar of Saturn (Sade Sati, Ashtama, Kantaka) and Jupiter counted from the Moon sign.',
    'Couples: full Ashtakoota Guna Milan out of 36 (Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot, Nadi).',
  ],

  natal(birth) {
    const at = birth.utc;
    const moonLon = moonPosition(at);
    const sunLon = siderealLongitude('sun', at);
    const rashi = signIndex(moonLon);
    const nak = Math.floor(moonLon / NAK_SPAN);
    const pada = Math.floor(mod(moonLon, NAK_SPAN) / (NAK_SPAN / 4)) + 1;
    const notes = [];

    const naks = birth.dayBounds.map((t) => Math.floor(moonPosition(t) / NAK_SPAN));
    if (!birth.hasTime && naks[0] !== naks[1]) notes.push(`The Moon moved from ${NAKSHATRAS[naks[0]]} to ${NAKSHATRAS[naks[1]]} on your birth day — Nakshatra, Dasha and Guna Milan need your birth time.`);

    const lagna = birth.hasTime && birth.hasLocation ? mod(ascendant(at, birth.place.lat, birth.place.lon) - lahiriAyanamsa(at), 360) : null;
    if (lagna === null) notes.push('Lagna (ascendant) needs birth time and birthplace.');

    const timeline = dashaTimeline(at.getTime(), moonLon);
    const now = dashaAt(timeline, Date.now());
    const sign = SIGNS[rashi];
    const gana = GANAS[NAK_GANA[nak]];

    return {
      moonLon, sunLon, lagna, rashi, nak, pada, timeline, sign, gana,
      vashya: vashyaOf(moonLon),
      headline: `${sign.sanskrit} Moon`,
      subtitle: `${NAKSHATRAS[nak]} pada ${pada} · ${sign.burmese}`,
      glyph: sign.glyph,
      summary: `Moon in ${sign.sanskrit} (${sign.name}) in ${NAKSHATRAS[nak]} nakshatra, ruled by ${PLANETS[DASHA_ORDER[nak % 9]].name}. Currently running ${now.md.lord.name} Mahadasha.`,
      facts: [
        { label: 'Moon sign (Rashi)', value: `${sign.sanskrit} · ${formatPosition(moonLon)}` },
        { label: 'Nakshatra', value: `${NAKSHATRAS[nak]} · pada ${pada}`, note: naks[0] !== naks[1] && !birth.hasTime ? 'uncertain' : '' },
        { label: 'Nakshatra lord', value: PLANETS[DASHA_ORDER[nak % 9]].name },
        { label: 'Sun sign (sidereal)', value: `${SIGNS[signIndex(sunLon)].sanskrit} · ${formatPosition(sunLon)}` },
        { label: 'Lagna', value: lagna !== null ? `${SIGNS[signIndex(lagna)].sanskrit} · ${formatPosition(lagna)}` : '—' },
        { label: 'Gana / Nadi', value: `${gana.name} · ${NADIS[nadiOf(nak)]}` },
        { label: 'Yoni', value: YONIS[NAK_YONI[nak]] },
        { label: 'Mahadasha now', value: `${now.md.lord.name} (${fmtYear(now.md.start)}–${fmtYear(now.md.end)})` },
        { label: 'Antardasha now', value: `${now.ad.lord.name} (until ${fmt(now.ad.end)})` },
        { label: 'Ayanamsa (Lahiri)', value: `${round(lahiriAyanamsa(at), 2)}°` },
      ],
      tags: [sign.tags[0], sign.tags[1], gana.tag],
      antardashas: subPeriods(now.md),
      currentDasha: now,
      notes,
    };
  },

  year(natal, birth, year) {
    const months = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(year, m, 15, 12)));
    const monthly = months.map((date) => {
      const { md, ad } = dashaAt(natal.timeline, date.getTime());
      const sat = houseFromMoon(signIndex(siderealLongitude('saturn', date)), natal.rashi);
      const jup = houseFromMoon(signIndex(siderealLongitude('jupiter', date)), natal.rashi);
      const score = 55 + (SATURN_GOCHAR[sat]?.[0] ?? -2) + (JUPITER_GOOD.includes(jup) ? 12 : -4)
        + (md.lord.benefic ? 5 : -3) + (ad.lord.benefic ? 3 : -2);
      return { date, md, ad, sat, jup, score };
    });
    const mid = monthly[6];
    const adChanges = [...new Set(monthly.map((m) => m.ad.lord.name))];
    const satNote = SATURN_GOCHAR[mid.sat]?.[1] || `Saturn in the ${ordinal(mid.sat)} from your Moon — neutral`;
    const sadeSati = monthly.some((m) => [12, 1, 2].includes(m.sat));
    return {
      score: mean(monthly.map((m) => m.score)),
      headline: `${mid.md.lord.name}–${mid.ad.lord.name}`,
      caption: sadeSati ? 'Sade Sati' : `♄ ${ordinal(mid.sat)} from Moon`,
      highlights: [
        `Mahadasha ${mid.md.lord.name} (${fmtYear(mid.md.start)}–${fmtYear(mid.md.end)}); Antardasha ${adChanges.join(' → ')} during ${year}.`,
        `${satNote}.`,
        `Jupiter in the ${ordinal(mid.jup)} from your Moon — ${JUPITER_GOOD.includes(mid.jup) ? 'favourable: growth, blessings, support' : 'less supportive: consolidate rather than expand'}.`,
      ],
      details: [{ label: 'Sade Sati', value: sadeSati ? 'Active this year' : 'No' }],
    };
  },

  match(a, b) {
    const factors = KOOTAS.map((k) => ({
      label: `${k.name} (${k.about})`,
      value: `${k.show(a)} · ${k.show(b)}`,
      score: k.points(a, b),
      max: k.max,
    }));
    const total = factors.reduce((acc, f) => acc + f.score, 0);
    const notes = [];
    if (factors.find((f) => f.label.startsWith('Nadi')).score === 0) notes.push('Nadi dosha (same Nadi) — traditionally checked for remedies or cancellations.');
    if (factors.find((f) => f.label.startsWith('Bhakoot')).score === 0) notes.push('Bhakoot dosha — Moon signs sit 2/12, 5/9 or 6/8 apart.');
    notes.push('Varna and Gana are averaged over both role orders, so the result does not depend on who is entered first.');
    return {
      score: (total / 36) * 100,
      headline: `${round(total, 1)} / 36 Gunas`,
      label: GUNA_VERDICT(total),
      factors,
      notes,
    };
  },
});

export { NAKSHATRAS, PLANETS as VEDIC_PLANETS, dashaTimeline, subPeriods, KOOTAS };
