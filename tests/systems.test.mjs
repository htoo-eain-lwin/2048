// Run with: node --test tests/
// Fixtures were produced by independent reference libraries
// (lunar-javascript for BaZi / Lunar New Year, mycal for Mahabote) and by
// published calendar dates, so these tests pin the app to known-good output.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.Astronomy = require('../assets/vendor/astronomy.browser.min.js');

const { BirthData, zonedToUtc } = await import('../assets/js/core/birth.js');
const { chinese, myanmar } = await import('../assets/js/core/calendars.js');
const { ascendant } = await import('../assets/js/core/astro.js');
const { formatJdn, reduceDigits } = await import('../assets/js/core/util.js');
const { systemById } = await import('../assets/js/systems/index.js');
const { compatibilityReport, defaultAnchorYear, personReport, yearRange } = await import('../assets/js/core/analysis.js');
const { UrlState } = await import('../assets/js/ui/state.js');

const birth = (date, time = '', place = 'yangon', name = '') => {
  const { birth: b, error } = BirthData.parse({ date, time, place, name });
  if (error) throw new Error(error);
  return b;
};

test('BirthData converts local wall time to UTC with historical offsets', () => {
  assert.equal(zonedToUtc({ y: 1990, m: 8, d: 15, h: 14, min: 30 }, 'Asia/Yangon').toISOString(), '1990-08-15T08:00:00.000Z');
  assert.equal(zonedToUtc({ y: 2020, m: 7, d: 1, h: 12, min: 0 }, 'America/New_York').toISOString(), '2020-07-01T16:00:00.000Z');
  assert.equal(zonedToUtc({ y: 2020, m: 1, d: 1, h: 12, min: 0 }, 'America/New_York').toISOString(), '2020-01-01T17:00:00.000Z');
});

test('BirthData validates input', () => {
  assert.match(BirthData.parse({ date: '' }).error, /birth date/);
  assert.match(BirthData.parse({ date: '2023-02-30' }).error, /does not exist/);
  assert.match(BirthData.parse({ date: '1899-12-31' }).error, /between/);
  assert.match(BirthData.parse({ date: '2000-01-01', time: '25:00' }).error, /14:30/);
  assert.equal(birth('2000-01-01').weekday, 6); // Saturday
});

test('Lunar New Year table matches published dates', () => {
  const expected = { 1900: 'Jan 31, 1900', 1985: 'Feb 20, 1985', 2000: 'Feb 5, 2000', 2024: 'Feb 10, 2024', 2025: 'Jan 29, 2025', 2026: 'Feb 17, 2026', 2027: 'Feb 6, 2027', 2034: 'Feb 19, 2034', 2100: 'Feb 9, 2100' };
  Object.entries(expected).forEach(([year, date]) => assert.equal(formatJdn(chinese.newYearJdn(Number(year))), date, year));
});

test('Myanmar New Year Day (Thingyan) and era', () => {
  [2023, 2024, 2025, 2026, 2027].forEach((y) => assert.equal(formatJdn(myanmar.newYearJdn(y - 638)), `Apr 17, ${y}`));
  assert.equal(myanmar.eraOn(2026, 4, 16), 1387);
  assert.equal(myanmar.eraOn(2026, 4, 17), 1388);
});

test('Mahabote houses match the mycal reference', () => {
  const NAMES = { binga: 'ဘင်္ဂ', atun: 'အထွန်း', yaza: 'ရာဇာ', adipati: 'အဓိပတိ', marana: 'မရဏ', thike: 'သိုက်', puti: 'ပုတိ' };
  const fixtures = [['1990-08-15', 'မရဏ', 1352], ['1988-01-03', 'မရဏ', 1349], ['1995-11-30', 'အထွန်း', 1357], ['2001-06-09', 'သိုက်', 1363], ['1965-03-21', 'ရာဇာ', 1326], ['2010-10-10', 'ပုတိ', 1372], ['1978-07-04', 'ဘင်္ဂ', 1340]];
  const mahabote = systemById('mahabote');
  fixtures.forEach(([date, house, me]) => {
    const natal = mahabote.chart(birth(date, '09:00'));
    assert.equal(natal.me, me, date);
    assert.equal(NAMES[natal.house.id], house, date);
  });
});

test('Wednesday afternoon births are Rahu', () => {
  const mahabote = systemById('mahabote');
  assert.equal(mahabote.chart(birth('1990-08-15', '11:59')).day.id, 'mercury');
  assert.equal(mahabote.chart(birth('1990-08-15', '12:00')).day.id, 'rahu');
  assert.ok(mahabote.chart(birth('1990-08-15')).notes.some((n) => n.includes('Rahu')));
});

