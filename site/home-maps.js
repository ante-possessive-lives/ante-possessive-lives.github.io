/* Home page: both story maps, open at any stop. Nothing moves unless the visitor moves it.
   The address keeps the view (#adam=9, #adam=9&jp=4), so a stop, or a pair, can be linked to. */
import { STYLE, flatten, unflatten, mapData, whenDrawn, NAMES, name as NAME } from './journey.js?v=20261228';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.querySelector('.d-stage');
const WHO = {};
document.querySelectorAll('template[data-who]').forEach(t => {
  const stops = [...t.content.querySelectorAll('.j-stop')].map((el, i) => ({ i, id: el.dataset.id, card: el.querySelector('.j-card'), label: el.dataset.label, likely: 'likely' in el.dataset,
    at: el.dataset.lat ? [Number(el.dataset.lon), Number(el.dataset.lat)] : null, zoom: Number(el.dataset.zoom) - 1,
    date: el.querySelector('.route-stop-date')?.textContent || '', title: [...el.querySelector('h3').childNodes].filter(n => !n.classList?.contains('route-stop-date')).map(n => n.textContent).join('').trim() }));
  const legs = []; const trips = {}; let last = null;
  stops.forEach(s => {
    if (!s.at) return;
    if (last) {
      const a = flatten(last.at); const b = flatten(s.at);
      if (Math.hypot(a.x - b.x, a.y - b.y) > 4e-6) {
        const pair = [String(last.at), String(s.at)].sort().join('|'); const n = trips[pair] || 0; trips[pair] = n + 1;
        const bend = .1 + .06 * Math.floor(n / 2); const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
        legs.push({ type: 'Feature', properties: { to: s.i, likely: last.likely || s.likely }, geometry: { type: 'LineString', coordinates: Array.from({ length: 65 }, (_, k) => { const t = k / 64; return unflatten({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y }); }) } });
      }
    }
    last = s;
  });
  const at = stops.filter(s => s.at).map(s => s.at); const lon = at.map(p => p[0]); const lat = at.map(p => p[1]);
  WHO[t.dataset.who] = { key: t.dataset.who, page: t.dataset.page, name: t.dataset.name, about: t.dataset.about, stops, legs, box: [[Math.min(...lon), Math.min(...lat)], [Math.max(...lon), Math.max(...lat)]] };
});

/* How long a trip takes: 1.1 screens a second, three seconds at most. (Past a maxDuration MapLibre cuts instead of flying.) */
const trip = (gl, to) => {
  const a = flatten(gl.getCenter().toArray()); const b = flatten(to.center.toArray ? to.center.toArray() : to.center);
  const box = gl.getContainer(); const w0 = Math.max(box.clientWidth, box.clientHeight); const w1 = w0 / 2 ** (to.zoom - gl.getZoom());
  const u = Math.hypot(a.x - b.x, a.y - b.y) * 512 * 2 ** gl.getZoom(); const r2 = 1.5 ** 2;
  const r = i => { const k = (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * u * u) / (2 * (i ? w1 : w0) * r2 * u); return Math.log(Math.sqrt(k * k + 1) - k); };
  const length = u < 1e-3 ? Math.abs(Math.log(w1 / w0)) / 1.5 : (r(1) - r(0)) / 1.5;
  return Math.min(3000, 1000 * length / 1.1);
};

