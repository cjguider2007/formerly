// The map and the title picture: each keeps one canvas and only repaints when what it shows has changed.
import * as Land from '../art/map.js';
import * as Title from '../art/title.js';
import { fonts } from '../art/kit.js';
const canvas = () => { const c = document.createElement('canvas'); c.width = 480; c.height = 270; c.setAttribute('role', 'img'); return c; }, map = canvas(), title = canvas();
let ready = false, seen = '', now = null, choose = null, painted = ''; const kind = Title.KINDS[Math.floor(Math.random() * Title.KINDS.length)];
const paint = () => { if (!ready || !now) return; const k = JSON.stringify(now); if (k !== seen) { seen = k; Land.draw(map, now); } };
const front = land => { if (!ready || painted === land) return; painted = land; Title.draw(title, kind, land.toUpperCase()); const px = y => `rgb(${[...title.getContext('2d').getImageData(80, y, 1, 1).data].slice(0, 3)})`; title.parentElement?.style.setProperty('background', `linear-gradient(${px(1)} 45%, ${px(268)} 45%)`); };
fonts().finally(() => { ready = true; paint(); if (title.isConnected) front(title.dataset.land); });
map.addEventListener('click', e => { const b = map.getBoundingClientRect(), i = Land.regionAt((e.clientX - b.left) / b.width * 480, (e.clientY - b.top) / b.height * 270); if (i != null) choose?.(i); });
export function showMap(slot, data, pick) { slot.append(map); now = data; choose = pick; map.setAttribute('aria-label', 'Map of the country. Pick a region below for details.'); paint(); }
export function showTitle(slot, land) { slot.append(title); title.dataset.land = land; title.setAttribute('aria-label', `The ${land} government building being renamed`); front(land); }
