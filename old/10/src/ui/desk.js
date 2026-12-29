// Puts the desk on the whole screen and keeps its hot spots lined up. The picture only repaints when it would look different.
import * as Desks from '../art/desks.js';
import { fonts } from '../art/kit.js';
const el = (t, c) => { const x = document.createElement(t); x.className = c; return x; };
const room = el('div', 'room'), stage = el('div', 'set'), cv = el('canvas', ''), hot = el('div', 'hot'), tip = el('div', 'tip'); cv.setAttribute('aria-hidden', 'true'); stage.append(cv, hot, tip); room.append(stage); tip.hidden = true;
let ready = false, now = null, act = null, seen = '', at = null, wide = 480; // how many dots across the room is: more on a wide window, so nothing gets cropped
export const has = Desks.has;
fonts().finally(() => { ready = true; paint(); });
{ const c = el('canvas', ''); Desks.table(c); document.documentElement.style.setProperty('--wood', `url(${c.toDataURL()})`); }
function paint() {
  if (!ready || !now) return; const k = JSON.stringify(now.scene) + wide; if (k !== seen) { seen = k; const spots = Desks.draw(cv, { ...now.scene, wide }); hot.replaceChildren(); const count = {};
    for (const s of spots.slice().sort((a, b) => b.w * b.h - a.w * a.h)) { const b = el('button', 'spot'), i = count[s.id] = (count[s.id] || 0) + 1; b.id = `spot-${s.id}${i > 1 ? i : ''}`; b.dataset.s = s.id; if (i > 1) b.tabIndex = -1; const p = 2, x = Math.max(0, s.x - p), y = Math.max(0, s.y - p); b.style.cssText = `left:${x / wide * 100}%;top:${y / 2.7}%;width:${(Math.min(wide, s.x + s.w + p) - x) / wide * 100}%;height:${(Math.min(270, s.y + s.h + p) - y) / 2.7}%`; hot.append(b); } }
  for (const b of hot.children) b.setAttribute('aria-label', now.labels[b.dataset.s] || b.dataset.s);
}
const show = b => { at = b; if (!b) { tip.hidden = true; return; } tip.textContent = b.getAttribute('aria-label'); tip.hidden = false; const x = b.offsetLeft + b.offsetWidth / 2, up = b.offsetTop - tip.offsetHeight - 6, w = tip.offsetWidth / 2 + 6; tip.style.left = `${Math.max(w + room.scrollLeft - stage.offsetLeft, Math.min(room.scrollLeft - stage.offsetLeft + room.clientWidth - w, x))}px`; tip.style.top = `${up + stage.offsetTop < 60 ? b.offsetTop + b.offsetHeight + 6 : up}px`; };
hot.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') show(e.target.closest('.spot')); }); hot.addEventListener('pointerleave', () => show(null));
hot.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) show(e.target); }); hot.addEventListener('focusout', () => show(null));
hot.addEventListener('click', e => { const b = e.target.closest('.spot'); if (b) { act?.(b.dataset.s); if (at) show(at); } });
let left = null; room.addEventListener('scroll', () => { left = room.scrollLeft; });
function fit() { // cover the window; on a tall phone the desk is wider than the screen, so you slide along it
  if (!room.isConnected) return; const w = room.clientWidth, h = room.clientHeight, s = Math.max(w / 660, h / 270); wide = Math.max(480, Math.min(660, Math.ceil(w / s / 2) * 2)); stage.style.width = `${wide * s}px`; stage.style.height = `${270 * s}px`; stage.style.marginTop = `${Math.min(0, (h - 270 * s) * .35)}px`; const over = wide * s - w; room.scrollLeft = left == null ? over * .46 : left;
}
let size = ''; new ResizeObserver(() => { const k = `${room.clientWidth}x${room.clientHeight}`; if (k === size || !room.clientWidth) return; if (size.split('x')[0] !== k.split('x')[0]) left = null; size = k; fit(); paint(); }).observe(room);
export function showDesk(slot, data, onPick) { now = data; act = onPick; slot.append(room); fit(); paint(); show(null); }
