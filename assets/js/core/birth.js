// BirthData — the single adapter every system reads from.
// Raw form input (strings) goes in; normalized, memoized values come out.
// Systems never touch Date/Intl/time-zone logic directly.

import { findPlace } from './places.js';
import { jdnFromYmd, pad2 } from './util.js';
import { SUPPORTED_YEARS } from './calendars.js';

// Minutes local time is ahead of UTC at a given instant in an IANA zone.
const zoneOffsetMinutes = (instantMs, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(instantMs));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - instantMs) / 60000);
};

// Wall-clock time in a zone -> UTC Date (fixed-point iteration handles DST).
export const zonedToUtc = ({ y, m, d, h, min }, timeZone) => {
  const wall = Date.UTC(y, m - 1, d, h, min);
  let utc = wall;
  for (let i = 0; i < 4; i += 1) {
    const next = wall - zoneOffsetMinutes(utc, timeZone) * 60000;
    if (next === utc) break;
    utc = next;
  }
  return new Date(utc);
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})$/;

export class BirthData {
  // Returns { birth } or { error } so form code never needs try/catch.
  static parse({ name = '', date = '', time = '', place = '' } = {}) {
    const dm = DATE_RE.exec(String(date).trim());
    if (!dm) return { error: 'Enter a birth date.' };
    const [y, m, d] = dm.slice(1).map(Number);
    const probe = new Date(Date.UTC(y, m - 1, d));
    if (probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return { error: 'That date does not exist.' };
    if (y < SUPPORTED_YEARS.min || y > SUPPORTED_YEARS.max - 1) {
      return { error: `Birth year must be between ${SUPPORTED_YEARS.min} and ${SUPPORTED_YEARS.max - 1}.` };
    }
    let clock = null;
    if (String(time).trim()) {
      const tm = TIME_RE.exec(String(time).trim());
      if (!tm || Number(tm[1]) > 23 || Number(tm[2]) > 59) return { error: 'Birth time must look like 14:30.' };
      clock = { h: Number(tm[1]), min: Number(tm[2]) };
    }
    return { birth: new BirthData({ name: String(name).trim(), y, m, d, clock, place: findPlace(place) }) };
  }

  constructor({ name, y, m, d, clock, place }) {
    Object.assign(this, { name, y, m, d, clock, place });
    this.memo = new Map();
    Object.freeze(this);
  }

  // Memoize expensive per-person computations (natal charts, dasha tables...).
  cached(key, compute) {
    if (!this.memo.has(key)) this.memo.set(key, compute());
    return this.memo.get(key);
  }

  get hasTime() { return this.clock !== null; }

  get hasLocation() { return this.place.id !== 'utc'; }

  get displayName() { return this.name || 'You'; }

  // When the clock is unknown we evaluate at local noon and flag results.
  get h() { return this.hasTime ? this.clock.h : 12; }

  get min() { return this.hasTime ? this.clock.min : 0; }

  get key() {
    return [this.y, this.m, this.d, this.hasTime ? `${this.h}:${this.min}` : '-', this.place.id].join('|');
  }

  get isoDate() { return `${this.y}-${pad2(this.m)}-${pad2(this.d)}`; }

  get timeLabel() { return this.hasTime ? `${pad2(this.h)}:${pad2(this.min)}` : 'time unknown'; }

  get jdn() { return jdnFromYmd(this.y, this.m, this.d); }

  // 0 = Sunday … 6 = Saturday, for the local civil date.
  get weekday() { return (this.jdn + 1) % 7; }

  get utc() { return this.cached('utc', () => this.utcAt(this.h, this.min)); }

  utcAt(h, min) {
    return zonedToUtc({ y: this.y, m: this.m, d: this.d, h, min }, this.place.tz);
  }

  // First and last minute of the local birth day: bounds for "time unknown".
  get dayBounds() {
    return this.cached('bounds', () => [this.utcAt(0, 0), this.utcAt(23, 59)]);
  }

  // Age in whole years on a given civil date.
  ageOn(y, m = 7, d = 1) {
    return y - this.y - ((m < this.m || (m === this.m && d < this.d)) ? 1 : 0);
  }

  // Fractional years elapsed since birth at a UTC instant.
  yearsSince(date) {
    return (date.getTime() - this.utc.getTime()) / (365.25 * 864e5);
  }
}
