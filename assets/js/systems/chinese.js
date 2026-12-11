// Chinese astrology — zodiac animal (by Lunar New Year) + BaZi Four Pillars.
//
// Rules implemented:
//   • Animal & year element follow the Lunar New Year date (popular zodiac).
//   • BaZi year/month pillars follow the solar terms: the year turns at
//     Lìchūn (Sun at 315°), each month at the next 30° of solar longitude.
//   • Day pillar from the Julian Day Number; hour pillar from the double-hour
//     (23:00–00:59 = 子) using the five-rats rule.
//   • Year readings use Tai Sui relations (Ben Ming, clash, harm, punishment,
//     break, six-harmony, three-harmony) + the year stem vs your Day Master.

import { defineSystem } from '../core/system.js';
import { BRANCHES, STEMS, chinese, pillar, pillarOf } from '../core/calendars.js';
import { tropicalLongitude } from '../core/astro.js';
import { formatJdn, indexBy, mod, pairTable } from '../core/util.js';

const ANIMALS = indexBy([
  { id: 'rat', name: 'Rat', han: '鼠', my: 'ကြွက်', glyph: '🐀', tags: ['mind', 'change', 'prosperity'], traits: 'quick-witted, resourceful, charming' },
  { id: 'ox', name: 'Ox', han: '牛', my: 'နွား', glyph: '🐂', tags: ['discipline', 'resilient', 'loyal'], traits: 'diligent, dependable, patient' },
  { id: 'tiger', name: 'Tiger', han: '虎', my: 'ကျား', glyph: '🐅', tags: ['leader', 'passion', 'freedom'], traits: 'brave, confident, competitive' },
  { id: 'rabbit', name: 'Rabbit', han: '兔', my: 'ယုန်', glyph: '🐇', tags: ['harmony', 'heart', 'creative'], traits: 'gentle, elegant, diplomatic' },
  { id: 'dragon', name: 'Dragon', han: '龍', my: 'နဂါး', glyph: '🐉', tags: ['leader', 'drive', 'passion'], traits: 'ambitious, energetic, magnetic' },
  { id: 'snake', name: 'Snake', han: '蛇', my: 'မြွေ', glyph: '🐍', tags: ['intuition', 'mind', 'prosperity'], traits: 'wise, intuitive, discreet' },
  { id: 'horse', name: 'Horse', han: '馬', my: 'မြင်း', glyph: '🐎', tags: ['freedom', 'passion', 'drive'], traits: 'free-spirited, lively, independent' },
  { id: 'goat', name: 'Goat', han: '羊', my: 'ဆိတ်', glyph: '🐐', tags: ['creative', 'heart', 'harmony'], traits: 'artistic, kind, gentle' },
  { id: 'monkey', name: 'Monkey', han: '猴', my: 'မျောက်', glyph: '🐒', tags: ['mind', 'change', 'voice'], traits: 'clever, playful, inventive' },
  { id: 'rooster', name: 'Rooster', han: '雞', my: 'ကြက်', glyph: '🐓', tags: ['discipline', 'practical', 'voice'], traits: 'observant, hardworking, frank' },
  { id: 'dog', name: 'Dog', han: '狗', my: 'ခွေး', glyph: '🐕', tags: ['loyal', 'heart', 'resilient'], traits: 'loyal, honest, protective' },
  { id: 'pig', name: 'Pig', han: '豬', my: 'ဝက်', glyph: '🐖', tags: ['generous', 'harmony', 'prosperity'], traits: 'generous, sincere, easygoing' },
]);

const ELEMENTS = {
  wood: { name: 'Wood', han: '木', tag: 'creative' },
  fire: { name: 'Fire', han: '火', tag: 'passion' },
  earth: { name: 'Earth', han: '土', tag: 'practical' },
  metal: { name: 'Metal', han: '金', tag: 'discipline' },
  water: { name: 'Water', han: '水', tag: 'intuition' },
};

const CYCLE = ['wood', 'fire', 'earth', 'metal', 'water'];

