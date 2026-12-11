// App controller: form ⇄ URL state ⇄ reports ⇄ views.
//
// Two page modes (body[data-mode]): "form" shows the hero + birth form,
// "results" collapses them into the profile bar so readings start at the top.

import './systems/index.js';
import { BirthData } from './core/birth.js';
import { compatibilityReport, defaultAnchorYear, personReport, sharedTraits, yearRange } from './core/analysis.js';
import { DEFAULT_PLACE } from './core/places.js';
import { clamp } from './core/util.js';
import { $, html, mount, on } from './ui/dom.js';
import { heroWheel } from './ui/icons.js';
import { UrlState } from './ui/state.js';
import { heroSystems, personFieldset, resultsView, yearOptions } from './ui/views.js';

const form = $('#birth-form');
const results = $('#results');
const errorBox = $('#form-error');
const pairToggle = $('#pair-toggle');
const backBtn = $('#back-btn');

const YEAR_MIN = 1950;
const YEAR_MAX = 2099;
const SPANS = [3, 5, 7];
const PERSON_LABEL = { a: 'Your birth', b: 'Partner' };

const EXAMPLE = {
  a: { name: 'Aung', date: '1990-08-15', time: '14:30', place: 'yangon' },
  b: { name: 'Su', date: '1993-02-03', time: '08:10', place: 'mandalay' },
};

// View state that is not part of the form.
const view = { tab: 'signature', who: 'a', system: null, focusYear: null };
let current = null; // { reports, compat, shared, years }

// ---- Form object -----------------------------------------------------------

const fieldsetFor = (key) => $(`fieldset[data-person="${key}"]`, form);

const PersonForm = {
  FIELDS: ['name', 'date', 'time', 'place'],
  read(key) {
    const fs = fieldsetFor(key);
    return Object.fromEntries(this.FIELDS.map((f) => [f, $(`[name="${f}"]`, fs).value]));
  },
  write(key, person) {
    const fs = fieldsetFor(key);
    ['name', 'date', 'time'].forEach((f) => { $(`[name="${f}"]`, fs).value = person?.[f] || ''; });
    $('[name="place"]', fs).value = person?.place || DEFAULT_PLACE;
  },
};

const pairEnabled = () => !fieldsetFor('b').hidden;

const setPair = (enabled) => {
  fieldsetFor('b').hidden = !enabled;
  pairToggle.setAttribute('aria-pressed', String(enabled));
  pairToggle.textContent = enabled ? '− Remove partner' : '+ Add a partner to compare';
  $('[name="date"]', fieldsetFor('b')).required = enabled;
};

const anchorYear = () => Number($('#anchor-year').value);
const span = () => Number($('#year-span').value);

const setAnchor = (year) => mount($('#anchor-year'), yearOptions(clamp(year, YEAR_MIN, YEAR_MAX), YEAR_MIN, YEAR_MAX));
const setSpan = (value) => { $('#year-span').value = String(SPANS.includes(value) ? value : SPANS[0]); };

// ---- Page mode -------------------------------------------------------------

const setMode = (mode) => {
  document.body.dataset.mode = mode;
  backBtn.hidden = !(mode === 'form' && current);
};

const toTop = () => window.scrollTo({ top: 0, behavior: 'auto' });

// ---- Compute & render ------------------------------------------------------

const showError = (message) => {
  errorBox.textContent = message || '';
  errorBox.hidden = !message;
};

const persist = () => UrlState.write({
  a: PersonForm.read('a'),
  b: pairEnabled() ? PersonForm.read('b') : null,
  year: anchorYear(),
  span: span(),
  tab: view.tab,
  who: view.who,
  system: view.system,
});

const render = () => {
  if (!current) return;
  if (view.tab === 'match' && !current.compat) view.tab = 'signature';
  if (!current.reports[view.who]) view.who = 'a';
  mount(results, resultsView({ ...current, ...view }));
  results.hidden = false;
};

const parsePerson = (key) => {
  const { birth, error } = BirthData.parse(PersonForm.read(key));
  if (error) showError(`${PERSON_LABEL[key]}: ${error}`);
  return birth;
};

