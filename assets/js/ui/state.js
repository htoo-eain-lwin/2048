// URL-hash state: the whole app state lives in the link, so results can be
// shared or bookmarked without accounts or a database.
//   #a=1990-08-15|14:30|yangon|Aung&b=...&y=2027&s=3&tab=years&who=a&sys=vedic

const PERSON_KEYS = ['date', 'time', 'place', 'name'];
const TABS = ['signature', 'years', 'match', 'details'];
// Links shared before the redesign used these tab names.
const TAB_ALIASES = { overview: 'signature', deep: 'details', methods: 'details' };

const decodePerson = (value) => {
  if (!value) return null;
  const parts = value.split('|');
  return Object.fromEntries(PERSON_KEYS.map((k, i) => [k, parts[i] || '']));
};

const encodePerson = (person) => (person && person.date
  ? PERSON_KEYS.map((k) => String(person[k] || '').replace(/\|/g, ' ')).join('|').replace(/\|+$/, '')
  : null);

export const UrlState = {
  read(hash = globalThis.location?.hash || '') {
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    const tab = TAB_ALIASES[p.get('tab')] || p.get('tab');
    return {
      a: decodePerson(p.get('a')),
      b: decodePerson(p.get('b')),
      year: Number(p.get('y')) || null,
      span: Number(p.get('s')) || 3,
      tab: TABS.includes(tab) ? tab : 'signature',
      who: p.get('who') === 'b' ? 'b' : 'a',
      system: p.get('sys') || null,
    };
  },

  write(state) {
    const p = new URLSearchParams();
    const a = encodePerson(state.a);
    const b = encodePerson(state.b);
    if (a) p.set('a', a);
    if (b) p.set('b', b);
    if (state.year) p.set('y', state.year);
    if (state.span && state.span !== 3) p.set('s', state.span);
    if (state.tab && state.tab !== 'signature') p.set('tab', state.tab);
    if (state.who === 'b') p.set('who', 'b');
    if (state.system) p.set('sys', state.system);
    const hash = p.toString();
    globalThis.history?.replaceState(null, '', hash ? `#${hash}` : globalThis.location.pathname);
  },
};
