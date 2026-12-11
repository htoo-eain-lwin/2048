// Calendar math that more than one system relies on.
//   Myanmar: Thingyan / New Year day (Dr. Yan Naing Aye's algorithm).
//   Chinese: Lunar New Year dates 1900–2100 + sexagenary (stem/branch) cycle.

import { jdnFromYmd, mod } from './util.js';

// ---------------------------------------------------------------- Myanmar --

const SOLAR_YEAR = 1577917828 / 4320000; // 365.2587565 days
const MYANMAR_EPOCH = 1954168.050623; // Julian date at the start of 0 ME
const MYANMAR_ERA_OFFSET = 638; // ME = Gregorian year − 638 after Thingyan

export const myanmar = {
  // Atat time (moment the Sun "enters" the new year), Julian date, local time.
  atatTime: (me) => SOLAR_YEAR * me + MYANMAR_EPOCH,

  // Julian Day Number of Myanmar New Year Day (the day after Atat day).
  newYearJdn: (me) => Math.round(myanmar.atatTime(me)) + 1,

  // Myanmar Era year that begins in the given Gregorian year.
  eraForGregorian: (year) => year - MYANMAR_ERA_OFFSET,

  // Myanmar Era year in force on a civil date.
  eraOn: (y, m, d) => {
    const me = y - MYANMAR_ERA_OFFSET;
    return jdnFromYmd(y, m, d) >= myanmar.newYearJdn(me) ? me : me - 1;
  },
};

// ---------------------------------------------------------------- Chinese --

// Lunar New Year, encoded as days after Jan 21 ('A' = Jan 21) for 1900..2100.
// Generated from the lunar-javascript reference library, spot-checked against
// published dates (e.g. 1985-02-20, 2024-02-10, 2026-02-17, 2034-02-19).
const CNY_FIRST_YEAR = 1900;
const CNY_TABLE = 'K^SI[OEXMBUJ]QFYNCVL_SH[PDXMCUJ\\QFYODVK^SGZPEXMBUI\\QGYNDWK]SHZPEXMATJ\\QGZNCVK]RH[PEXM_TI\\QGZOCUK^RH[PDWLBTI]RFYNCUK^SH[PEWLBUI\\QFXNCVK^SHZODWLBUJ\\QFYMCVL^SHZODWMATI\\PFYNCVK^RGZPDWMBTI\\QFYNDUJ]RGZPEWLAT';

export const SUPPORTED_YEARS = { min: CNY_FIRST_YEAR, max: CNY_FIRST_YEAR + CNY_TABLE.length - 1 };

export const STEMS = [
  { id: 'jia', han: '甲', pinyin: 'Jiǎ', element: 'wood', yang: true },
  { id: 'yi', han: '乙', pinyin: 'Yǐ', element: 'wood', yang: false },
  { id: 'bing', han: '丙', pinyin: 'Bǐng', element: 'fire', yang: true },
  { id: 'ding', han: '丁', pinyin: 'Dīng', element: 'fire', yang: false },
  { id: 'wu', han: '戊', pinyin: 'Wù', element: 'earth', yang: true },
  { id: 'ji', han: '己', pinyin: 'Jǐ', element: 'earth', yang: false },
  { id: 'geng', han: '庚', pinyin: 'Gēng', element: 'metal', yang: true },
  { id: 'xin', han: '辛', pinyin: 'Xīn', element: 'metal', yang: false },
  { id: 'ren', han: '壬', pinyin: 'Rén', element: 'water', yang: true },
  { id: 'gui', han: '癸', pinyin: 'Guǐ', element: 'water', yang: false },
];

export const BRANCHES = [
  { id: 'zi', han: '子', animal: 'rat', element: 'water', hours: '23–01' },
  { id: 'chou', han: '丑', animal: 'ox', element: 'earth', hours: '01–03' },
  { id: 'yin', han: '寅', animal: 'tiger', element: 'wood', hours: '03–05' },
  { id: 'mao', han: '卯', animal: 'rabbit', element: 'wood', hours: '05–07' },
  { id: 'chen', han: '辰', animal: 'dragon', element: 'earth', hours: '07–09' },
  { id: 'si', han: '巳', animal: 'snake', element: 'fire', hours: '09–11' },
  { id: 'wu', han: '午', animal: 'horse', element: 'fire', hours: '11–13' },
  { id: 'wei', han: '未', animal: 'goat', element: 'earth', hours: '13–15' },
  { id: 'shen', han: '申', animal: 'monkey', element: 'metal', hours: '15–17' },
  { id: 'you', han: '酉', animal: 'rooster', element: 'metal', hours: '17–19' },
  { id: 'xu', han: '戌', animal: 'dog', element: 'earth', hours: '19–21' },
  { id: 'hai', han: '亥', animal: 'pig', element: 'water', hours: '21–23' },
];

// A stem/branch pair from a 0..59 cycle index (0 = 甲子).
export const pillar = (index) => {
  const i = mod(index, 60);
  return { index: i, stem: STEMS[i % 10], branch: BRANCHES[i % 12] };
};

// Pair (stemIndex, branchIndex) -> pillar. Valid only when parities match.
export const pillarOf = (stem, branch) => pillar((6 * stem - 5 * branch + 60) % 60);

export const chinese = {
  newYearJdn: (year) => {
    const offset = CNY_TABLE.charCodeAt(year - CNY_FIRST_YEAR) - 65;
    if (Number.isNaN(offset)) throw new RangeError(`Lunar New Year unknown for ${year}`);
    return jdnFromYmd(year, 1, 21) + offset;
  },

  // The lunar year (named by the Gregorian year it starts in) for a civil date.
  lunarYearOn: (y, m, d) => (jdnFromYmd(y, m, d) >= chinese.newYearJdn(y) ? y : y - 1),

  // Year pillar of a lunar year: 1984 = 甲子.
  yearPillar: (lunarYear) => pillar(lunarYear - 1984),

  // Day pillar of a civil date: JDN + 49 ≡ cycle index (2000-01-01 = 戊午).
  dayPillar: (jdn) => pillar(jdn + 49),
};
