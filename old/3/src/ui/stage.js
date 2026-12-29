// Plays a year's Session in its room: each vote counts up, then shows its result. One canvas is kept and moved from
// page to page, so redrawing the text around it doesn't restart the show.
import { draw } from '../art/rooms.js';
import { fonts } from '../art/kit.js';
const el = document.createElement('div'); el.className = 'stage'; el.innerHTML = '<canvas width="480" height="270" role="img"></canvas><div class="row"><button type="button" class="sm" data-go>Next</button><button type="button" class="sm" data-all>Skip to the end</button><small></small></div>';
const cv = el.querySelector('canvas'), [next, all] = el.querySelectorAll('button'), label = el.querySelector('small'), still = matchMedia('(prefers-reduced-motion: reduce)');
let key = null, show = null, k = 0, t0 = 0, timer = 0, ready = false; fonts().finally(() => { ready = true; if (show) frame(); });
const COUNT = 1700, HOLD = 2600;
function frame() {
  clearTimeout(timer); if (!ready || !el.isConnected) return; const t = still.matches ? 1e9 : performance.now() - t0, it = show.items[k], last = k === show.items.length - 1;
  draw(cv, { ...show.room, ...it, shown: Math.min(1, t / COUNT), done: t >= COUNT }); cv.setAttribute('aria-label', `${it.item.title}. ${it.item.result}`); label.textContent = `${k + 1} of ${show.items.length}`; next.disabled = last && t >= COUNT; all.disabled = next.disabled;
  if (t >= COUNT + HOLD && !last && !still.matches) { k++; t0 = performance.now(); timer = setTimeout(frame, 30); } else if (t < COUNT) timer = setTimeout(frame, 60); else if (!last && !still.matches) timer = setTimeout(frame, 200);
}
next.addEventListener('click', () => { if (performance.now() - t0 < COUNT && !still.matches) t0 = performance.now() - COUNT; else if (k < show.items.length - 1) { k++; t0 = performance.now(); } frame(); });
all.addEventListener('click', () => { k = show.items.length - 1; t0 = performance.now() - COUNT; frame(); });
export function mount(slot, id, make) { slot.append(el); if (id !== key) { key = id; show = make(); k = 0; t0 = performance.now(); } frame(); }
export const slot = '<div id="stage"></div>';
