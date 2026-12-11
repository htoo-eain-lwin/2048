// Pure view functions: data in, html`` out. No state, no DOM access.
//
// Layout contract (CSS owns the rest):
//   profileBar → tabs (sticky on desktop, bottom nav on phones) → tab body
// Each tab reads the same model: { reports:{a,b?}, compat?, shared, years,
// tab, who, system, focusYear }.

import { html } from './dom.js';
import { navIcon, ring, systemIcon } from './icons.js';
import { PLACES } from '../core/places.js';
import { Score, TAGS, systems } from '../core/system.js';
import { formatDate, formatYmd, round } from '../core/util.js';
import { myanmar } from '../core/calendars.js';
import { CHART_LAYOUT, DAYS as MM_DAYS, chartFor } from '../systems/mahabote.js';
import { ANIMALS as CN_ANIMALS, ELEMENTS as CN_ELEMENTS } from '../systems/chinese.js';

const PEOPLE = ['a', 'b'];

const TONE_LEGEND = [5, 4, 3, 2, 1].map((tone) => ({ tone, label: Score.band([80, 66, 50, 36, 0][5 - tone]).label }));

const shortName = (system) => system.short || system.name;
const uniq = (list) => [...new Set(list)];
const traitsOf = (natal, n = 3) => uniq(natal.tags || []).slice(0, n).map((t) => TAGS[t] || t);
const natalOf = (report, system) => report.profiles.find((p) => p.system === system)?.natal;
const ringLabel = (score, label, prefix = '') => `${prefix}${score} out of 100, ${label}`;

// ------------------------------------------------------------- Atoms ------

const dot = (key) => html`<i class="dot dot-${key}" aria-hidden="true"></i>`;

const medallion = (glyph, size = 'lg') => html`<span class="medallion medallion-${size}" aria-hidden="true"><span>${glyph}</span></span>`;

const sysLabel = (system, size = 18) => html`<span class="sys-label" title="${system.name}">${systemIcon(system, size)}<span class="sys-name">${shortName(system)}</span></span>`;

const chips = (labels) => (labels.length ? html`<ul class="chips">${labels.map((t) => html`<li>${t}</li>`)}</ul>` : '');

const bullets = (items) => (items?.length ? html`<ul class="bullets">${items.map((i) => html`<li>${i}</li>`)}</ul>` : '');

const notesView = (notes) => (notes?.length ? html`<ul class="notes">${notes.map((n) => html`<li>${n}</li>`)}</ul>` : '');

const stats = (facts) => (facts?.length ? html`
  <dl class="stats">
    ${facts.map((f) => html`<div class="stat"><dt>${f.label}</dt><dd>${f.value}${f.note ? html`<small>${f.note}</small>` : ''}</dd></div>`)}
  </dl>` : '');

const segmented = (model) => (model.reports.b ? html`
  <div class="segmented" role="group" aria-label="Whose reading">
    ${PEOPLE.map((k) => html`
      <button type="button" class="seg ${model.who === k ? 'is-active' : ''}" aria-pressed="${model.who === k}" data-who="${k}">${dot(k)}${model.reports[k].birth.displayName}</button>`)}
  </div>` : '');

// -------------------------------------------------------------- Form -------

export const personFieldset = (key) => {
  const first = key === 'a';
  return html`
    <fieldset class="person" data-person="${key}" ${first ? '' : 'hidden'}>
      <legend>${dot(key)}${first ? 'Your birth' : 'Partner'}</legend>
      <div class="fields">
        <label class="field f-date"><span>Date</span>
          <input name="date" type="date" min="1900-01-01" max="2099-12-31" ${first ? 'required' : ''}></label>
        <label class="field f-time"><span>Time <em>optional</em></span>
          <input name="time" type="time" step="60"></label>
        <label class="field f-place"><span>Place</span>
          <select name="place">
            ${PLACES.map((p) => html`<option value="${p.id}">${p.name}${p.country !== '—' ? `, ${p.country}` : ''}</option>`)}
          </select></label>
        <label class="field f-name"><span>Name <em>optional</em></span>
          <input name="name" type="text" maxlength="60" autocomplete="off" placeholder="${first ? 'Aung' : 'Su'}"></label>
      </div>
    </fieldset>`;
};

export const yearOptions = (selected, from = 1950, to = 2099) => {
  const opts = [];
  for (let y = to; y >= from; y -= 1) opts.push(html`<option value="${y}" ${y === selected ? 'selected' : ''}>${y}</option>`);
  return opts;
};

