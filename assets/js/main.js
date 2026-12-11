// App controller: form ⇄ URL state ⇄ reports ⇄ views.

import './systems/index.js';
import { BirthData } from './core/birth.js';
import { compatibilityReport, defaultAnchorYear, personReport, sharedTraits, yearRange } from './core/analysis.js';
import { DEFAULT_PLACE } from './core/places.js';
import { $, $$, html, mount, on } from './ui/dom.js';
import { UrlState } from './ui/state.js';
import { personFieldset, resultsView, yearOptions } from './ui/views.js';

const form = $('#birth-form');
const results = $('#results');
const errorBox = $('#form-error');
const pairToggle = $('#pair-toggle');

const EXAMPLE = {
  a: { name: 'Aung', date: '1990-08-15', time: '14:30', place: 'yangon' },
  b: { name: 'Su', date: '1993-02-03', time: '08:10', place: 'mandalay' },
};

// View state that is not part of the form.
const view = { tab: 'overview', who: 'a', system: null, focusYear: null };
let current = null; // { reports, compat, shared, years }

// ---- Form object -----------------------------------------------------------

const fieldsetFor = (key) => $(`fieldset[data-person="${key}"]`, form);

const PersonForm = {
  read(key) {
    const fs = fieldsetFor(key);
    return Object.fromEntries(['name', 'date', 'time', 'place'].map((f) => [f, $(`[name="${f}"]`, fs).value]));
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
  pairToggle.textContent = enabled ? '− Remove second person' : '+ Compare with someone';
  $('[name="date"]', fieldsetFor('b')).required = enabled;
};

const anchorYear = () => Number($('#anchor-year').value);
const span = () => Number($('#year-span').value);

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
  if (view.tab === 'match' && !current.compat) view.tab = 'overview';
  if (!current.reports[view.who]) view.who = 'a';
  mount(results, resultsView({ ...current, ...view }));
  results.hidden = false;
};

const run = ({ scroll = false } = {}) => {
  const a = BirthData.parse(PersonForm.read('a'));
  if (a.error) return showError(`Person 1: ${a.error}`);
  const b = pairEnabled() ? BirthData.parse(PersonForm.read('b')) : null;
  if (b?.error) return showError(`Person 2: ${b.error}`);
  showError('');

  const years = yearRange(anchorYear(), span());
  if (!years.includes(view.focusYear)) view.focusYear = anchorYear();
  const reports = { a: personReport(a.birth, years) };
  let compat = null;
  let shared = [];
  if (b) {
    reports.b = personReport(b.birth, years);
    compat = compatibilityReport(a.birth, b.birth);
    shared = sharedTraits(reports.a, reports.b);
  }
  current = { reports, compat, shared, years };
  persist();
  render();
  if (scroll) results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return null;
};

// ---- Wiring ----------------------------------------------------------------

const boot = () => {
  mount($('#people'), html`${personFieldset('a', 'Person 1')}${personFieldset('b', 'Person 2')}`);
  const state = UrlState.read();
  const anchor = state.year || defaultAnchorYear();
  mount($('#anchor-year'), yearOptions(anchor));
  $('#year-span').value = String([3, 5, 7].includes(state.span) ? state.span : 3);
  Object.assign(view, { tab: state.tab, who: state.who, system: state.system, focusYear: anchor });

  PersonForm.write('a', state.a);
  PersonForm.write('b', state.b);
  setPair(Boolean(state.b));
  if (state.a?.date) run();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (view.tab === 'methods') view.tab = 'overview';
    view.focusYear = anchorYear();
    run({ scroll: true });
  });

  pairToggle.addEventListener('click', () => {
    setPair(!pairEnabled());
    if (pairEnabled()) $('[name="date"]', fieldsetFor('b')).focus();
    else if (current) { view.who = 'a'; run(); }
  });

  $('#example-btn').addEventListener('click', () => {
    PersonForm.write('a', EXAMPLE.a);
    PersonForm.write('b', EXAMPLE.b);
    setPair(true);
    view.tab = 'overview';
    view.focusYear = anchorYear();
    run({ scroll: true });
  });

  ['#anchor-year', '#year-span'].forEach((sel) => $(sel).addEventListener('change', () => {
    view.focusYear = anchorYear();
    if (current) run();
  }));

  on(results, 'click', '[data-tab]', (el) => { view.tab = el.dataset.tab; persist(); render(); });
  on(results, 'click', '[data-who]', (el) => { view.who = el.dataset.who; persist(); render(); });
  on(results, 'click', '[data-system]', (el) => { view.system = el.dataset.system; persist(); render(); });
  on(results, 'click', '[data-deep]', (el) => {
    Object.assign(view, { tab: 'deep', system: el.dataset.deep });
    persist();
    render();
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  on(results, 'click', '[data-focus-year]', (el) => { view.focusYear = Number(el.dataset.focusYear); render(); });
  on(results, 'click', '[data-action="share"]', async (el) => {
    persist();
    try {
      await navigator.clipboard.writeText(window.location.href);
      el.textContent = 'Link copied ✓';
    } catch {
      el.textContent = 'Copy the address bar URL';
    }
    setTimeout(() => { el.textContent = 'Copy share link'; }, 2200);
  });

  // A pasted/edited share link in an open tab (replaceState never fires this).
  window.addEventListener('hashchange', () => {
    const next = UrlState.read();
    PersonForm.write('a', next.a);
    PersonForm.write('b', next.b);
    setPair(Boolean(next.b));
    if (next.year) mount($('#anchor-year'), yearOptions(next.year));
    $('#year-span').value = String([3, 5, 7].includes(next.span) ? next.span : 3);
    Object.assign(view, { tab: next.tab, who: next.who, system: next.system, focusYear: next.year || anchorYear() });
    if (next.a?.date) run();
  });

  $$('[data-theme-toggle]').forEach((btn) => btn.addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
  }));
};

boot();
