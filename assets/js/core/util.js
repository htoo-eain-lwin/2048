// Small, dependency-free helpers shared by every astrology system.
// Anything calendar- or astronomy-specific lives in calendars.js / astro.js.

export const mod = (n, m) => ((n % m) + m) % m;

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const round = (n, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);

export const mean = (xs) => (xs.length ? sum(xs) / xs.length : 0);

export const stdev = (xs) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

export const pad2 = (n) => String(n).padStart(2, '0');

export const ordinal = (n) => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
  return `${n}${tail}`;
};

// Julian Day Number (integer, civil date, proleptic Gregorian).
export const jdnFromYmd = (y, m, d) => {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4)
    - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
};

export const ymdFromJdn = (jdn) => {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    y: 100 * b + d - 4800 + Math.floor(m / 10),
    m: m + 3 - 12 * Math.floor(m / 10),
    d: e - Math.floor((153 * m + 2) / 5) + 1,
  };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatYmd = ({ y, m, d }) => `${MONTHS[m - 1]} ${d}, ${y}`;

export const formatJdn = (jdn) => formatYmd(ymdFromJdn(jdn));

export const formatDate = (date) => formatYmd({
  y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate(),
});

// Digit-sum reduction used by numerology. Master numbers survive when listed.
export const reduceDigits = (n, keep = []) => {
  let v = Math.abs(n);
  while (v > 9 && !keep.includes(v)) {
    v = String(v).split('').reduce((a, c) => a + Number(c), 0);
  }
  return v;
};

// Build a lookup table from rows: indexBy([{id:'a'}], 'id') -> { a: {...} }.
export const indexBy = (rows, key = 'id') => Object.fromEntries(rows.map((r) => [r[key], r]));

// Turns a compact relation spec into a symmetric lookup.
//   pairTable({ clash: [['rat','horse']] }) -> fn(a, b) => 'clash' | undefined
export const pairTable = (spec) => {
  const map = new Map();
  Object.entries(spec).forEach(([kind, groups]) => {
    groups.forEach((group) => {
      group.forEach((a) => group.forEach((b) => {
        if (a !== b || group.length === 1) map.set(`${a}|${b}`, kind);
      }));
    });
  });
  return (a, b) => map.get(`${a}|${b}`);
};

// Escapes text before it is placed into innerHTML templates.
export const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');
