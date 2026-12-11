// The contract every astrology system implements, plus the registry that
// lets the UI treat them uniformly. Adding a sixth system = one new file that
// calls defineSystem(); no UI code changes.
//
//   defineSystem({
//     id, name, nativeName, glyph, blurb, yearBasis,
//     natal(birth)            -> Natal   (computed once per person, cached)
//     year(natal, birth, y)   -> Year    { score, label?, headline, highlights[], details[] }
//     match(natalA, natalB)   -> Match   { score, headline, factors[], notes[] }
//   })
//
// Natal shape: { headline, subtitle, glyph, facts[{label,value,note}], tags[], notes[], extra }

import { clamp, mean, round, stdev } from './util.js';

const registry = [];

const REQUIRED = ['id', 'name', 'natal', 'year', 'match'];

export const defineSystem = (spec) => {
  REQUIRED.forEach((key) => {
    if (!spec[key]) throw new Error(`System is missing "${key}"`);
  });

  const system = Object.freeze({
    ...spec,

    // Template methods: caching, score normalization and labelling happen
    // here once, so individual systems only express their own rules.
    chart(birth) {
      return birth.cached(`natal:${spec.id}`, () => spec.natal(birth));
    },

    forYear(birth, year) {
      return birth.cached(`year:${spec.id}:${year}`, () => finalize(spec.year(system.chart(birth), birth, year), { year }));
    },

    compare(birthA, birthB) {
      return finalize(spec.match(system.chart(birthA), system.chart(birthB), birthA, birthB));
    },
  });

  registry.push(system);
  return system;
};

const finalize = (result, extra = {}) => {
  const score = round(clamp(result.score, 0, 100));
  return {
    highlights: [], details: [], factors: [], notes: [], ...result, ...extra, score,
    label: result.label || Score.label(score), tone: Score.tone(score),
  };
};

export const systems = () => registry.slice();

export const systemById = (id) => registry.find((s) => s.id === id);

// ------------------------------------------------------------------ Score --

const BANDS = [
  { min: 80, label: 'Excellent', tone: 5 },
  { min: 66, label: 'Favorable', tone: 4 },
  { min: 50, label: 'Mixed', tone: 3 },
  { min: 36, label: 'Challenging', tone: 2 },
  { min: 0, label: 'Difficult', tone: 1 },
];

export const Score = {
  band: (score) => BANDS.find((b) => score >= b.min),
  label: (score) => Score.band(score).label,
  tone: (score) => Score.band(score).tone,

  // Cross-system consensus: mean score + how much the systems agree.
  consensus(scores) {
    const values = scores.filter((s) => Number.isFinite(s));
    const avg = round(mean(values));
    const spread = stdev(values);
    const agreement = spread < 10 ? 'Strong agreement' : spread < 18 ? 'Some agreement' : 'Systems disagree';
    return { score: avg, label: Score.label(avg), tone: Score.tone(avg), spread: round(spread, 1), agreement };
  },
};

// ------------------------------------------------------------------- Tags --
// A shared trait vocabulary. Each system tags its results with these ids so
// the UI can find traits that several independent traditions agree on.

export const TAGS = {
  leader: 'Leadership',
  creative: 'Creativity',
  mind: 'Intellect',
  heart: 'Empathy',
  discipline: 'Discipline',
  freedom: 'Freedom',
  harmony: 'Harmony',
  drive: 'Ambition',
  voice: 'Communication',
  intuition: 'Intuition',
  loyal: 'Loyalty',
  practical: 'Practicality',
  passion: 'Passion',
  generous: 'Generosity',
  resilient: 'Resilience',
  prosperity: 'Prosperity',
  change: 'Adaptability',
  spirit: 'Spirituality',
};

// Aspect between two zodiac positions measured in whole signs (0..6).
export const signDistance = (a, b) => {
  const d = Math.abs(a - b) % 12;
  return Math.min(d, 12 - d);
};

export const ASPECTS = ['Conjunction', 'Semi-sextile', 'Sextile', 'Square', 'Trine', 'Quincunx', 'Opposition'];
