// Pure view functions: data in, html`` out. No state, no DOM access.

import { html } from './dom.js';
import { PLACES } from '../core/places.js';
import { Score, TAGS, systems } from '../core/system.js';
import { formatDate, formatYmd, round } from '../core/util.js';
import { CHART_LAYOUT, DAYS as MM_DAYS, HOUSES as MM_HOUSES, chartFor } from '../systems/mahabote.js';
import { ELEMENTS as CN_ELEMENTS, ANIMALS as CN_ANIMALS } from '../systems/chinese.js';
import { myanmar } from '../core/calendars.js';

const SYSTEM_COLOR = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)'];

const colorOf = (system) => SYSTEM_COLOR[systems().indexOf(system) % SYSTEM_COLOR.length];

const toneClass = (tone) => `tone-${tone}`;

const TONE_LEGEND = [
  { tone: 5, label: 'Excellent', range: '80–100' },
  { tone: 4, label: 'Favorable', range: '66–79' },
  { tone: 3, label: 'Mixed', range: '50–65' },
  { tone: 2, label: 'Challenging', range: '36–49' },
  { tone: 1, label: 'Difficult', range: '0–35' },
];

// ------------------------------------------------------------------ Form --

export const personFieldset = (key, title) => html`
  <fieldset class="person" data-person="${key}" ${key === 'b' ? 'hidden' : ''}>
    <legend><span class="person-dot person-${key}"></span>${title}</legend>
    <div class="field-grid">
      <label class="field">
        <span>Name <em>optional</em></span>
        <input name="name" type="text" maxlength="60" autocomplete="off" placeholder="${key === 'a' ? 'e.g. Aung Aung' : 'e.g. Su Su'}">
      </label>
      <label class="field">
        <span>Birth date</span>
        <input name="date" type="date" min="1900-01-01" max="2099-12-31" ${key === 'a' ? 'required' : ''}>
      </label>
      <label class="field">
        <span>Birth time <em>optional</em></span>
        <input name="time" type="time" step="60">
      </label>
      <label class="field">
        <span>Birthplace</span>
        <select name="place">
          ${PLACES.map((p) => html`<option value="${p.id}">${p.name}${p.country !== '—' ? `, ${p.country}` : ''}</option>`)}
        </select>
      </label>
    </div>
  </fieldset>`;

export const yearOptions = (selected, from = 1950, to = 2099) => {
  const opts = [];
  for (let y = to; y >= from; y -= 1) opts.push(html`<option value="${y}" ${y === selected ? 'selected' : ''}>${y}</option>`);
  return opts;
};

// --------------------------------------------------------------- Results --

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'years', label: 'Year Pulse' },
  { id: 'match', label: 'Compatibility', needsPair: true },
  { id: 'deep', label: 'Deep Dive' },
  { id: 'methods', label: 'How it works' },
];

const personLine = (birth) => html`
  <span class="who-name">${birth.displayName}</span>
  <span class="who-meta">${formatYmd(birth)} · ${birth.timeLabel} · ${birth.place.name}</span>`;

const tabsView = (model) => html`
  <nav class="tabs" role="tablist" aria-label="Result views">
    ${TABS.filter((t) => !t.needsPair || model.reports.b).map((t) => html`
      <button type="button" role="tab" class="tab ${model.tab === t.id ? 'is-active' : ''}" aria-selected="${model.tab === t.id}" data-tab="${t.id}">${t.label}</button>`)}
  </nav>`;

const whoSwitch = (model) => (model.reports.b ? html`
  <div class="who-switch" role="group" aria-label="Whose results">
    ${['a', 'b'].map((k) => html`
      <button type="button" class="who-btn ${model.who === k ? 'is-active' : ''}" data-who="${k}">
        <span class="person-dot person-${k}"></span>${model.reports[k].birth.displayName}
      </button>`)}
  </div>` : '');

const chip = (system) => html`<span class="sys-chip" style="--c:${colorOf(system)}" title="${system.name}">${system.glyph} ${system.name}</span>`;

const notesView = (notes) => (notes && notes.length ? html`
  <ul class="notes">${notes.map((n) => html`<li>${n}</li>`)}</ul>` : '');

// ---- Overview --------------------------------------------------------------

