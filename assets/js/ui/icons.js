// Inline SVG artwork: system line icons, score rings and the hero wheel.
// Everything strokes with currentColor so CSS controls the gold/tones.

import { html } from './dom.js';
import { esc } from '../core/util.js';

const svg = (body, size = 24, view = 24) => html([`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 ${view} ${view}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`]);

// One glyph per system, keyed by system id (falls back to system.glyph).
const SYSTEM_ART = {
  // The seven-house Mahabote chart.
  mahabote: '<rect x="2.5" y="3" width="5.5" height="5" rx="1"/><rect x="9.25" y="3" width="5.5" height="5" rx="1"/><rect x="16" y="3" width="5.5" height="5" rx="1"/><rect x="9.25" y="9.5" width="5.5" height="5" rx="1"/><rect x="2.5" y="16" width="5.5" height="5" rx="1"/><rect x="9.25" y="16" width="5.5" height="5" rx="1"/><rect x="16" y="16" width="5.5" height="5" rx="1"/>',
  // Yin-yang.
  chinese: '<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5a4.75 4.75 0 0 1 0 9.5a4.75 4.75 0 0 0 0 9.5"/><circle cx="12" cy="7.25" r="1.1" fill="currentColor"/><circle cx="12" cy="16.75" r="1.1"/>',
  // Zodiac wheel.
  western: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><path d="M12 2.5v4.5M12 17v4.5M2.5 12H7M17 12h4.5M5.3 5.3l3.2 3.2M15.5 15.5l3.2 3.2M18.7 5.3l-3.2 3.2M8.5 15.5l-3.2 3.2"/>',
  // Crescent and star.
  vedic: '<path d="M15.5 3.2A9 9 0 1 0 20.8 15a7 7 0 1 1-5.3-11.8z"/><path d="M17.5 6.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>',
  // Sacred-geometry triangle.
  numerology: '<circle cx="12" cy="12" r="9.5"/><path d="M12 4.5l7 12.5H5z"/><circle cx="12" cy="12.8" r="1.3"/>',
};

export const systemIcon = (system, size = 22) => (SYSTEM_ART[system.id]
  ? svg(SYSTEM_ART[system.id], size)
  : html`<span class="icon-text">${system.glyph}</span>`);

const NAV_ART = {
  overview: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  years: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7 14h2M11 14h2M15 14h2M7 17h2M11 17h2"/>',
  match: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',
  deep: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  share: '<path d="M8 12h8M14 8l4 4-4 4"/><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
};

export const navIcon = (id, size = 22) => svg(NAV_ART[id] || '', size);

// Circular score gauge. Tone picks the stroke colour via CSS classes.
export const ring = (score, tone, size = 56, label = '') => {
  const r = 42;
  const c = 2 * Math.PI * r;
  const dash = (c * Math.max(0, Math.min(100, score))) / 100;
  return html([`<svg class="ring tone-stroke-${tone}" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${esc(label || `Score ${score} of 100`)}">
    <circle class="ring-track" cx="50" cy="50" r="${r}" stroke-width="7" fill="none"/>
    <circle class="ring-arc" cx="50" cy="50" r="${r}" stroke-width="7" fill="none" stroke-linecap="round"
      stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="50" text-anchor="middle" dominant-baseline="central" class="ring-text">${Math.round(score)}</text>
  </svg>`]);
};

// Hero artwork: three concentric rings — Western signs, Chinese animals,
// Myanmar weekday planets — the three core traditions as one sky.
const WESTERN = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const CHINESE = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];
const MYANMAR = ['☉', '☽', '♂', '☿', '♃', '♀', '♄', '☊'];

const ringOfText = (items, radius, size, cls) => items.map((t, i) => {
  const a = ((i / items.length) * 360 - 90) * (Math.PI / 180);
  const x = 300 + radius * Math.cos(a);
  const y = 300 + radius * Math.sin(a);
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" class="${cls}" text-anchor="middle" dominant-baseline="central">${t}︎</text>`;
}).join('');

const spokes = (n, r1, r2) => Array.from({ length: n }, (_, i) => {
  const a = ((i / n) * 360 - 90 + 180 / n) * (Math.PI / 180);
  return `<line x1="${(300 + r1 * Math.cos(a)).toFixed(1)}" y1="${(300 + r1 * Math.sin(a)).toFixed(1)}" x2="${(300 + r2 * Math.cos(a)).toFixed(1)}" y2="${(300 + r2 * Math.sin(a)).toFixed(1)}"/>`;
}).join('');

export const heroWheel = () => html([`<svg class="wheel" viewBox="0 0 600 600" aria-hidden="true">
  <g class="wheel-lines" fill="none" stroke="currentColor">
    <circle cx="300" cy="300" r="292" stroke-width="1"/>
    <circle cx="300" cy="300" r="244" stroke-width="0.8"/>
    <circle cx="300" cy="300" r="190" stroke-width="0.8"/>
    <circle cx="300" cy="300" r="140" stroke-width="0.8"/>
    <circle cx="300" cy="300" r="92" stroke-width="0.6"/>
    <g stroke-width="0.6">${spokes(12, 244, 292)}${spokes(12, 190, 244)}${spokes(8, 92, 140)}</g>
  </g>
  <g class="wheel-spin wheel-a">${ringOfText(WESTERN, 268, 26, 'wheel-glyph')}</g>
  <g class="wheel-spin wheel-b">${ringOfText(CHINESE, 217, 22, 'wheel-han')}</g>
  <g class="wheel-spin wheel-c">${ringOfText(MYANMAR, 116, 22, 'wheel-glyph')}</g>
  <circle cx="300" cy="300" r="40" class="wheel-core" />
</svg>`]);