// How element x relates to y in the generating / controlling cycles.
const elementRelation = (x, y) => {
  const d = mod(CYCLE.indexOf(y) - CYCLE.indexOf(x), 5);
  return ['same', 'produces', 'controls', 'controlledBy', 'producedBy'][d];
};

// Annual stem element relative to the Day Master (simplified Ten Gods).
const YEAR_ELEMENT_EFFECT = {
  producedBy: { delta: 6, text: 'supports you (resource year: learning, help from elders)' },
  same: { delta: 3, text: 'mirrors you (peer year: allies, but also competition)' },
  controls: { delta: 2, text: 'is your wealth element (effort turns into gains)' },
  produces: { delta: -2, text: 'draws on your energy (output year: creativity, fatigue)' },
  controlledBy: { delta: -6, text: 'pressures you (authority year: duties, discipline, stress)' },
};

// Couples: Day Master interplay.
const PAIR_ELEMENT_EFFECT = { same: 4, produces: 8, producedBy: 8, controls: -6, controlledBy: -6 };

const relationOf = {
  harmony: pairTable({ harmony: [['rat', 'ox'], ['tiger', 'pig'], ['rabbit', 'dog'], ['dragon', 'rooster'], ['snake', 'monkey'], ['horse', 'goat']] }),
  trine: pairTable({ trine: [['rat', 'dragon', 'monkey'], ['ox', 'snake', 'rooster'], ['tiger', 'horse', 'dog'], ['rabbit', 'goat', 'pig']] }),
  clash: pairTable({ clash: [['rat', 'horse'], ['ox', 'goat'], ['tiger', 'monkey'], ['rabbit', 'rooster'], ['dragon', 'dog'], ['snake', 'pig']] }),
  punishment: pairTable({ punishment: [['tiger', 'snake', 'monkey'], ['ox', 'goat', 'dog'], ['rat', 'rabbit'], ['dragon'], ['horse'], ['rooster'], ['pig']] }),
  harm: pairTable({ harm: [['rat', 'goat'], ['ox', 'horse'], ['tiger', 'snake'], ['rabbit', 'dragon'], ['monkey', 'pig'], ['rooster', 'dog']] }),
  break: pairTable({ break: [['rat', 'rooster'], ['ox', 'dragon'], ['tiger', 'pig'], ['rabbit', 'horse'], ['snake', 'monkey'], ['goat', 'dog']] }),
};

const RELATIONS = {
  same: { name: 'Same sign', taiSui: 'Ben Ming Nian 本命年 (your own year)', year: -22, match: 8 },
  harmony: { name: 'Six Harmony 六合', taiSui: 'Six Harmony with Tai Sui', year: 25, match: 30 },
  trine: { name: 'Three Harmony 三合', taiSui: 'Three Harmony with Tai Sui', year: 20, match: 24 },
  clash: { name: 'Clash 六冲', taiSui: 'Clash with Tai Sui 冲太岁', year: -35, match: -35 },
  punishment: { name: 'Punishment 刑', taiSui: 'Punishment of Tai Sui 刑太岁', year: -12, match: -14 },
  harm: { name: 'Harm 六害', taiSui: 'Harm with Tai Sui 害太岁', year: -16, match: -18 },
  break: { name: 'Break 破', taiSui: 'Break with Tai Sui 破太岁', year: -8, match: -10 },
};

const relationsBetween = (a, b) => {
  const found = Object.keys(relationOf).filter((kind) => relationOf[kind](a, b));
  return a === b ? ['same', ...found] : found;
};

const describeRelations = (kinds, field) => (kinds.length ? kinds.map((k) => RELATIONS[k][field]).join(' + ') : 'Neutral');

const stemIdx = (p) => p.index % 10;
const branchIdx = (p) => p.index % 12;

const pillarLabel = (p) => `${p.stem.han}${p.branch.han} ${ELEMENTS[p.stem.element].name} ${ANIMALS[p.branch.animal].name}`;

const baziYearFor = (birth, sunLon) => (birth.m <= 2 && sunLon >= 270 && sunLon < 315 ? birth.y - 1 : birth.y);