export const heroSystems = () => systems().map((s) => html`<li>${systemIcon(s, 22)}<span>${shortName(s)}</span></li>`);

// -------------------------------------------------------- Chrome ----------

const TABS = [
  { id: 'signature', label: 'Signature', icon: 'overview' },
  { id: 'years', label: 'Years', icon: 'years' },
  { id: 'match', label: 'Match', icon: 'match', needsPair: true },
  { id: 'details', label: 'Details', icon: 'deep' },
];

const profileBar = (model) => html`
  <header class="profile-bar">
    <div class="pb-people">
      ${PEOPLE.filter((k) => model.reports[k]).map((k) => {
        const { birth } = model.reports[k];
        return html`
          <div class="pb-person">
            ${dot(k)}
            <div><strong>${birth.displayName}</strong>
              <small>${formatYmd(birth)} · ${birth.hasTime ? birth.timeLabel : 'no time'} · ${birth.place.name}</small></div>
          </div>`;
      })}
    </div>
    <div class="pb-actions">
      <button type="button" class="icon-btn" data-action="edit" aria-label="Edit birth details">${navIcon('edit', 18)}<span>Edit</span></button>
      <button type="button" class="icon-btn" data-action="share" aria-label="Copy share link">${navIcon('share', 18)}<span data-share-label>Share</span></button>
    </div>
  </header>`;

const tabsView = (model) => html`
  <nav class="tabs" aria-label="Result views">
    ${TABS.filter((t) => !t.needsPair || model.reports.b).map((t) => html`
      <button type="button" class="tab ${model.tab === t.id ? 'is-active' : ''}" aria-current="${model.tab === t.id ? 'page' : 'false'}" data-tab="${t.id}">
        ${navIcon(t.icon, 20)}<span>${t.label}</span>
      </button>`)}
  </nav>`;

// -------------------------------------------------------- Signature -------

const soloCard = ({ system, natal }) => html`
  <article class="sig-card">
    ${sysLabel(system)}
    ${medallion(natal.glyph)}
    <div class="sig-text">
      <h3 class="sig-head">${natal.headline}</h3>
      <p class="sig-sub">${natal.subtitle}</p>
      ${chips(traitsOf(natal))}
    </div>
    <button type="button" class="stretch" data-deep="${system.id}"><span class="sr-only">${system.name} details</span></button>
  </article>`;

const pairSide = (natal, key) => (natal ? html`
  <div class="pair-side side-${key}">
    ${medallion(natal.glyph, 'md')}
    <div class="sig-text">
      <h3 class="sig-head">${natal.headline}</h3>
      <p class="sig-sub">${natal.subtitle}</p>
    </div>
  </div>` : html`<div class="pair-side is-empty">—</div>`);

const pairRow = (system, a, b) => {
  const same = a && b && a.headline === b.headline;
  return html`
    <article class="pair-row ${same ? 'is-same' : ''}">
      <div class="pair-sys">
        ${sysLabel(system)}
        ${same ? html`<span class="badge">Same</span>` : ''}
      </div>
      ${pairSide(a, 'a')}
      ${pairSide(b, 'b')}
      <button type="button" class="stretch" data-deep="${system.id}"><span class="sr-only">${system.name} details</span></button>
    </article>`;
};

const pips = (count, total) => html`
  <span class="pips" role="img" aria-label="${count} of ${total} traditions">
    ${Array.from({ length: total }, (_, i) => html`<i class="${i < count ? 'on' : ''}"></i>`)}
  </span>`;

const traitList = (traits, limit = 5) => {
  const total = systems().length;
  const agreed = traits.filter((t) => t.count >= 2);
  const list = (agreed.length ? agreed : traits).slice(0, limit);
  return html`
    <ol class="traits">
      ${list.map((t) => html`
        <li>
          <span class="trait-word">${t.label}</span>
          ${pips(t.count, total)}
          <span class="trait-by">${t.systems.map((s) => html`<span title="${s.name}">${systemIcon(s, 14)}</span>`)}</span>
        </li>`)}
    </ol>`;
};