/* The opening: the land both lives crossed, the room kept clear round it, and the two names on it. */
const around = people => { const boxes = people.map(w => w.box); return [[Math.min(...boxes.map(b => b[0][0])), Math.min(...boxes.map(b => b[0][1]))], [Math.max(...boxes.map(b => b[1][0])), Math.max(...boxes.map(b => b[1][1]))]]; };
const openRoom = (W, H, wide) => (wide ? { left: W * .36 + 30, right: 280, top: 70, bottom: 120 } : { left: 30, right: 30, top: Math.min(96, H * .3), bottom: Math.min(50, H * .2) });
const nameTag = w => {
  const el = document.createElement('button'); el.type = 'button'; el.className = `d-who is-${w.key}`; const name = document.createElement('strong'); name.textContent = w.name; el.append(name); const about = document.createElement('span'); const [place, when] = w.about.split(' · '); const dot = document.createElement('i'); dot.textContent = ' · '; const date = document.createElement('b'); date.textContent = when; about.append(place, dot, date); el.append(' ', about); el.addEventListener('click', () => view(w.key));
  const wide = innerWidth > 900; const boston = w.key === 'adam';
  return { el, at: boston ? w.box[1] : w.stops[2].at, anchor: boston ? (wide ? 'left' : 'bottom-right') : 'bottom', offset: boston ? (wide ? [18, 0] : [26, -8]) : [0, -10] };
};
/* The names stand in their places at once, and the map comes in behind them: on a slow line it is seconds away. */
const early = () => {
  if (panes[0].drawn) return;
  const held = document.activeElement?.closest('.d-early'); stage.querySelectorAll('.d-early').forEach(el => el.remove());
  const map = panes[0].q('.d-map'); const W = map.clientWidth; const H = map.clientHeight;
  if (now() !== 'open' || H < 120) return;
  const room = openRoom(W, H, innerWidth > 900); const [low, high] = around(Object.values(WHO)).map(flatten); // flatten: 0..1 across the world, y down
  const scale = Math.min((W - room.left - room.right) / (high.x - low.x), (H - room.top - room.bottom) / (low.y - high.y));
  Object.values(WHO).forEach(w => {
    const { el, at, anchor, offset } = nameTag(w); const p = flatten(at);
    const x = room.left + (W - room.left - room.right) / 2 + (p.x - (low.x + high.x) / 2) * scale + offset[0]; const y = room.top + (H - room.top - room.bottom) / 2 + (p.y - (low.y + high.y) / 2) * scale + offset[1];
    el.classList.add('d-early'); el.style.transform = `translate(${{ left: '0,-50%', bottom: '-50%,-100%', 'bottom-right': '-100%,-100%' }[anchor]}) translate(${Math.round(x)}px,${Math.round(y)}px)`;
    map.append(el); if (held?.classList.contains(`is-${w.key}`)) el.focus({ preventScroll: true });
  });
};
/* Once the map has come up behind them, its own names take over. */
const settled = () => {
  const held = document.activeElement?.closest('.d-early'); if (held) stage.querySelector(`.d-gl .d-who.${held.classList.contains('is-adam') ? 'is-adam' : 'is-jp'}`)?.focus({ preventScroll: true });
  stage.querySelectorAll('.d-early').forEach(el => el.remove()); roomed.disconnect();
};

