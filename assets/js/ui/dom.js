// Minimal templating: html`` escapes every interpolated value unless it is
// itself an html`` result, so views stay XSS-safe without a framework.

import { esc } from '../core/util.js';

const SAFE = Symbol('safe-html');

const toHtml = (value) => {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(toHtml).join('');
  if (value[SAFE]) return value.value;
  return esc(value);
};

export const html = (strings, ...values) => ({
  [SAFE]: true,
  value: strings.reduce((out, s, i) => out + s + (i < values.length ? toHtml(values[i]) : ''), ''),
});

export const mount = (el, view) => {
  el.innerHTML = toHtml(view);
};

export const $ = (selector, root = document) => root.querySelector(selector);

export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Event delegation: on(root, 'click', '[data-tab]', (el, event) => ...)
export const on = (root, type, selector, handler) => {
  root.addEventListener(type, (event) => {
    const target = event.target.closest(selector);
    if (target && root.contains(target)) handler(target, event);
  });
};