const traitsBlock = (model) => {
  const { a, b } = model.reports;
  return html`
    <section class="block">
      <h2 class="block-title">Where the traditions agree</h2>
      ${b ? html`
        <div class="traits-pair">
          ${PEOPLE.map((k) => html`<div><h3 class="who-title">${dot(k)}${model.reports[k].birth.displayName}</h3>${traitList(model.reports[k].traits, 4)}</div>`)}
        </div>
        ${model.shared.length ? html`<div class="shared"><span class="eyebrow">Both of you</span>${chips(model.shared.slice(0, 6))}</div>` : ''}`
        : traitList(a.traits)}
    </section>`;
};

const signatureView = (model) => {
  const { a, b } = model.reports;
  const cards = b
    ? html`
      <section class="pair-grid">
        <div class="pair-head" aria-hidden="true"><span></span>${PEOPLE.map((k) => html`<span>${dot(k)}${model.reports[k].birth.displayName}</span>`)}</div>
        ${systems().map((s) => pairRow(s, natalOf(a, s), natalOf(b, s)))}
      </section>`
    : html`<section class="sig-grid">${a.profiles.map(soloCard)}</section>`;
  return html`${cards}${traitsBlock(model)}`;
};

// ------------------------------------------------------------ Years -------

const yearTile = ({ year, consensus }, focus, anchor) => html`
  <button type="button" class="year-tile ${year === focus ? 'is-active' : ''}" data-focus-year="${year}" aria-pressed="${year === focus}">
    <span class="yt-year">${year}</span>
    ${ring(consensus.score, consensus.tone, 64, ringLabel(consensus.score, consensus.label, `${year}: `))}
    <span class="yt-label tone-text-${consensus.tone}">${consensus.label}</span>
    ${year === anchor ? html`<span class="badge">New year</span>` : ''}
  </button>`;

const legend = () => html`
  <ul class="legend" aria-label="Score bands">
    ${TONE_LEGEND.map((l) => html`<li><i class="swatch t-${l.tone}"></i>${l.label}</li>`)}
  </ul>`;

const heatGrid = (pulse, focus) => {
  const list = systems().filter((s) => pulse[0].cells.some((c) => c.system === s));
  const resultOf = (row, s) => row.cells.find((c) => c.system === s)?.result;
  return html`
    <div class="heat-wrap">
      <table class="heat cols-${pulse.length}">
        <caption class="sr-only">Score per tradition and year</caption>
        <thead>
          <tr><th scope="col"><span class="sr-only">Tradition</span></th>
            ${pulse.map(({ year }) => html`<th scope="col" class="${year === focus ? 'is-focus' : ''}">${year}</th>`)}</tr>
        </thead>
        <tbody>
          ${list.map((s) => html`
            <tr>
              <th scope="row">${sysLabel(s, 16)}</th>
              ${pulse.map((row) => {
                const r = resultOf(row, s);
                return r ? html`
                  <td><button type="button" class="cell t-${r.tone} ${row.year === focus ? 'is-focus' : ''}" data-focus-year="${row.year}" title="${s.name} ${row.year}: ${r.score} · ${r.label}">
                    <strong>${r.score}</strong><small>${r.label}</small>
                  </button></td>` : html`<td></td>`;
              })}
            </tr>`)}
        </tbody>
      </table>
    </div>`;
};

const yearRow = ({ system, result }) => html`
  <details class="row">
    <summary>
      <span class="row-icon">${systemIcon(system, 20)}</span>
      <span class="row-text"><small>${shortName(system)}${result.caption ? ` · ${result.caption}` : ''}</small><strong>${result.headline}</strong></span>
      ${ring(result.score, result.tone, 46, ringLabel(result.score, result.label))}
    </summary>
    <div class="row-body">
      ${bullets(result.highlights)}
      ${stats(result.details)}
    </div>
  </details>`;

const focusBlock = (pulse, focus) => {
  const row = pulse.find((r) => r.year === focus) || pulse[pulse.length - 1];
  const sorted = [...row.cells].sort((x, y) => y.result.score - x.result.score);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return html`
    <section class="block">
      <header class="block-head">
        <h2 class="block-title">${row.year}</h2>
        <p class="muted">${row.consensus.agreement} · brightest <strong>${shortName(best.system)}</strong> · toughest <strong>${shortName(worst.system)}</strong></p>
      </header>
      <div class="rows">${sorted.map(yearRow)}</div>
    </section>`;
};