test('BaZi Four Pillars match lunar-javascript', () => {
  const fixtures = [
    ['1985-02-04', '12:00', '乙丑 戊寅 甲戌 庚午'],
    ['1985-02-04', '08:00', '乙丑 戊寅 甲戌 戊辰'],
    ['2000-01-01', '23:30', '己卯 丙子 戊午 甲子'],
    ['2024-02-10', '00:15', '甲辰 丙寅 甲辰 甲子'],
    ['1912-06-30', '06:05', '壬子 丙午 丁丑 癸卯'],
    ['2033-12-22', '19:45', '癸丑 甲子 丁未 庚戌'],
    ['2069-09-07', '03:51', '己丑 壬申 庚午 戊寅'],
  ];
  const cn = systemById('chinese');
  fixtures.forEach(([date, time, expected]) => {
    const pillars = cn.chart(birth(date, time, 'beijing')).pillars.map(([, p]) => p.stem.han + p.branch.han).join(' ');
    assert.equal(pillars, expected, `${date} ${time}`);
  });
});

test('Zodiac animal follows Lunar New Year, not January 1', () => {
  const cn = systemById('chinese');
  assert.equal(cn.chart(birth('2001-01-20')).animal.id, 'dragon');
  assert.equal(cn.chart(birth('2001-01-25')).animal.id, 'snake');
});

test('Ascendant formula agrees with known geometry', () => {
  // 0° Aries culminating at the equator puts 0° Cancer on the ascendant.
  const date = new Date('2000-03-20T12:00:00Z');
  const lst = globalThis.Astronomy.SiderealTime(date) * 15;
  const asc = ascendant(date, 0, -lst);
  assert.ok(Math.abs(asc - 90) < 0.01, `got ${asc}`);
});

test('Western natal positions', () => {
  const west = systemById('western').chart(birth('1990-08-15', '14:30'));
  assert.equal(west.sun.id, 'leo');
  assert.equal(west.moon.id, 'gemini');
  assert.ok(west.asc !== null);
  assert.ok(systemById('western').chart(birth('1990-08-15')).asc === null);
});

test('Vedic Guna Milan stays within 0–36 and flags Nadi dosha', () => {
  const vedic = systemById('vedic');
  const a = birth('1990-08-15', '14:30');
  const same = vedic.compare(a, birth('1990-08-15', '14:30', 'yangon', 'Twin'));
  assert.equal(same.factors.find((f) => f.label.startsWith('Nadi')).score, 0);
  const other = vedic.compare(a, birth('1993-02-03', '08:10', 'mandalay'));
  const total = other.factors.reduce((s, f) => s + f.score, 0);
  assert.ok(total >= 0 && total <= 36);
  assert.equal(other.score, Math.round((total / 36) * 100));
});

test('Vimshottari dasha periods tile 120 years', () => {
  const natal = systemById('vedic').chart(birth('1990-08-15', '14:30'));
  const first9 = natal.timeline.slice(0, 9);
  const years = (first9[8].end - first9[0].start) / (365.25 * 864e5);
  assert.ok(Math.abs(years - 120) < 1e-6);
  assert.ok(natal.timeline[0].start <= natal.timeline[0].end);
});

test('Numerology keeps master numbers', () => {
  assert.equal(reduceDigits(29, [11, 22, 33]), 11);
  assert.equal(systemById('numerology').chart(birth('1990-08-15')).lp, 6);
});

test('Reports cover every system and year', () => {
  assert.equal(defaultAnchorYear(new Date('2026-12-11')), 2027);
  assert.equal(defaultAnchorYear(new Date('2027-01-05')), 2027);
  assert.deepEqual(yearRange(2027), [2025, 2026, 2027]);
  const report = personReport(birth('1990-08-15', '14:30'), yearRange(2027));
  assert.equal(report.profiles.length, 5);
  report.pulse.forEach((row) => {
    assert.equal(row.cells.length, 5);
    row.cells.forEach((c) => assert.ok(c.result.score >= 0 && c.result.score <= 100));
  });
  const compat = compatibilityReport(birth('1990-08-15', '14:30'), birth('1993-02-03', '08:10'));
  assert.equal(compat.rows.length, 5);
});

test('URL state round-trips', () => {
  let written = '';
  globalThis.history = { replaceState: (_s, _t, url) => { written = url; } };
  globalThis.location = { pathname: '/', hash: '' };
  UrlState.write({ a: { date: '1990-08-15', time: '14:30', place: 'yangon', name: 'Aung' }, year: 2027, span: 3, tab: 'years', who: 'a' });
  const state = UrlState.read(written);
  assert.equal(state.a.name, 'Aung');
  assert.equal(state.a.time, '14:30');
  assert.equal(state.year, 2027);
  assert.equal(state.tab, 'years');
  assert.equal(state.b, null);
});