const monthPillarFor = (yearP, sunLon) => {
  const monthIndex = Math.floor(mod(sunLon - 315, 360) / 30);
  return pillarOf(mod((stemIdx(yearP) % 5) * 2 + 2 + monthIndex, 10), (2 + monthIndex) % 12);
};

export default defineSystem({
  id: 'chinese',
  name: 'Chinese Zodiac',
  nativeName: '生肖 · 八字',
  glyph: '🏮',
  blurb: 'Your animal and element by Lunar New Year, plus the BaZi Four Pillars.',
  yearBasis: 'Lunar year (starts at Chinese New Year)',
  method: [
    'Animal and year element follow the Lunar New Year date (table for 1900–2100), so January births often belong to the previous animal.',
    'BaZi year and month pillars change at the solar terms (Lìchūn = Sun at 315°), computed astronomically; verified against a reference library on 3,000 random births.',
    'Day pillar from the Julian Day Number, hour pillar from the double-hour (23:00 starts the Rat hour).',
    'Year reading: your animal vs the year\'s Tai Sui (Ben Ming, clash, harm, punishment, break, six- and three-harmony) plus the year stem vs your Day Master.',
    'Couples: animal relations, Day Master and year-element cycles (generating vs controlling).',
  ],

  natal(birth) {
    const lunarYear = chinese.lunarYearOn(birth.y, birth.m, birth.d);
    const yearOfAnimal = chinese.yearPillar(lunarYear);
    const animal = ANIMALS[yearOfAnimal.branch.animal];
    const notes = [];

    const sunLon = tropicalLongitude('sun', birth.utc);
    const yearP = pillar(baziYearFor(birth, sunLon) - 1984);
    const monthP = monthPillarFor(yearP, sunLon);
    const dayP = chinese.dayPillar(birth.jdn);

    const [early, late] = birth.dayBounds.map((t) => tropicalLongitude('sun', t));
    if (!birth.hasTime && Math.floor(mod(early - 315, 360) / 30) !== Math.floor(mod(late - 315, 360) / 30)) {
      notes.push('A solar term begins on your birth day — the month pillar depends on the exact time.');
    }

    let hourP = null;
    if (birth.hasTime) {
      const hb = Math.floor((birth.h + 1) / 2) % 12;
      // Late Rat hour (23:00+) borrows the next day's stem for the hour pillar.
      const stemDay = birth.h === 23 ? chinese.dayPillar(birth.jdn + 1) : dayP;
      hourP = pillarOf(((stemIdx(stemDay) % 5) * 2 + hb) % 10, hb);
    } else {
      notes.push('Hour pillar needs a birth time.');
    }

    const pillars = [['Year', yearP], ['Month', monthP], ['Day', dayP], ['Hour', hourP]].filter(([, p]) => p);
    const counts = Object.fromEntries(CYCLE.map((e) => [e, 0]));
    pillars.forEach(([, p]) => { counts[p.stem.element] += 1; counts[p.branch.element] += 1; });
    const dayMaster = dayP.stem;
    const strongest = CYCLE.reduce((a, b) => (counts[b] > counts[a] ? b : a));
    const missing = CYCLE.filter((e) => counts[e] === 0);

    if (lunarYear !== birth.y && birth.m <= 2) {
      notes.push(`Born before Lunar New Year (${formatJdn(chinese.newYearJdn(birth.y))}), so you belong to the ${lunarYear} year.`);
    }

    const yearElement = ELEMENTS[yearOfAnimal.stem.element];
    return {
      lunarYear, animal, yearOfAnimal, yearElement, pillars, dayMaster, counts,
      headline: `${yearElement.name} ${animal.name}`,
      subtitle: `${yearOfAnimal.stem.han}${yearOfAnimal.branch.han} · ${yearOfAnimal.stem.yang ? 'Yang' : 'Yin'} · ${animal.my}`,
      glyph: animal.glyph,
      summary: `${animal.name} people are ${animal.traits}. Your Day Master is ${dayMaster.han} ${ELEMENTS[dayMaster.element].name} — the element that represents you in BaZi.`,
      facts: [
        { label: 'Zodiac animal', value: `${animal.name} ${animal.han} · ${animal.my}` },
        { label: 'Lunar year', value: `${lunarYear} (${yearElement.name} ${yearOfAnimal.stem.yang ? 'Yang' : 'Yin'})` },
        ...pillars.map(([name, p]) => ({ label: `${name} pillar`, value: pillarLabel(p) })),
        { label: 'Day Master', value: `${dayMaster.han} ${dayMaster.pinyin} · ${dayMaster.yang ? 'Yang' : 'Yin'} ${ELEMENTS[dayMaster.element].name}` },
        { label: 'Element balance', value: CYCLE.map((e) => `${ELEMENTS[e].han}${counts[e]}`).join(' ') },
        { label: 'Strongest / missing', value: `${ELEMENTS[strongest].name} / ${missing.length ? missing.map((e) => ELEMENTS[e].name).join(', ') : 'none'}` },
      ],
      tags: [...animal.tags, ELEMENTS[dayMaster.element].tag],
      notes,
    };
  },

  year(natal, birth, year) {
    const yp = chinese.yearPillar(year);
    const yearAnimal = ANIMALS[yp.branch.animal];
    const kinds = relationsBetween(natal.animal.id, yearAnimal.id);
    const effect = YEAR_ELEMENT_EFFECT[elementRelation(natal.dayMaster.element, yp.stem.element)];
    const relationDelta = kinds.reduce((acc, k) => acc + RELATIONS[k].year, 0);
    return {
      score: 60 + relationDelta + effect.delta,
      headline: `${ELEMENTS[yp.stem.element].name} ${yearAnimal.name} ${yearAnimal.glyph}`,
      caption: `${yp.stem.han}${yp.branch.han}`,
      highlights: [
        `${year} is the year of the ${ELEMENTS[yp.stem.element].name} ${yearAnimal.name} (${yp.stem.han}${yp.branch.han}).`,
        `Your ${natal.animal.name} vs the year: ${describeRelations(kinds, 'taiSui')}.`,
        `The ${ELEMENTS[yp.stem.element].name} year ${effect.text}.`,
      ],
      details: [
        { label: 'Lunar New Year', value: formatJdn(chinese.newYearJdn(year)) },
        { label: 'Tai Sui relation', value: describeRelations(kinds, 'name') },
      ],
    };
  },

  match(a, b) {
    const kinds = relationsBetween(a.animal.id, b.animal.id);
    const dmRel = elementRelation(a.dayMaster.element, b.dayMaster.element);
    const yrRel = elementRelation(a.yearElement.name.toLowerCase(), b.yearElement.name.toLowerCase());
    const animalDelta = kinds.reduce((acc, k) => acc + RELATIONS[k].match, 0);
    const dmDelta = PAIR_ELEMENT_EFFECT[dmRel];
    const yrDelta = Math.round(PAIR_ELEMENT_EFFECT[yrRel] / 2);
    const describe = (rel) => ({ same: 'same element', produces: 'nourishing (A feeds B)', producedBy: 'nourishing (B feeds A)', controls: 'A restrains B', controlledBy: 'B restrains A' }[rel]);
    return {
      score: 60 + animalDelta + dmDelta + yrDelta,
      headline: `${a.animal.name} ${a.animal.glyph} × ${b.animal.name} ${b.animal.glyph}`,
      factors: [
        { label: 'Animal relation', value: describeRelations(kinds, 'name'), delta: animalDelta },
        { label: 'Day Masters', value: `${a.dayMaster.han} ${ELEMENTS[a.dayMaster.element].name} · ${b.dayMaster.han} ${ELEMENTS[b.dayMaster.element].name} — ${describe(dmRel)}`, delta: dmDelta },
        { label: 'Year elements', value: `${a.yearElement.name} · ${b.yearElement.name} — ${describe(yrRel)}`, delta: yrDelta },
      ],
      notes: ['Six/Three Harmony pairs are classic matches; Clash (opposite animals) and Harm pairs need more work.'],
    };
  },
});

export { ANIMALS, ELEMENTS, relationsBetween, elementRelation, branchIdx };