const profileCard = ({ system, natal }) => html`
  <article class="card profile" style="--c:${colorOf(system)}">
    <header class="card-head">
      <span class="card-glyph" aria-hidden="true">${system.glyph}</span>
      <div>
        <h3>${system.name}</h3>
        <p class="native">${system.nativeName}</p>
      </div>
    </header>
    <div class="profile-hero">
      <span class="profile-icon" aria-hidden="true">${natal.glyph}</span>
      <div>
        <p class="profile-headline">${natal.headline}</p>
        <p class="profile-sub">${natal.subtitle}</p>
      </div>
    </div>
    <p class="summary">${natal.summary}</p>
    <dl class="facts compact">
      ${natal.facts.slice(0, 4).map((f) => html`<div><dt>${f.label}</dt><dd>${f.value}${f.note ? html` <small class="note-flag">${f.note}</small>` : ''}</dd></div>`)}
    </dl>
    <div class="tag-row">${[...new Set(natal.tags)].map((t) => html`<span class="tag">${TAGS[t]}</span>`)}</div>
    ${notesView(natal.notes)}
    <button type="button" class="link-btn" data-deep="${system.id}">Full ${system.name} reading →</button>
  </article>`;

const traitsView = (traits) => {
  const shared = traits.filter((t) => t.count >= 2);
  const single = traits.filter((t) => t.count < 2);
  const total = systems().length;
  return html`
    <section class="panel traits">
      <div class="section-head">
        <h2>Where the traditions agree</h2>
        <p>Each system tags your chart with traits. These are the ones independent traditions arrived at separately.</p>
      </div>
      ${shared.length ? html`
        <ol class="trait-list">
          ${shared.map((t) => html`
            <li class="trait">
              <div class="trait-name"><strong>${t.label}</strong><span>${t.count} of ${total} systems</span></div>
              <div class="trait-meter" role="img" aria-label="${t.count} of ${total} systems">
                ${Array.from({ length: total }, (_, i) => html`<span class="pip ${i < t.count ? 'on' : ''}"></span>`)}
              </div>
              <div class="trait-by">${t.systems.map(chip)}</div>
            </li>`)}
        </ol>` : html`<p class="muted">No trait is shared by two systems — your chart reads very differently in each tradition.</p>`}
      ${single.length ? html`<p class="muted single">Also mentioned once: ${single.map((t) => t.label).join(', ')}.</p>` : ''}
    </section>`;
};

const overviewView = (report) => html`
  <section class="grid profiles">${report.profiles.map(profileCard)}</section>
  ${traitsView(report.traits)}`;

// ---- Year pulse ------------------------------------------------------------

const legend = () => html`
  <ul class="legend" aria-label="Score colours">
    ${TONE_LEGEND.map((l) => html`<li><span class="swatch ${toneClass(l.tone)}"></span>${l.label} <small>${l.range}</small></li>`)}
  </ul>`;

const yearTiles = (pulse, focus) => html`
  <div class="year-tiles">
    ${pulse.map(({ year, consensus }) => html`
      <button type="button" class="year-tile ${year === focus ? 'is-active' : ''}" data-focus-year="${year}">
        <span class="yt-year">${year}</span>
        <span class="yt-score">${consensus.score}</span>
        <span class="yt-label ${toneClass(consensus.tone)}">${consensus.label}</span>
        <span class="yt-agree">${consensus.agreement}</span>
      </button>`)}
  </div>`;

