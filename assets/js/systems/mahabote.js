// Myanmar Mahabote (မဟာဘုတ်) — Burmese weekday astrology.
//
// Rules implemented:
//   • Myanmar Era year (ME) changes on Myanmar New Year Day (Thingyan).
//   • Mahabote house = (ME − weekdayNumber) mod 7, weekdayNumber: Sat=0 … Fri=6
//     (Dr. Yan Naing Aye's formulation; identical to the traditional "+3 walk").
//   • Wednesday after 12:00 noon is Rahu (ရာဟု), the eighth weekday sign.
//   • Nakhat = ME mod 3 (Ogre / Deva / Human).
//   • Yearly reading: where your birth weekday sits in that year's chart.
//   • Graha periods (ဂြိုဟ်ဒသာ): simplified 108-year cycle starting at your birth planet.
//   • Couples: each partner's weekday placed into the other's natal chart.

import { defineSystem } from '../core/system.js';
import { myanmar } from '../core/calendars.js';
import { formatJdn, indexBy, mean, mod } from '../core/util.js';

const RAHU_FROM_HOUR = 12;

// Weekday signs in Myanmar Graha-period order (Sun → … → Venus).
const DAYS = [
  { id: 'sun', day: 'Sunday', dayMy: 'တနင်္ဂနွေ', planet: 'Sun', planetMy: 'နေ', animal: 'Garuda', animalMy: 'ဂဠုန်', glyph: '☉', direction: 'Northeast', number: 1, weekdayNo: 1, years: 6, gentle: false, letters: 'အ ဣ ဥ ဧ (vowels)', folk: 'thrifty and self-reliant', tags: ['prosperity', 'drive', 'leader'] },
  { id: 'moon', day: 'Monday', dayMy: 'တနင်္လာ', planet: 'Moon', planetMy: 'လ', animal: 'Tiger', animalMy: 'ကျား', glyph: '☽', direction: 'East', number: 2, weekdayNo: 2, years: 15, gentle: true, letters: 'က ခ ဂ ဃ င', folk: 'sensitive, can be possessive', tags: ['heart', 'intuition', 'passion'] },
  { id: 'mars', day: 'Tuesday', dayMy: 'အင်္ဂါ', planet: 'Mars', planetMy: 'အင်္ဂါ', animal: 'Lion', animalMy: 'ခြင်္သေ့', glyph: '♂', direction: 'Southeast', number: 3, weekdayNo: 3, years: 8, gentle: false, letters: 'စ ဆ ဇ ဈ ည', folk: 'honest and straightforward', tags: ['loyal', 'leader', 'resilient'] },
  { id: 'mercury', day: 'Wednesday', dayMy: 'ဗုဒ္ဓဟူး', planet: 'Mercury', planetMy: 'ဗုဒ္ဓဟူး', animal: 'Tusked elephant', animalMy: 'ဆင်', glyph: '☿', direction: 'South', number: 4, weekdayNo: 4, years: 17, gentle: true, letters: 'လ ဝ', folk: 'quick-tempered but quick to forgive', tags: ['voice', 'mind', 'change'] },
  { id: 'saturn', day: 'Saturday', dayMy: 'စနေ', planet: 'Saturn', planetMy: 'စနေ', animal: 'Naga', animalMy: 'နဂါး', glyph: '♄', direction: 'Southwest', number: 7, weekdayNo: 0, years: 10, gentle: false, letters: 'တ ထ ဒ ဓ န', folk: 'determined, fiery temper', tags: ['discipline', 'resilient', 'drive'] },
  { id: 'jupiter', day: 'Thursday', dayMy: 'ကြာသပတေး', planet: 'Jupiter', planetMy: 'ကြာသပတေး', animal: 'Rat', animalMy: 'ကြွက်', glyph: '♃', direction: 'West', number: 5, weekdayNo: 5, years: 19, gentle: true, letters: 'ပ ဖ ဗ ဘ မ', folk: 'gentle and calm', tags: ['harmony', 'spirit', 'mind'] },
  { id: 'rahu', day: 'Wednesday evening (Rahu)', dayMy: 'ရာဟု', planet: 'Rahu', planetMy: 'ရာဟု', animal: 'Tuskless elephant', animalMy: 'ဟိုင်း', glyph: '☊', direction: 'Northwest', number: 8, weekdayNo: 4, years: 12, gentle: false, letters: 'ယ ရ', folk: 'strong-willed and independent', tags: ['freedom', 'intuition', 'change'] },
  { id: 'venus', day: 'Friday', dayMy: 'သောကြာ', planet: 'Venus', planetMy: 'သောကြာ', animal: 'Guinea pig', animalMy: 'ပူး', glyph: '♀', direction: 'North', number: 6, weekdayNo: 6, years: 21, gentle: true, letters: 'သ ဟ', folk: 'sociable and talkative', tags: ['voice', 'creative', 'harmony'] },
];

