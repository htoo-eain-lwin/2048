// Pythagorean numerology.
//
// Rules implemented:
//   • Life Path: month, day and year reduced separately, then summed and
//     reduced; master numbers 11, 22, 33 are kept.
//   • Expression (all letters) and Soul Urge (vowels) when a name is given.
//   • Personal Year = reduced birth month + birth day + calendar year.
//   • Couples: Life Path families (1-5-7 thinkers, 2-4-8 builders,
//     3-6-9 creators); masters count as their root (11→2, 22→4, 33→6).

import { defineSystem } from '../core/system.js';
import { reduceDigits } from '../core/util.js';

const MASTERS = [11, 22, 33];

const NUMBERS = {
  1: { title: 'The Leader', tags: ['leader', 'drive', 'freedom'], text: 'independent, pioneering, determined' },
  2: { title: 'The Peacemaker', tags: ['harmony', 'heart', 'intuition'], text: 'diplomatic, sensitive, cooperative' },
  3: { title: 'The Communicator', tags: ['voice', 'creative', 'generous'], text: 'expressive, social, optimistic' },
  4: { title: 'The Builder', tags: ['practical', 'discipline', 'loyal'], text: 'reliable, organized, hard-working' },
  5: { title: 'The Adventurer', tags: ['freedom', 'change', 'passion'], text: 'curious, versatile, restless' },
  6: { title: 'The Nurturer', tags: ['heart', 'loyal', 'harmony'], text: 'caring, responsible, family-minded' },
  7: { title: 'The Seeker', tags: ['mind', 'spirit', 'intuition'], text: 'analytical, introspective, wise' },
  8: { title: 'The Powerhouse', tags: ['drive', 'prosperity', 'leader'], text: 'ambitious, authoritative, money-wise' },
  9: { title: 'The Humanitarian', tags: ['generous', 'spirit', 'heart'], text: 'compassionate, idealistic, giving' },
  11: { title: 'The Intuitive (master)', tags: ['intuition', 'spirit', 'creative'], text: 'inspired, visionary, highly sensitive' },
  22: { title: 'The Master Builder', tags: ['drive', 'practical', 'leader'], text: 'visionary and practical, builds lasting things' },
  33: { title: 'The Master Teacher', tags: ['heart', 'generous', 'spirit'], text: 'devoted, healing, selfless' },
};

const PERSONAL_YEAR = {
  1: [82, 'New beginnings — start projects, take initiative.'],
  2: [60, 'Patience and partnership — cooperate, let things grow.'],
  3: [78, 'Expression and joy — create, socialize, be seen.'],
  4: [50, 'Foundations — hard work, structure, health routines.'],
  5: [72, 'Change and freedom — travel, surprises, pivots.'],
  6: [68, 'Home and responsibility — family, love, service.'],
  7: [52, 'Reflection — study, rest, inner work over outer push.'],
  8: [84, 'Power and harvest — career moves, money, recognition.'],
  9: [58, 'Completion — release what is finished, prepare for a new cycle.'],
};

const FAMILY = { 1: 'thinkers', 5: 'thinkers', 7: 'thinkers', 2: 'builders', 4: 'builders', 8: 'builders', 3: 'creators', 6: 'creators', 9: 'creators' };

const root = (n) => reduceDigits(n);

const lifePath = (y, m, d) => reduceDigits(reduceDigits(m, MASTERS) + reduceDigits(d, MASTERS) + reduceDigits(y, MASTERS), MASTERS);

const LETTER = (c) => ((c.charCodeAt(0) - 97) % 9) + 1;
const nameNumber = (name, filter = () => true) => {
  const letters = name.toLowerCase().replace(/[^a-z]/g, '').split('').filter(filter);
  return letters.length ? reduceDigits(letters.reduce((a, c) => a + LETTER(c), 0), MASTERS) : null;
};
const isVowel = (c) => 'aeiou'.includes(c);

const personalYear = (birth, year) => reduceDigits(reduceDigits(birth.m) + reduceDigits(birth.d) + reduceDigits(year));

export default defineSystem({
  id: 'numerology',
  name: 'Numerology',
  short: 'Numerology',
  nativeName: 'Pythagorean',
  glyph: '∞',
  blurb: 'Life Path and Personal Year numbers from your birth date (and name).',
  yearBasis: 'Calendar year (Personal Year number)',
  method: [
    'Life Path: month, day and year are reduced separately, then summed; master numbers 11, 22 and 33 are kept.',
    'Expression and Soul Urge use Pythagorean letter values (A=1 … I=9, J=1 …).',
    'Personal Year = birth month + birth day + the calendar year, reduced to 1–9.',
    'Couples: Life Path families — thinkers 1-5-7, builders 2-4-8, creators 3-6-9.',
  ],

  natal(birth) {
    const lp = lifePath(birth.y, birth.m, birth.d);
    const info = NUMBERS[lp];
    const expression = birth.name ? nameNumber(birth.name) : null;
    const soul = birth.name ? nameNumber(birth.name, isVowel) : null;
    const facts = [
      { label: 'Life Path', value: `${lp} · ${info.title}` },
      { label: 'Birthday number', value: String(reduceDigits(birth.d, MASTERS)) },
      { label: 'Life Path family', value: FAMILY[root(lp)] },
    ];
    if (expression) facts.push({ label: 'Expression (name)', value: `${expression} · ${NUMBERS[expression].title}` });
    if (soul) facts.push({ label: 'Soul Urge (vowels)', value: `${soul} · ${NUMBERS[soul].title}` });
    return {
      lp,
      headline: `Life Path ${lp}`,
      subtitle: info.title,
      glyph: String(lp),
      summary: `Life Path ${lp} people are ${info.text}.`,
      facts,
      tags: info.tags,
      notes: birth.name ? [] : ['Add a name (Latin letters) for Expression and Soul Urge numbers.'],
    };
  },

  year(natal, birth, year) {
    const py = personalYear(birth, year);
    const [score, text] = PERSONAL_YEAR[py];
    return {
      score,
      headline: `Personal Year ${py}`,
      caption: '',
      highlights: [`${year} is a Personal Year ${py} for you. ${text}`],
      details: [],
    };
  },

  match(a, b) {
    const ra = root(a.lp);
    const rb = root(b.lp);
    const same = ra === rb;
    const family = FAMILY[ra] === FAMILY[rb];
    const score = same ? 78 : family ? 88 : 56;
    return {
      score,
      headline: `${a.lp} × ${b.lp}`,
      factors: [
        { label: 'Life Paths', value: `${a.lp} (${FAMILY[ra]}) · ${b.lp} (${FAMILY[rb]})` },
        { label: 'Relationship', value: same ? 'Same number — deep understanding, shared blind spots' : family ? 'Same family — natural rapport' : 'Different families — complementary but needs translation' },
      ],
      notes: [],
    };
  },
});