let lib = null;
class Pane {
  constructor(el) {
    this.el = el; this.who = null; this.n = 0; this.pins = [];
    this.q = s => el.querySelector(s);
    this.q('.d-prev').addEventListener('click', () => this.go(this.n - 1));
    this.q('.d-next').addEventListener('click', () => this.go(this.n + 1));
    this.q('.d-name').addEventListener('click', () => view(this.who.key));
    this.q('select').addEventListener('change', e => this.go(Number(e.target.value)));
  }
  async map() {
    if (this.gl) return this.ready;
    this.q('.d-gl').textContent = '';
    this.gl = new lib.Map({ container: this.q('.d-gl'), style: structuredClone(STYLE), center: [-78, 31], zoom: 3, attributionControl: { compact: false }, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, minZoom: 1.5, maxZoom: 16 });
    this.gl.touchZoomRotate.disableRotation();
    const zoom = new lib.NavigationControl({ showCompass: false }); this.gl.addControl(zoom, 'bottom-left');
    if (this === panes[0]) stage.querySelector('.d-views').append(zoom._container); // beside the words, in one row
    // A click or drag on the map leaves the arrow keys to the stops; someone who tabs to the map can still pan with them.
    const canvas = this.gl.getCanvas(); canvas.addEventListener('focus', () => { if (stage.classList.contains('is-pointer')) canvas.blur(); });
    this.gl.on('movestart', e => { if (e.originalEvent) this.moved = true; });
    this.ready = mapData(this.gl).then(() => {
      const gl = this.gl; const line = (id, filter, paint) => gl.addLayer({ id, type: 'line', source: 'route', filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint });
      gl.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      for (const likely of [false, true]) line(`route-${likely}`, ['==', ['get', 'likely'], likely], { 'line-color': '#762e37', 'line-width': 2.25, 'line-opacity': .38, ...(likely ? { 'line-dasharray': [.1, 3] } : {}) });
      for (const likely of [false, true]) line(`here-${likely}`, ['==', ['get', 'to'], -1], { 'line-color': '#9c2f3a', 'line-width': 3.5, ...(likely ? { 'line-dasharray': [.1, 2.4] } : {}) });
      this.el.classList.add('is-ready'); this.drawn = true; this.draw(); if (this === panes[0]) setTimeout(settled, 520); // .d-gl fades in over 500ms
      whenDrawn(gl, () => {
        this.el.classList.add('is-drawn');
        if (this === panes[0] && performance.now() < 3000) setTimeout(turn, 1000); // the title's word turns once the sea is up; on a slow line it stays put
      });
    }).catch(error => { this.gl?.remove(); this.gl = null; throw error; }); // the next press tries again
    return this.ready;
  }
  /* people: which routes the map carries; one person in a reading view, both on the whole map. */
  show(people, n = 0) {
    const who = people.length === 1 ? people[0] : null;
    const fresh = this.people !== people.map(w => w.key).join();
    this.people = people.map(w => w.key).join(); this.who = who; this.all = people;
    if (fresh) this.fill();
    this.n = n; this.read(); this.draw(fresh);
  }
  fill() {
    const list = this.q('.d-list ol'); const pick = this.q('select'); list.textContent = ''; pick.textContent = '';
    if (!this.who) return;
    this.el.setAttribute('aria-label', this.who.name); this.q('.d-list h2').textContent = this.who.name; const word = document.createElement('span'); word.textContent = this.who.name; this.q('.d-name').replaceChildren(word); pick.setAttribute('aria-label', `${this.who.name}: go to a stop`);
    this.who.stops.forEach(s => {
      const li = document.createElement('li'); const b = document.createElement('button'); const d = document.createElement('em');
      b.type = 'button'; d.textContent = s.date; b.append(...(s.date ? [d] : []), s.title); b.addEventListener('click', () => this.go(s.i)); li.append(b); list.append(li);
      pick.append(new Option(s.date ? `${s.date} · ${s.title}` : s.title, s.i));
    });
  }
  go(n) { if (!this.who || n < 0 || n >= this.who.stops.length) return; const held = this.q('.d-list').contains(document.activeElement); this.n = n; this.read(); this.draw(); keep(false); aloud.textContent = this.said; titled(); if (held) this.q('.d-list [aria-current]').focus({ preventScroll: true }); }
  read() {
    if (!this.who) return;
    const { stops, page, name } = this.who; const s = stops[this.n]; const card = this.q('.d-card');
    const copy = document.importNode(s.card, true); copy.querySelectorAll('img').forEach(i => { i.loading = 'eager'; });
    const more = document.createElement('p'); const a = document.createElement('a'); more.className = 'd-more'; a.href = `${page}#${s.id}`; a.textContent = `Open in the ${name} case study`; more.append(a); copy.append(more);
    this.q('.d-what').replaceChildren(copy.querySelector('h3')); card.replaceChildren(copy); card.scrollTop = 0; card.setAttribute('aria-label', s.title);
    const said = `${name}, stop ${this.n + 1} of ${stops.length}${s.date ? `, ${s.date}` : ''}: ${s.title}`; this.said = said; this.q('select').value = this.n; this.q('.d-prev').disabled = !this.n; this.q('.d-next').disabled = this.n === stops.length - 1;
    this.q('.d-list').querySelectorAll('button').forEach((b, i) => { if (i === this.n) { b.setAttribute('aria-current', 'true'); const l = this.q('.d-list'); const top = b.offsetTop; if (top < l.scrollTop + 40 || top + b.offsetHeight > l.scrollTop + l.clientHeight - 40) l.scrollTop = top - l.clientHeight / 2; } else b.removeAttribute('aria-current'); });
  }
  draw(fresh) {
    if (!this.drawn || !this.all) return;
    const gl = this.gl; gl.resize();
    if (this.held !== this.people) { // new routes and pins
      this.held = this.people;
      gl.getSource('route').setData({ type: 'FeatureCollection', features: this.who ? this.who.legs : [] });
      this.pins.forEach(p => p.mark.remove()); this.pins = [];
      this.all.forEach(w => {
        const places = {};
        w.stops.forEach(s => {
          if (!s.at) return; const key = String(s.at);
          if (places[key]) { places[key].stops.push(s.i); return; }
          const el = document.createElement('button'); el.type = 'button'; el.className = 'd-pin'; el.tabIndex = -1; if (this.who) el.setAttribute('aria-label', s.label); else { el.setAttribute('aria-hidden', 'true'); el.setAttribute('aria-label', w.name); } // on the whole map the dots repeat the two names
          const label = document.createElement('span'); label.textContent = s.label; el.append(label);
          const pin = { w, at: s.at, stops: [s.i], el, mark: new lib.Marker({ element: el, anchor: 'center' }).setLngLat(s.at).addTo(gl) };
          // On the whole map a dot does what the name does. Within a story, several stops can share a place: each click takes the next of them.
          el.addEventListener('click', () => { if (!this.who) { view(w.key); return; } this.go(pin.stops.find(i => i > this.n) ?? pin.stops[0]); });
          places[key] = pin; this.pins.push(pin);
        });
        if (!this.who) { const { el, at: place, anchor, offset } = nameTag(w); this.pins.push({ w, stops: [], el, mark: new lib.Marker({ element: el, anchor, offset }).setLngLat(place).addTo(gl) }); }
      });
    }
    // The opening carries the title and the two names, so other names wait until someone looks closer.
    for (const id of ['state', 'country']) gl.setLayoutProperty(id, 'visibility', this.who ? 'visible' : 'none'); // the opening shows land and water, not today's borders
    gl.setLayerZoomRange('city', this.who ? 0 : 5.2, 13); gl.setLayerZoomRange('sea', this.who ? 0 : 5.2, 24);
    const s = this.who?.stops[this.n]; const leg = this.who?.legs.find(l => l.properties.to === this.n);
    for (const likely of [false, true]) gl.setFilter(`here-${likely}`, ['all', ['==', ['get', 'to'], leg ? this.n : -1], ['==', ['get', 'likely'], likely]]);
    // The map's own name for the place steps aside while the stop's label says it, as on the case pages (journey.js).
    for (const id of ['town', 'city']) if (gl.getLayer(id)) gl.setFilter(id, s?.at ? ['all', NAMES[id], ['!=', NAME, s.label]] : NAMES[id]);
    this.pins.forEach(p => p.el.classList.toggle('is-here', p.stops.includes(this.n) && !!this.who));
    const wide = innerWidth > 900; const one = stage.dataset.view !== 'two'; const W = gl.getContainer().clientWidth; const H = gl.getContainer().clientHeight;
    const pad = this.who && wide && one ? { left: this.q('.d-list').offsetWidth, right: this.q('.d-read').offsetWidth + 20, top: 0, bottom: 0 } : { left: 0, right: 0, top: 0, bottom: 0 };
    let to;
    if (s?.at) to = { center: s.at, zoom: s.zoom, padding: pad };
    else {
      const all = around(this.all);
      const room = 60; const extra = { top: Math.min(60, H * .25), bottom: Math.min(50, H * .2) };
      const open = this.who ? { left: pad.left + room, right: pad.right + room, top: extra.top, bottom: extra.bottom + (wide ? 50 : 0) } : openRoom(W, H, wide);
      gl.setPadding({ left: 0, right: 0, top: 0, bottom: 0 });
      const c = gl.cameraForBounds(all, { maxZoom: 11, padding: H < 120 ? 0 : open }) || { center: gl.getCenter(), zoom: gl.getZoom() };
      to = { center: c.center, zoom: c.zoom, padding: { left: 0, right: 0, top: 0, bottom: 0 } };
    }
    if (still.matches || !this.placed) gl.jumpTo(to); else gl.flyTo({ ...to, curve: 1.5, duration: trip(gl, to), essential: true });
    this.placed = true; this.moved = false;
  }
}