const DAY = indexBy(DAYS);

// JS weekday (0 = Sunday) → day sign id.
const BY_JS_WEEKDAY = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

// Houses indexed by (ME − weekdayNo) mod 7. `score` is the app's heuristic
// favourability used for the cross-system heat map.
const HOUSES = [
  { id: 'binga', name: 'Binga', my: 'ဘင်္ဂ', meaning: 'Restless', score: 45, tags: ['change', 'freedom'], text: 'Restless, mobile energy — travel, moves and fresh starts, but hard to stay settled.' },
  { id: 'atun', name: 'Atun', my: 'အထွန်း', meaning: 'Rising', score: 80, tags: ['drive', 'leader'], text: 'Prominence and recognition — your efforts get noticed; guard against pride.' },
  { id: 'yaza', name: 'Yaza', my: 'ရာဇ', meaning: 'Royal', score: 87, tags: ['leader', 'discipline'], text: 'Authority and dignity — leadership roles, respect and responsibility.' },
  { id: 'adipati', name: 'Adipati', my: 'အဓိပတိ', meaning: 'Sovereign', score: 92, tags: ['leader', 'mind', 'spirit'], text: 'The highest house — wisdom, honour and influence; people seek your guidance.' },
  { id: 'marana', name: 'Marana', my: 'မရဏ', meaning: 'Ordeal', score: 25, tags: ['resilient', 'passion'], text: 'Struggle and endings — sacrifices, health care and caution; transformation through hardship.' },
  { id: 'thike', name: 'Thike', my: 'သိုက်', meaning: 'Treasure', score: 85, tags: ['prosperity', 'generous'], text: 'Wealth and hidden fortune — gains, savings and lucky finds.' },
  { id: 'puti', name: 'Puti', my: 'ပုတိ', meaning: 'Humble', score: 35, tags: ['resilient', 'practical'], text: 'Hardship and humility — slow progress; patience and quiet work pay off later.' },
];

// Traditional chart layout (reading order): Binga Marana Atun / Thike / Yaza Puti Adipati.
export const CHART_LAYOUT = [['binga', 'marana', 'atun'], [null, 'thike', null], ['yaza', 'puti', 'adipati']];

const NAKHAT = [
  { id: 'ogre', name: 'Ogre', my: 'ဘီလူးနက္ခတ်' },
  { id: 'deva', name: 'Deva', my: 'နတ်နက္ခတ်' },
  { id: 'human', name: 'Human', my: 'လူနက္ခတ်' },
];

const houseFor = (me, weekdayNo) => HOUSES[mod(me - weekdayNo, 7)];

const houseLabel = (h) => `${h.name} ${h.my} · ${h.meaning}`;

// Simplified Graha periods: full periods in Myanmar order from the birth planet.
const grahaTimeline = (startId, horizon = 120) => {
  const start = DAYS.findIndex((d) => d.id === startId);
  const periods = [];
  for (let age = 0, i = 0; age < horizon; i += 1) {
    const p = DAYS[(start + i) % DAYS.length];
    periods.push({ planet: p, from: age, to: age + p.years });
    age += p.years;
  }
  return periods;
};

const grahaAt = (timeline, age) => timeline.find((p) => age >= p.from && age < p.to) || timeline[0];

// Which weekday number occupies each house in a given year's chart.
const chartFor = (me) => Object.fromEntries(HOUSES.map((h, i) => {
  const weekdayNo = mod(me - i, 7);
  const dayIds = DAYS.filter((d) => d.weekdayNo === weekdayNo).map((d) => d.id);
  return [h.id, { house: h, weekdayNo, dayIds }];
}));