const yearsView = (model, report, anchor) => html`
  <div class="toolbar">
    ${segmented(model)}
    <div class="year-nav">
      <button type="button" class="icon-btn round" data-shift-year="-1" aria-label="Earlier years">‹</button>
      <span><small>New year</small><strong>${anchor}</strong></span>
      <button type="button" class="icon-btn round" data-shift-year="1" aria-label="Later years">›</button>
    </div>
  </div>
  <div class="year-tiles">${report.pulse.map((p) => yearTile(p, model.focusYear, anchor))}</div>
  ${heatGrid(report.pulse, model.focusYear)}
  ${legend()}
  ${focusBlock(report.pulse, model.focusYear)}`;

// ------------------------------------------------------------ Match -------

const factorRow = (f) => html`
  <div class="factor">
    <dt>${f.label}</dt>
    <dd>
      <span>${f.value}</span>
      ${f.max ? html`<span class="factor-score">${round(f.score, 1)}/${f.max}</span>` : ''}
      ${Number.isFinite(f.delta) && f.delta !== 0 ? html`<span class="factor-score">${f.delta > 0 ? '+' : ''}${f.delta}</span>` : ''}
    </dd>
  </div>`;

const matchSide = (natal, key) => html`
  <span class="mrow-side side-${key}">
    ${natal ? html`${medallion(natal.glyph, 'sm')}<span class="mrow-head">${natal.headline}</span>` : '—'}
  </span>`;

const matchRow = ({ system, result }, a, b) => html`
  <details class="row mrow">
    <summary>
      <span class="mrow-sys">${sysLabel(system, 16)}</span>
      ${matchSide(natalOf(a, system), 'a')}
      ${ring(result.score, result.tone, 52, ringLabel(result.score, result.label, `${system.name}: `))}
      ${matchSide(natalOf(b, system), 'b')}
    </summary>
    <div class="row-body">
      <p class="row-title">${result.headline} <span class="tone-text-${result.tone}">· ${result.label}</span></p>
      <dl class="factors">${result.factors.map(factorRow)}</dl>
      ${notesView(result.notes)}
    </div>
  </details>`;

const matchView = (model) => {
  const { compat, shared } = model;
  const { a, b } = model.reports;
  const { consensus } = compat;
  return html`
    <section class="match-hero">
      <div class="match-people">
        <span class="mp mp-a">${dot('a')}${a.birth.displayName}</span>
        <span class="match-ring">${ring(consensus.score, consensus.tone, 168, ringLabel(consensus.score, consensus.label, 'Overall: '))}</span>
        <span class="mp mp-b">${dot('b')}${b.birth.displayName}</span>
      </div>
      <p class="match-label tone-text-${consensus.tone}">${consensus.label}</p>
      <p class="muted">${consensus.agreement} · ${compat.rows.length} traditions</p>
      ${chips(shared.slice(0, 6))}
    </section>
    <section class="block">
      <div class="mrow-head-row" aria-hidden="true"><span></span><span>${dot('a')}${a.birth.displayName}</span><span></span><span>${dot('b')}${b.birth.displayName}</span></div>
      <div class="rows">${compat.rows.map((r) => matchRow(r, a, b))}</div>
      ${legend()}
    </section>`;
};

// ---------------------------------------------------------- Details -------

const mahaboteChart = (me, weekdayNo, title) => {
  const chart = chartFor(me);
  const names = (ids) => ids.map((id) => MM_DAYS.find((d) => d.id === id).dayMy).join(' · ');
  return html`
    <figure class="mm-chart">
      <figcaption>${title}</figcaption>
      <div class="mm-grid">
        ${CHART_LAYOUT.flat().map((id) => {
          if (!id) return html`<div class="mm-empty"></div>`;
          const cell = chart[id];
          return html`
            <div class="mm-house t-${Score.tone(cell.house.score)} ${cell.weekdayNo === weekdayNo ? 'is-mine' : ''}">
              <span class="mm-name" lang="my">${cell.house.my}</span>
              <span class="mm-en">${cell.house.name}</span>
              <span class="mm-day" lang="my">${names(cell.dayIds)}</span>
            </div>`;
        })}
      </div>
    </figure>`;
};

const timeline = (items, isNow, small = false) => html`
  <ol class="timeline ${small ? 'is-small' : ''}">
    ${items.map((p) => html`<li class="${isNow(p) ? 'is-now' : ''}"><strong>${p.name}</strong><span>${p.range}</span></li>`)}
  </ol>`;