const panes = [...document.querySelectorAll('.d-pane')].map(el => new Pane(el));
const at = { adam: 0, jp: 0 }; // each person keeps their stop while the visitor looks elsewhere
const now = () => stage.dataset.view;
const aloud = document.createElement('p'); aloud.className = 'd-aloud'; aloud.setAttribute('aria-live', 'polite'); stage.append(aloud);
const called = document.title;
const titled = () => { document.title = now() === 'open' ? called : `${panes.filter((p, i) => p.who && (!i || now() === 'two')).map(p => p.said).join(' / ')} · ${called}`; };
const keep = push => {
  panes.forEach((p, i) => { if (p.who && (!i || now() === 'two')) at[p.who.key] = p.n; });
  const v = now(); const part = k => `${k}=${at[k] + 1}`;
  const hash = v === 'open' ? '' : `#${v === 'two' ? `${part('adam')}&${part('jp')}` : part(v)}`;
  try { history[push ? 'pushState' : 'replaceState'](null, '', location.pathname + location.search + hash); } catch { /* the address is a convenience */ }
};
const view = (v, set = {}, push = true) => {
  Object.assign(at, set); stage.dataset.view = v;
  stage.querySelectorAll('.d-views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  panes[0].show(v === 'open' ? [WHO.adam, WHO.jp] : [WHO[v === 'two' ? 'adam' : v]], v === 'open' ? 0 : at[v === 'two' ? 'adam' : v]);
  if (v === 'two') panes[1].show([WHO.jp], at.jp);
  early(); if (lib) load(); titled();
  if (push) { // the word just pressed leaves the map, so keep the keyboard's place; not on the list of stops by touch, where Safari on iPhone opens it
    (v === 'open' ? stage.querySelector('.d-who, .d-views button:not([aria-pressed="true"])') : v !== 'two' && innerWidth > 900 ? panes[0].q('.d-list [aria-current]') : matchMedia('(pointer: coarse)').matches ? stage.querySelector('.d-views button:not([aria-pressed="true"])') : panes[0].q('select'))?.focus({ preventScroll: true });
    keep(true); if (innerWidth <= 900) scrollTo({ top: stage.getBoundingClientRect().top + scrollY, behavior: 'instant' });
  }
};
const fromHash = () => {
  const h = new URLSearchParams(location.hash.slice(1)); const set = {};
  // A number past either end opens the nearest stop; the address is then rewritten to what is shown.
  for (const k of ['adam', 'jp']) { const n = Math.round(Number(h.get(k))); if (h.has(k) && Number.isFinite(n)) set[k] = Math.min(Math.max(n, 1), WHO[k].stops.length) - 1; }
  const keys = Object.keys(set); const asked = h.has('adam') || h.has('jp');
  if (!keys.length && location.hash.length > 1 && !asked) return false;
  view(keys.length === 2 ? 'two' : keys[0] || 'open', set, false); if (asked) keep(false); return true;
};
stage.querySelectorAll('.d-views button').forEach(b => b.addEventListener('click', () => view(b.dataset.view)));
addEventListener('popstate', fromHash);
// Contents and "Skip to content" move down the page; the open stop keeps its address.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href$="#project-index"], a[href="#maps"]'); if (!a || now() === 'open' || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const to = document.querySelector(a.hash); if (!to) return;
  e.preventDefault(); e.stopImmediatePropagation(); to.tabIndex = -1; to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'start', behavior: 'instant' });
}, true);
// A picker with its list down keeps Escape for itself; a browser without :open uses up that key before the page sees it.
const listDown = el => { try { return el.matches('select:open'); } catch { return false; } };
// Left and right arrows walk the stops when one person is open, for showing it to a room.
addEventListener('keydown', e => {
  // Escape leaves a person or the comparison for the whole map, also from the stop picker (where Compare puts the focus) unless its list is down.
  if (e.key === 'Escape' && now() !== 'open' && !e.defaultPrevented && !e.target.closest('input, textarea, dialog, [role="dialog"], details[open]') && !listDown(e.target) && !document.querySelector('dialog[open]')) { view('open'); return; }
  if (!['adam', 'jp'].includes(now()) || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, select, textarea, dialog, .d-gl')) return;
  if (e.key === 'ArrowRight') panes[0].go(panes[0].n + 1); else if (e.key === 'ArrowLeft') panes[0].go(panes[0].n - 1);
});
let size = innerWidth; addEventListener('resize', () => { if (innerWidth === size) return; const turned = (innerWidth > 900) !== (size > 900); size = innerWidth; panes.forEach(p => { if (p.drawn && p.el.offsetParent) { if (p.moved && !turned) { p.gl.resize(); return; } p.held = null; p.placed = false; p.draw(); } }); });
const roomed = new ResizeObserver(early); roomed.observe(panes[0].q('.d-map'));
// The names are on the map, so if it can't be drawn they are offered as words.
Object.values(WHO).forEach(w => { const b = document.createElement('button'); b.type = 'button'; b.className = 'd-who-plain'; b.textContent = w.name; b.addEventListener('click', () => view(w.key)); stage.querySelector('.d-views').append(b); });
// The box round a title is for people using the keyboard, not for a click.
addEventListener('pointerdown', () => stage.classList.add('is-pointer'), true); addEventListener('keydown', () => stage.classList.remove('is-pointer'), true);
const fail = error => { console.warn('Maps:', error.message); stage.classList.add('is-mapless'); }; // the stops can still be read
// Each map answers for itself: if the second can't be drawn, the first stays.
const load = () => {
  const first = panes[0].map().then(() => { stage.classList.remove('is-mapless'); }).catch(fail);
  if (now() === 'two') first.then(() => panes[0].drawn && panes[1].map()).then(() => panes[1].el.classList.remove('is-bare')).catch(error => { console.warn('Maps:', error.message); panes[1].el.classList.add('is-bare'); });
};
if (!fromHash()) view('open', {}, false);
import('./vendor/maplibre/maplibre-gl.mjs').then(m => { lib = m; load(); }).catch(fail);

/* The opening: a name and its places light together. */
const light = key => panes[0].pins.forEach(p => p.el.classList.toggle('is-lit', p.w.key === key));
for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
  stage.addEventListener(on, e => { if (now() !== 'open') return; const el = e.target.closest('.d-who, .d-pin'); const pin = el && panes[0].pins.find(p => p.el === el); if (pin) light(pin.w.key); });
  stage.addEventListener(off, e => { if (e.target.closest('.d-who, .d-pin')) light(null); });
}
/* The word after "Ante-": possession, commons, possessive. Once as the map opens, and again when pointed at. */
const word = document.querySelector('.h-word'); const swaps = [...word.querySelectorAll('.h-swap i')]; let turning = false;
const turn = async () => {
  if (turning || still.matches) return; turning = true;
  for (let n = 0; n < swaps.length; n += 1) {
    const was = swaps.findIndex(w => w.classList.contains('is-on'));
    swaps.forEach((w, i) => { w.classList.toggle('is-on', i === n); w.classList.toggle('is-gone', i === was && i !== n); });
    if (n < swaps.length - 1) await new Promise(done => setTimeout(done, 1400));
  }
  turning = false;
};
word.addEventListener('pointerenter', turn);