// Returns true when a reading was produced.
const run = () => {
  showError('');
  const a = parsePerson('a');
  if (!a) return false;
  const b = pairEnabled() ? parsePerson('b') : null;
  if (pairEnabled() && !b) return false;

  const years = yearRange(anchorYear(), span());
  if (!years.includes(view.focusYear)) view.focusYear = anchorYear();
  const reports = { a: personReport(a, years) };
  const compat = b ? compatibilityReport(a, b) : null;
  if (b) reports.b = personReport(b, years);
  current = { reports, compat, shared: b ? sharedTraits(reports.a, reports.b) : [], years };
  persist();
  render();
  return true;
};

const reveal = () => {
  if (!run()) return;
  setMode('results');
  toTop();
};

// ---- State <-> form --------------------------------------------------------

const applyState = (state) => {
  PersonForm.write('a', state.a);
  PersonForm.write('b', state.b);
  setPair(Boolean(state.b));
  const anchor = state.year || defaultAnchorYear();
  setAnchor(anchor);
  setSpan(state.span);
  Object.assign(view, { tab: state.tab, who: state.who, system: state.system, focusYear: anchor });
  if (state.a?.date && run()) setMode('results');
  else setMode('form');
};

// ---- Wiring ----------------------------------------------------------------

const ACTIONS = {
  edit() {
    setMode('form');
    toTop();
    $('[name="date"]', fieldsetFor('a')).focus({ preventScroll: true });
  },

  async share(el) {
    persist();
    const label = $('[data-share-label]', el);
    try {
      await navigator.clipboard.writeText(window.location.href);
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Copy URL';
    }
    setTimeout(() => { label.textContent = 'Share'; }, 2000);
  },
};

const boot = () => {
  mount($('#hero-art'), heroWheel());
  mount($('#hero-systems'), heroSystems());
  mount($('#people'), html`${personFieldset('a')}${personFieldset('b')}`);
  applyState(UrlState.read());

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    view.focusYear = anchorYear();
    reveal();
  });

  pairToggle.addEventListener('click', () => {
    setPair(!pairEnabled());
    if (pairEnabled()) $('[name="date"]', fieldsetFor('b')).focus();
    else view.who = 'a';
  });

  $('#example-btn').addEventListener('click', () => {
    PersonForm.write('a', EXAMPLE.a);
    PersonForm.write('b', EXAMPLE.b);
    setPair(true);
    Object.assign(view, { tab: 'signature', who: 'a', focusYear: anchorYear() });
    reveal();
  });

  backBtn.addEventListener('click', () => { setMode('results'); toTop(); });

  ['#anchor-year', '#year-span'].forEach((sel) => $(sel).addEventListener('change', () => {
    view.focusYear = anchorYear();
  }));

  on(results, 'click', '[data-tab]', (el) => {
    view.tab = el.dataset.tab;
    persist();
    render();
    toTop();
  });
  on(results, 'click', '[data-who]', (el) => { view.who = el.dataset.who; persist(); render(); });
  on(results, 'click', '[data-system]', (el) => { view.system = el.dataset.system; persist(); render(); });
  on(results, 'click', '[data-deep]', (el) => {
    Object.assign(view, { tab: 'details', system: el.dataset.deep });
    persist();
    render();
    toTop();
  });
  on(results, 'click', '[data-focus-year]', (el) => { view.focusYear = Number(el.dataset.focusYear); render(); });
  on(results, 'click', '[data-shift-year]', (el) => {
    const next = clamp(anchorYear() + Number(el.dataset.shiftYear), YEAR_MIN, YEAR_MAX);
    setAnchor(next);
    view.focusYear = next;
    run();
  });
  on(results, 'click', '[data-action]', (el) => ACTIONS[el.dataset.action]?.(el));

  // A pasted/edited share link in an open tab (replaceState never fires this).
  window.addEventListener('hashchange', () => { applyState(UrlState.read()); toTop(); });
};

boot();