const pulseGrid = (pulse, focus) => {
  const list = systems().filter((s) => pulse[0].cells.some((c) => c.system === s));
  const cellFor = (row, sys) => row.cells.find((c) => c.system === sys);
  return html`
    <div class="table-wrap">
      <table class="heat">
        <caption class="sr-only">Favourability score per system and year</caption>
        <thead>
          <tr>
            <th scope="col">System</th>
            ${pulse.map(({ year }) => html`<th scope="col" class="${year === focus ? 'is-focus' : ''}">${year}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${list.map((sys) => html`
            <tr>
              <th scope="row"><span class="row-sys" style="--c:${colorOf(sys)}">${sys.glyph} ${sys.name}</span><small>${sys.yearBasis}</small></th>
              ${pulse.map((row) => {
                const { result } = cellFor(row, sys);
                return html`
                  <td>
                    <button type="button" class="cell ${toneClass(result.tone)} ${row.year === focus ? 'is-focus' : ''}" data-focus-year="${row.year}"
                      title="${sys.name} ${row.year}: ${result.score} — ${result.label}. ${result.highlights[0] || ''}">
                      <span class="cell-score">${result.score}</span>
                      <span class="cell-label">${result.label}</span>
                      <span class="cell-head">${result.headline}</span>
                    </button>
                  </td>`;
              })}
            </tr>`)}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">All systems<small>average · agreement</small></th>
            ${pulse.map(({ year, consensus }) => html`
              <td><div class="cell total ${toneClass(consensus.tone)}">
                <span class="cell-score">${consensus.score}</span>
                <span class="cell-label">${consensus.label}</span>
                <span class="cell-head">± ${consensus.spread}</span>
              </div></td>`)}
          </tr>
        </tfoot>
      </table>
    </div>`;
};

const focusPanel = (pulse, focus) => {
  const row = pulse.find((r) => r.year === focus) || pulse[pulse.length - 1];
  const best = [...row.cells].sort((a, b) => b.result.score - a.result.score);
  return html`
    <section class="panel focus">
      <div class="section-head">
        <h2>${row.year} in focus</h2>
        <p>Most upbeat: <strong>${best[0].system.name}</strong> (${best[0].result.score}). Most cautious: <strong>${best[best.length - 1].system.name}</strong> (${best[best.length - 1].result.score}). ${row.consensus.agreement}.</p>
      </div>
      <div class="grid focus-grid">
        ${row.cells.map(({ system, result }) => html`
          <article class="card focus-card" style="--c:${colorOf(system)}">
            <header class="focus-head">
              <span>${system.glyph} ${system.name}</span>
              <span class="score-pill ${toneClass(result.tone)}">${result.score} · ${result.label}</span>
            </header>
            <p class="focus-title">${result.headline} ${result.caption ? html`<small>${result.caption}</small>` : ''}</p>
            <ul class="highlights">${result.highlights.map((h) => html`<li>${h}</li>`)}</ul>
            ${result.details.length ? html`<dl class="facts compact">${result.details.map((d) => html`<div><dt>${d.label}</dt><dd>${d.value}</dd></div>`)}</dl>` : ''}
          </article>`)}
      </div>
    </section>`;
};

const pulseView = (report, focus) => html`
  <section class="panel">
    <div class="section-head">
      <h2>Year Pulse</h2>
      <p>The same years read by every tradition. Each system starts its year differently — Myanmar at Thingyan, Chinese at Lunar New Year, the others on January 1.</p>
    </div>
    ${yearTiles(report.pulse, focus)}
    ${pulseGrid(report.pulse, focus)}
    ${legend()}
  </section>
  ${focusPanel(report.pulse, focus)}`;

// ---- Compatibility ---------------------------------------------------------

const factorRow = (f) => html`
  <div class="factor">
    <dt>${f.label}</dt>
    <dd>
      <span>${f.value}</span>
      ${f.max ? html`<span class="factor-score">${round(f.score, 1)} / ${f.max}</span>` : ''}
      ${Number.isFinite(f.delta) ? html`<span class="factor-score">${f.delta > 0 ? '+' : ''}${f.delta}</span>` : ''}
    </dd>
  </div>`;

const compatView = (compat, reportA, reportB, shared) => html`
  <section class="panel match-hero">
    <div class="match-people">
      <span class="match-person"><span class="person-dot person-a"></span>${reportA.birth.displayName}</span>
      <span class="match-x">×</span>
      <span class="match-person"><span class="person-dot person-b"></span>${reportB.birth.displayName}</span>
    </div>
    <div class="hero-number">
      <span class="hero-score">${compat.consensus.score}</span>
      <span class="hero-of">/100</span>
    </div>
    <p class="hero-label ${toneClass(compat.consensus.tone)}">${compat.consensus.label}</p>
    <p class="muted">${compat.consensus.agreement} across ${compat.rows.length} traditions (spread ± ${compat.consensus.spread}).</p>
    ${shared.length ? html`<p class="shared">Shared traits: ${shared.map((t) => html`<span class="tag">${t}</span>`)}</p>` : ''}
  </section>
  <section class="panel">
    <div class="section-head"><h2>Score by tradition</h2><p>The dashed line marks 50 — the neutral point.</p></div>
    <ul class="bars">
      ${compat.rows.map(({ system, result }) => html`
        <li class="bar-row" title="${system.name}: ${result.score} — ${result.label}">
          <span class="bar-name">${system.glyph} ${system.name}</span>
          <span class="bar-track"><span class="bar-fill ${toneClass(result.tone)}" style="width:${result.score}%"></span><span class="bar-mid"></span></span>
          <span class="bar-value"><strong>${result.score}</strong> ${result.label}</span>
          <span class="bar-head">${result.headline}</span>
        </li>`)}
    </ul>
    ${legend()}
  </section>
  <section class="grid match-grid">
    ${compat.rows.map(({ system, result }) => html`
      <article class="card" style="--c:${colorOf(system)}">
        <header class="focus-head">
          <span>${system.glyph} ${system.name}</span>
          <span class="score-pill ${toneClass(result.tone)}">${result.score} · ${result.label}</span>
        </header>
        <p class="focus-title">${result.headline}</p>
        <dl class="factors">${result.factors.map(factorRow)}</dl>
        ${notesView(result.notes)}
      </article>`)}
  </section>`;

// ---- Deep dive -------------------------------------------------------------

const mahaboteChart = (me, highlightWeekdayNo, title) => {
  const chart = chartFor(me);
  const label = (ids) => ids.map((id) => MM_DAYS.find((d) => d.id === id)).map((d) => d.dayMy).join(' / ');
  return html`
    <figure class="mm-chart">
      <figcaption>${title}</figcaption>
      <div class="mm-grid">
        ${CHART_LAYOUT.flat().map((id) => {
          if (!id) return html`<div class="mm-empty"></div>`;
          const cell = chart[id];
          const mine = cell.weekdayNo === highlightWeekdayNo;
          return html`
            <div class="mm-house ${mine ? 'is-mine' : ''} ${toneClass(Score.tone(cell.house.score))}">
              <span class="mm-name">${cell.house.my}</span>
              <span class="mm-en">${cell.house.name}</span>
              <span class="mm-day">${label(cell.dayIds)}</span>
            </div>`;
        })}
      </div>
    </figure>`;
};

const DEEP_WIDGETS = {
  mahabote: (natal, report, anchor) => {
    const age = report.birth.ageOn(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
    return html`
      <div class="mm-charts">
        ${mahaboteChart(natal.me, natal.day.weekdayNo, `Birth chart · ME ${natal.me}`)}
        ${mahaboteChart(myanmar.eraForGregorian(anchor), natal.day.weekdayNo, `Year chart · ME ${myanmar.eraForGregorian(anchor)} (${anchor})`)}
      </div>
      <p class="muted">Your weekday is outlined. Houses are tinted by tradition: Adipati, Yaza, Thike and Atun are auspicious; Binga, Puti and Marana are testing.</p>
      <h4>Graha periods (simplified)</h4>
      <ol class="timeline">
        ${natal.timeline.filter((p) => p.from < 100).map((p) => html`
          <li class="${age >= p.from && age < p.to ? 'is-now' : ''}"><strong>${p.planet.planet} ${p.planet.planetMy}</strong><span>age ${p.from}–${p.to} · ${p.planet.years} yrs</span></li>`)}
      </ol>`;
  },

  chinese: (natal) => html`
    <div class="table-wrap">
      <table class="pillars">
        <thead><tr><th></th>${natal.pillars.map(([name]) => html`<th>${name}</th>`)}</tr></thead>
        <tbody>
          <tr><th>Stem</th>${natal.pillars.map(([, p]) => html`<td><span class="han">${p.stem.han}</span><small>${p.stem.pinyin} · ${p.stem.yang ? 'Yang' : 'Yin'} ${CN_ELEMENTS[p.stem.element].name}</small></td>`)}</tr>
          <tr><th>Branch</th>${natal.pillars.map(([, p]) => html`<td><span class="han">${p.branch.han}</span><small>${CN_ANIMALS[p.branch.animal].name} · ${CN_ELEMENTS[p.branch.element].name}</small></td>`)}</tr>
        </tbody>
      </table>
    </div>
    <h4>Element balance</h4>
    <ul class="mini-bars">
      ${Object.entries(natal.counts).map(([el, n]) => html`
        <li><span>${CN_ELEMENTS[el].han} ${CN_ELEMENTS[el].name}</span><span class="mini-track"><span style="width:${(n / 8) * 100}%"></span></span><span>${n}</span></li>`)}
    </ul>`,

  vedic: (natal) => {
    const now = Date.now();
    return html`
      <h4>Vimshottari Mahadasha</h4>
      <ol class="timeline">
        ${natal.timeline.map((p) => html`
          <li class="${now >= p.start && now < p.end ? 'is-now' : ''}"><strong>${p.lord.name}</strong><span>${formatDate(new Date(p.start))} – ${formatDate(new Date(p.end))}</span></li>`)}
      </ol>
      <h4>Antardashas of ${natal.currentDasha.md.lord.name}</h4>
      <ol class="timeline small">
        ${natal.antardashas.map((p) => html`
          <li class="${now >= p.start && now < p.end ? 'is-now' : ''}"><strong>${p.lord.name}</strong><span>${formatDate(new Date(p.start))} – ${formatDate(new Date(p.end))}</span></li>`)}
      </ol>`;
  },
};

const deepView = (report, systemId, anchor) => {
  const profile = report.profiles.find((p) => p.system.id === systemId) || report.profiles[0];
  const { system, natal } = profile;
  const widget = DEEP_WIDGETS[system.id];
  return html`
    <div class="sys-pills" role="tablist" aria-label="Systems">
      ${report.profiles.map((p) => html`
        <button type="button" class="sys-pill ${p.system === system ? 'is-active' : ''}" style="--c:${colorOf(p.system)}" data-system="${p.system.id}">${p.system.glyph} ${p.system.name}</button>`)}
    </div>
    <section class="panel deep" style="--c:${colorOf(system)}">
      <header class="deep-head">
        <span class="deep-icon" aria-hidden="true">${natal.glyph}</span>
        <div>
          <p class="eyebrow">${system.name} · ${system.nativeName}</p>
          <h2>${natal.headline}</h2>
          <p class="profile-sub">${natal.subtitle}</p>
        </div>
      </header>
      <p class="summary">${natal.summary}</p>
      ${notesView(natal.notes)}
      <div class="deep-body">
        <dl class="facts">${natal.facts.map((f) => html`<div><dt>${f.label}</dt><dd>${f.value}${f.note ? html` <small class="note-flag">${f.note}</small>` : ''}</dd></div>`)}</dl>
        ${widget ? html`<div class="deep-widget">${widget(natal, report, anchor)}</div>` : ''}
      </div>
    </section>`;
};

// ---- Methods ---------------------------------------------------------------

const methodsView = () => html`
  <section class="panel">
    <div class="section-head">
      <h2>How each system is calculated</h2>
      <p>Everything runs in your browser — nothing is sent or stored. Planetary positions come from the open-source astronomy-engine library (accurate to well under a degree). Scores are this app's heuristic translation of each tradition's good/bad indications to a 0–100 scale so they can be compared side by side.</p>
    </div>
    <div class="grid methods">
      ${systems().map((s) => html`
        <article class="card" style="--c:${colorOf(s)}">
          <header class="focus-head"><span>${s.glyph} ${s.name}</span><span class="muted">${s.nativeName}</span></header>
          <p>${s.blurb}</p>
          <ul class="highlights">${(s.method || []).map((m) => html`<li>${m}</li>`)}</ul>
        </article>`)}
    </div>
    <p class="muted disclaimer">Astrology is a cultural tradition, not a science. Use these readings for reflection, conversation and fun — not for medical, financial or legal decisions.</p>
  </section>`;

// ---- Root ------------------------------------------------------------------

export const resultsView = (model) => {
  const report = model.reports[model.who] || model.reports.a;
  const body = {
    overview: () => overviewView(report),
    years: () => pulseView(report, model.focusYear),
    match: () => (model.compat ? compatView(model.compat, model.reports.a, model.reports.b, model.shared) : overviewView(report)),
    deep: () => deepView(report, model.system, model.focusYear),
    methods: () => methodsView(),
  }[model.tab] || (() => overviewView(report));
  const showWho = ['overview', 'years', 'deep'].includes(model.tab);
  return html`
    <div class="results-head">
      <div class="who">${model.tab === 'match' && model.reports.b
        ? html`<span class="who-name">${model.reports.a.birth.displayName} × ${model.reports.b.birth.displayName}</span>`
        : personLine(report.birth)}</div>
      <div class="results-actions">
        ${showWho ? whoSwitch(model) : ''}
        <button type="button" class="ghost-btn" data-action="share">Copy share link</button>
      </div>
    </div>
    ${tabsView(model)}
    <div class="tab-body" role="tabpanel">${body()}</div>`;
};

export { MM_HOUSES };
