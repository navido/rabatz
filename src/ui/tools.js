// Small helpers for all screens. HTML strings hold constants only, everything else goes through textContent.
import { icon } from './icons.js';

export const button = (act, key, cls = '') => `<button type="button" class="${cls}" data-act="${act}" data-t="${key}"></button>`;
// label: key of the name for screen readers
export const iconButton = (act, id, label, cls = '') => `<button type="button" class="icon ${cls}" data-act="${act}" data-l="${label}">${icon(id)}</button>`;
export const starRow = (cls = '') => `<span class="stars ${cls}" role="img" data-n="0">${icon('star').repeat(3)}</span>`;
export const LEVELS = `<div class="seg levels" role="radiogroup" data-l="level">${[0, 1, 2].map((v) => `<button type="button" role="radio" data-act="level" data-v="${v}"><span data-t="level.${v}"></span><span class="few" aria-hidden="true">${icon('star').repeat(v + 1)}</span></button>`).join('')}</div>`;
export const text = (n, v) => { if (n.textContent !== v) n.textContent = v; };
// Changes the drawing only when it is another one. id must be a constant of icons.js
export const draw = (n, id) => { if (n.dataset.icon !== id) { n.dataset.icon = id; n.innerHTML = icon(id); } };