export default defineSystem({
  id: 'mahabote',
  name: 'Myanmar Mahabote',
  short: 'Mahabote',
  nativeName: 'မဟာဘုတ်',
  glyph: '❁',
  blurb: 'Burmese astrology from your weekday of birth and the Myanmar Era year.',
  yearBasis: 'Myanmar year (starts at Thingyan, mid-April)',
  method: [
    'Myanmar Era year changes on Myanmar New Year Day, computed with Dr. Yan Naing Aye\'s Thingyan formula (e.g. ME 1389 begins Apr 17, 2027).',
    'Mahabote house = (ME − weekday number) mod 7, with Saturday = 0 … Friday = 6 — the same result as the traditional "+3" walk around the chart.',
    'Wednesday births from 12:00 noon are Rahu (ရာဟု), the eighth weekday sign.',
    'Year reading: where your birth weekday sits in that year\'s Mahabote chart, nudged by your simplified Graha period (gentle: Moon, Mercury, Jupiter, Venus).',
    'Couples: each partner\'s weekday is placed into the other\'s birth chart.',
  ],

  natal(birth) {
    const me = myanmar.eraOn(birth.y, birth.m, birth.d);
    let dayId = BY_JS_WEEKDAY[birth.weekday];
    const notes = [];
    if (dayId === 'mercury') {
      if (!birth.hasTime) notes.push('Born on a Wednesday without a time: if after 12:00 noon you are Rahu (ရာဟု) — add your birth time.');
      else if (birth.h >= RAHU_FROM_HOUR) dayId = 'rahu';
    }
    const day = DAY[dayId];
    const house = houseFor(me, day.weekdayNo);
    const nakhat = NAKHAT[mod(me, 3)];
    const timeline = grahaTimeline(day.id);
    const graha = grahaAt(timeline, birth.ageOn(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate()));

    return {
      me, day, house, nakhat, timeline,
      chart: chartFor(me),
      headline: `${house.name} · ${house.meaning}`,
      subtitle: `${day.dayMy} · ${day.animal}`,
      glyph: `${day.glyph}\uFE0E`,
      summary: `${house.text} Born under the ${day.planet} (${day.planetMy}), sign of the ${day.animal}: ${day.folk}.`,
      facts: [
        { label: 'Myanmar year', value: `ME ${me}` },
        { label: 'Birth day', value: `${day.day} · ${day.dayMy}` },
        { label: 'Planet', value: `${day.planet} ${day.planetMy} (no. ${day.number})` },
        { label: 'Animal', value: `${day.animal} ${day.animalMy}` },
        { label: 'Direction', value: day.direction },
        { label: 'Mahabote house', value: houseLabel(house) },
        { label: 'Nakhat', value: `${nakhat.name} ${nakhat.my}` },
        { label: 'Name letters', value: day.letters },
        { label: 'Graha period now', value: `${graha.planet.planet} (age ${graha.from}–${graha.to})`, note: 'simplified' },
      ],
      tags: [...day.tags, ...house.tags],
      notes,
    };
  },

  year(natal, birth, year) {
    const me = myanmar.eraForGregorian(year);
    const nyJdn = myanmar.newYearJdn(me);
    const house = houseFor(me, natal.day.weekdayNo);
    const age = birth.ageOn(year, 4, 17);
    const graha = age >= 0 ? grahaAt(natal.timeline, age) : null;
    const grahaShift = graha ? (graha.planet.gentle ? 4 : -4) : 0;
    return {
      score: house.score + grahaShift,
      headline: `${house.name} ${house.my}`,
      caption: `ME ${me}`,
      highlights: [
        `In ME ${me} your ${natal.day.day} sign sits in ${houseLabel(house)}.`,
        house.text,
        graha ? `Graha period: ${graha.planet.planet} ${graha.planet.planetMy} (${graha.planet.gentle ? 'gentle' : 'demanding'}), age ${graha.from}–${graha.to}.` : 'Before birth.',
      ],
      details: [
        { label: 'Myanmar New Year', value: formatJdn(nyJdn) },
        { label: 'Year nakhat', value: NAKHAT[mod(me, 3)].name },
      ],
    };
  },

  match(a, b, birthA, birthB) {
    const aInB = houseFor(b.me, a.day.weekdayNo);
    const bInA = houseFor(a.me, b.day.weekdayNo);
    const sameNakhat = a.nakhat.id === b.nakhat.id;
    return {
      score: mean([aInB.score, bInA.score]) + (sameNakhat ? 4 : 0),
      headline: `${bInA.name} × ${aInB.name}`,
      factors: [
        { label: `${birthB.displayName} in ${birthA.displayName}'s chart`, value: houseLabel(bInA), score: bInA.score, max: 100 },
        { label: `${birthA.displayName} in ${birthB.displayName}'s chart`, value: houseLabel(aInB), score: aInB.score, max: 100 },
        { label: 'Nakhat pair', value: `${a.nakhat.name} + ${b.nakhat.name}${sameNakhat ? ' (same, +4)' : ''}` },
        { label: 'Weekday signs', value: `${a.day.animal} + ${b.day.animal}` },
      ],
      notes: ['Each partner\'s birth weekday is placed into the other\'s Mahabote chart; Thike, Adipati, Yaza and Atun are supportive houses.'],
    };
  },
});

export { HOUSES, DAYS, NAKHAT, chartFor };