const WIDGETS = {
  mahabote: (natal, report, anchor) => {
    const today = new Date();
    const age = report.birth.ageOn(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const yearMe = myanmar.eraForGregorian(anchor);
    return html`
      <div class="mm-charts">
        ${mahaboteChart(natal.me, natal.day.weekdayNo, `Birth · ME ${natal.me}`)}
        ${mahaboteChart(yearMe, natal.day.weekdayNo, `${anchor} · ME ${yearMe}`)}
      </div>
      <h4 class="widget-title">Graha periods</h4>
      ${timeline(
        natal.timeline.filter((p) => p.from < 100).map((p) => ({ ...p, name: `${p.planet.planet} ${p.planet.planetMy}`, range: `age ${p.from}–${p.to}` })),
        (p) => age >= p.from && age < p.to,
      )}`;
  },

  chinese: (natal) => html`
    <div class="pillars">
      ${natal.pillars.map(([name, p]) => html`
        <div class="pillar">
          <span class="pillar-name">${name}</span>
          <span class="han">${p.stem.han}</span>
          <small>${p.stem.yang ? 'Yang' : 'Yin'} ${CN_ELEMENTS[p.stem.element].name}</small>
          <span class="han">${p.branch.han}</span>
          <small>${CN_ANIMALS[p.branch.animal].name}</small>
        </div>`)}
    </div>
    <h4 class="widget-title">Element balance</h4>
    <ul class="mini-bars">
      ${Object.entries(natal.counts).map(([el, n]) => html`
        <li><span><span class="han-sm">${CN_ELEMENTS[el].han}</span> ${CN_ELEMENTS[el].name}</span><span class="mini-track"><span style="width:${(n / 8) * 100}%"></span></span><strong>${n}</strong></li>`)}
    </ul>`,

  vedic: (natal) => {
    const now = Date.now();
    const span = (p) => ({ ...p, name: p.lord.name, range: `${formatDate(new Date(p.start))} – ${formatDate(new Date(p.end))}` });
    const live = (p) => now >= p.start && now < p.end;
    return html`
      <h4 class="widget-title">Mahadasha</h4>
      ${timeline(natal.timeline.map(span), live)}
      <h4 class="widget-title">${natal.currentDasha.md.lord.name} sub-periods</h4>
      ${timeline(natal.antardashas.map(span), live, true)}`;
  },
};

const detailsView = (model, report, anchor) => {
  const profile = report.profiles.find((p) => p.system.id === model.system) || report.profiles[0];
  const { system, natal } = profile;
  const widget = WIDGETS[system.id];
  return html`
    <div class="toolbar">${segmented(model)}</div>
    <div class="sys-switch" role="group" aria-label="Tradition">
      ${report.profiles.map((p) => html`
        <button type="button" class="sys-pill ${p.system === system ? 'is-active' : ''}" aria-pressed="${p.system === system}" data-system="${p.system.id}">${systemIcon(p.system, 18)}<span>${shortName(p.system)}</span></button>`)}
    </div>
    <section class="detail">
      <header class="detail-head">
        ${medallion(natal.glyph, 'xl')}
        <div>
          <p class="eyebrow">${system.name} · ${system.nativeName}</p>
          <h2 class="detail-title">${natal.headline}</h2>
          <p class="sig-sub">${natal.subtitle}</p>
        </div>
      </header>
      <p class="lead">${natal.summary}</p>
      ${notesView(natal.notes)}
      ${stats(natal.facts)}
      ${widget ? html`<div class="widget">${widget(natal, report, anchor)}</div>` : ''}
      <details class="method">
        <summary>How this is calculated</summary>
        <p>${system.blurb} Year basis: ${system.yearBasis}.</p>
        ${bullets(system.method)}
      </details>
    </section>
    <p class="disclaimer">Calculated in your browser — nothing is sent or stored. Scores translate each tradition's indications to 0–100 so they can sit side by side. For reflection and fun, not decisions.</p>`;
};

// ------------------------------------------------------------- Root -------

export const resultsView = (model) => {
  const report = model.reports[model.who] || model.reports.a;
  const anchor = model.years[model.years.length - 1];
  const body = {
    signature: () => signatureView(model),
    years: () => yearsView(model, report, anchor),
    match: () => (model.compat ? matchView(model) : signatureView(model)),
    details: () => detailsView(model, report, anchor),
  }[model.tab] || (() => signatureView(model));
  return html`
    ${profileBar(model)}
    ${tabsView(model)}
    <div class="tab-body tab-${model.tab}">${body()}</div>`;
};
