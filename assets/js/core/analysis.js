// Report builder: runs every registered system for one or two people and
// shapes the cross-system views (profiles, year pulse, consensus traits,
// compatibility). Pure data in / data out, so it is trivial to test.

import { Score, TAGS, systems } from './system.js';

// Default "new year": from October on, people mean next year.
export const defaultAnchorYear = (now = new Date()) => now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);

export const yearRange = (anchor, span = 3) => Array.from({ length: span }, (_, i) => anchor - span + 1 + i);

const safely = (fn) => {
  try {
    return fn();
  } catch (error) {
    console.error(error);
    return { error: error.message };
  }
};

// Traits that at least two independent systems agree on.
const consensusTraits = (profiles) => {
  const votes = new Map();
  profiles.forEach(({ system, natal }) => {
    new Set(natal.tags || []).forEach((tag) => {
      if (!votes.has(tag)) votes.set(tag, []);
      votes.get(tag).push(system);
    });
  });
  return [...votes.entries()]
    .map(([tag, by]) => ({ tag, label: TAGS[tag] || tag, systems: by, count: by.length }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

export const personReport = (birth, years) => {
  const list = systems();
  const profiles = list.map((system) => ({ system, natal: safely(() => system.chart(birth)) }))
    .filter((p) => !p.natal.error);
  const pulse = years.map((year) => {
    const cells = list.map((system) => ({ system, result: safely(() => system.forYear(birth, year)) }))
      .filter((c) => !c.result.error);
    return { year, cells, consensus: Score.consensus(cells.map((c) => c.result.score)) };
  });
  return { birth, profiles, pulse, traits: consensusTraits(profiles) };
};

export const compatibilityReport = (birthA, birthB) => {
  const rows = systems().map((system) => ({ system, result: safely(() => system.compare(birthA, birthB)) }))
    .filter((r) => !r.result.error);
  return { rows, consensus: Score.consensus(rows.map((r) => r.result.score)) };
};

// Traits both people share, according to any system.
export const sharedTraits = (reportA, reportB) => {
  const tagsOf = (r) => new Set(r.traits.map((t) => t.tag));
  const b = tagsOf(reportB);
  return [...tagsOf(reportA)].filter((t) => b.has(t)).map((t) => TAGS[t]);
};
