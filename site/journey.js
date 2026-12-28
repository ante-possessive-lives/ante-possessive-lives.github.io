/* The story map as one journey. Scrolling moves a single map: at a stop it rests while the
   card goes by; between stops it pulls back, follows the line, and comes down again.
   The page's own scrolling is never taken over, and nobody has to scroll through the stops to get past them: the map
   waits folded, one short picture, until the reader opens it or arrives by a link to a stop. The layout is set at once; the map itself
   loads when the reader comes near. Without WebGL, the map library or its data, the stops
   are plain text and pictures. Stops are built into the page by tools/build-storymaps.py. Map: MapLibre GL JS, stored in vendor/maplibre;
   data from OpenStreetMap through OpenFreeMap. */
const still = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 900px)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = v => v * v * (3 - 2 * v);

const LAND = '#efebdf';
const name = ['coalesce', ['get', 'name:latin'], ['get', 'name']];
const text = (id, layer, filter, size, color, font, extra = {}) => ({ id, type: 'symbol', source: 'osm', 'source-layer': layer, filter,
  minzoom: extra.min || 0, maxzoom: extra.max || 24,
  layout: { 'text-field': name, 'text-font': [font], 'text-size': size, 'text-max-width': 8, ...extra.layout },
  paint: { 'text-color': color, 'text-halo-color': LAND, 'text-halo-width': 1.4 } });
const road = (id, classes, min, color, widths, opacity = 1) => ({ id, type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: min,
  filter: ['match', ['get', 'class'], classes, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': color, 'line-opacity': opacity, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], ...widths] } });
const STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': LAND } },
    { id: 'wood', type: 'fill', source: 'osm', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-color': '#dfdfcc', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, .35, 12, .7] } },
    { id: 'park', type: 'fill', source: 'osm', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['cemetery', 'pitch'], true, false], paint: { 'fill-color': '#e2e2d0' } },
    { id: 'grass', type: 'fill', source: 'osm', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'grass'], minzoom: 11, paint: { 'fill-color': '#e0e1cd', 'fill-opacity': .8 } },
    { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': '#c5cfcf' } },
    { id: 'stream', type: 'line', source: 'osm', 'source-layer': 'waterway', minzoom: 9, paint: { 'line-color': '#c5cfcf', 'line-width': 1 } },
    { id: 'state', type: 'line', source: 'osm', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#b3ad9b', 'line-width': 1, 'line-dasharray': [3, 3] } },
    { id: 'country', type: 'line', source: 'osm', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#a39d8b', 'line-width': 1.2 } },
    { id: 'building', type: 'fill', source: 'osm', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': '#e3dccb', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 1] } },
    road('road-small', ['minor', 'service'], 12, '#faf7ee', [12, .5, 14, 2.2, 18, 14]),
    road('road-mid', ['secondary', 'tertiary'], 10, '#fbf8f0', [10, .6, 14, 4, 18, 22]),
    road('road-main', ['primary', 'trunk', 'motorway'], 7, '#fdfbf5', [7, .6, 10, 1.4, 14, 5, 18, 26]),
    text('street', 'transportation_name', ['match', ['get', 'class'], ['primary', 'secondary', 'tertiary', 'minor'], true, false], 11.5, '#8b8675', 'Noto Sans Regular', { min: 13.6, layout: { 'symbol-placement': 'line' } }),
    text('sea', 'water_name', ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], 12.5, '#73878a', 'Noto Sans Italic', { layout: { 'text-letter-spacing': .12, 'text-max-width': 6 } }),
    text('town', 'place', ['match', ['get', 'class'], ['town', 'village'], true, false], 12, '#7d7868', 'Noto Sans Regular', { min: 8, max: 13.5, layout: { 'text-anchor': 'top', 'text-offset': [0, .7] } }),
    text('city', 'place', ['==', ['get', 'class'], 'city'], 14, '#595b52', 'Noto Sans Regular', { max: 13, layout: { 'text-anchor': 'top', 'text-offset': [0, .6] } })
  ]
};

const NAMES = Object.fromEntries(STYLE.layers.filter(l => l.id === 'town' || l.id === 'city').map(l => [l.id, l.filter]));

/* The zoom that feels like travel (van Wijk and Nuij, 2003): out until both places are
   near the frame, across, and in, at an even pace. f in 0..1 gives distance covered and zoom. */
const flight = (from, to, size, rho = 1.55) => {
  const px = 512 * 2 ** from.zoom;
  const u1 = Math.hypot(to.x - from.x, to.y - from.y) * px;
  const w0 = size;
  const w1 = size * 2 ** (from.zoom - to.zoom);
  if (u1 < 1e-3) return f => ({ u: f, zoom: from.zoom + (to.zoom - from.zoom) * f });
  const r2 = rho * rho;
  const r = i => { const b = (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * u1 * u1) / (2 * (i ? w1 : w0) * r2 * u1); return Math.log(Math.sqrt(b * b + 1) - b); };
  const r0 = r(0);
  const S = (r(1) - r0) / rho;
  return f => {
    const s = f * S;
    const w = Math.cosh(r0) / Math.cosh(r0 + rho * s);
    return { u: clamp(w0 * ((Math.cosh(r0) * Math.tanh(r0 + rho * s) - Math.sinh(r0)) / r2) / u1), zoom: from.zoom + Math.log2(1 / w) };
  };
};

// Longitude and latitude to the flat map's own 0..1 square.
const flatten = ([lon, lat]) => ({ x: (lon + 180) / 360, y: (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2 });
const unflatten = ({ x, y }) => [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI];

/* Resolves once the map's data is known, without waiting for every tile. The clock runs only
   while the page is in view: browsers pause drawing in a tab that was opened behind another. */
const mapData = map => new Promise((done, fail) => {
  let left = 15; let styled = false; map.once('style.load', () => { styled = true; });
  const tick = setInterval(() => {
    if (styled && map.getSource('osm')?.tiles) { clearInterval(tick); done(); return; }
    if (!document.hidden && (left -= .1) <= 0) { clearInterval(tick); fail(new Error('the map did not load')); }
  }, 100);
});

const start = journey => {
  const stops = [...journey.querySelectorAll('.j-stop')];
  const box = journey.querySelector('.j-map');
  const count = journey.querySelector('.j-count');
  const bar = journey.querySelector('.j-bar');
  const prev = journey.querySelector('.j-prev');
  const next = journey.querySelector('.j-next');
  const skip = journey.querySelector('.j-skip');
  // The count opens a list of the stops, by their own dates and titles.
  const opener = document.createElement('button'); opener.type = 'button'; opener.className = 'j-open';
  opener.setAttribute('aria-expanded', 'false'); opener.title = 'List of stops';
  count.before(opener); opener.append(count);
  const list = document.createElement('ol'); list.className = 'j-list'; list.hidden = true;
  const picks = stops.map(el => {
    const item = document.createElement('li'); const pick = document.createElement('button'); pick.type = 'button';
    const title = el.querySelector('h3'); const date = title.querySelector('.route-stop-date')?.textContent.trim() || '';
    const words = document.createElement('span'); words.textContent = title.textContent.replace(date, '').trim();
    const when = document.createElement('em'); when.textContent = date;
    pick.append(words, when); item.append(pick); list.append(item); return pick;
  });
  opener.after(list);
  const data = stops.map(el => ({ el, card: el.querySelector('.j-card'), label: el.dataset.label, likely: 'likely' in el.dataset,
    date: el.querySelector('.route-stop-date')?.textContent || '', at: el.dataset.lat ? flatten([Number(el.dataset.lon), Number(el.dataset.lat)]) : null, zoom: Number(el.dataset.zoom) - 1 }));
  data.forEach(d => { d.key = d.at ? `${d.at.x},${d.at.y}` : ''; });
  let map = null;
  // The way in, on the folded map.
  const stage = journey.querySelector('.j-stops');
  const enter = document.createElement('button'); enter.type = 'button'; enter.className = 'j-enter';
  const invite = document.createElement('span'); invite.textContent = 'Follow the story';
  const many = document.createElement('em'); many.textContent = `${stops.length} stops`;
  enter.append(invite, ' ', many); box.append(enter);
  let folded = false;

  const xs = data.filter(d => d.at).map(d => d.at.x); const ys = data.filter(d => d.at).map(d => d.at.y);
  const whole = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };

  // Legs: a gentle arc between two different places; repeated trips bend wider so they stay apart.
  const legs = [];
  const trips = {};
  for (let i = 1, last = null; i < data.length; i += 1) {
    last = data[i - 1].at ? data[i - 1] : last;
    if (!last || !data[i].at || Math.hypot(last.at.x - data[i].at.x, last.at.y - data[i].at.y) < 4e-6) continue; // the same place, or within about 100 metres of it
    const a = last.at; const b = data[i].at;
    const pair = [last.key, data[i].key].sort().join('|');
    const n = trips[pair] || 0; trips[pair] = n + 1;
    const bend = .1 + .06 * Math.floor(n / 2);
    const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.classList.toggle('is-likely', last.likely || data[i].likely);
    journey.querySelector('.j-lines').append(path);
    legs.push({ to: i, path, point: t => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y }) });
  }
  const legTo = data.map((d, i) => legs.find(leg => leg.to === i));
  // A key for the dotted lines, shown while one is on the map.
  const key = legs.some(leg => leg.path.classList.contains('is-likely')) ? document.createElement('div') : null;
  if (key) {
    key.className = 'j-key'; key.setAttribute('aria-hidden', 'true');
    key.innerHTML = '<svg width="34" height="8" viewBox="0 0 34 8"><path d="M4 4H30"/></svg>Dotted line: a likely route, not recorded';
    box.append(key);
  }

  const pins = [];
  data.forEach(d => {
    if (!d.at) return;
    let pin = pins.find(p => p.key === d.key);
    if (!pin) {
      const el = document.createElement('div'); el.className = 'j-pin';
      const label = document.createElement('span'); const date = document.createElement('em');
      label.append(d.label, date); el.append(label); journey.querySelector('.j-pins').append(el);
      pin = { key: d.key, el, date, at: d.at };
      pins.push(pin);
    }
    d.pin = pin;
  });

  /* ---------- measurements: where each rest and each trip falls on the page ---------- */
  const end = document.createElement('li'); end.className = 'j-end'; end.setAttribute('aria-hidden', 'true');
  journey.querySelector('.j-stops').append(end);
  let W = 0; let H = 0; let wide = 0; let top = 0; let focus = { x: 0, y: 0 }; let views = []; let flights = []; let keys = [];
  const wholeView = () => {
    const wide = folded || phone.matches ? W - 80 : focus.x * 2 - 120;
    const zoom = Math.log2(Math.min(wide / (whole.right - whole.left), (H - 190) / (whole.bottom - whole.top)) / 512);
    return { x: (whole.left + whole.right) / 2, y: (whole.top + whole.bottom) / 2, zoom: Math.min(zoom, 13) };
  };
  const measure = () => {
    const head = document.querySelector('.site-masthead');
    const stuck = head && getComputedStyle(head).position === 'sticky' ? Math.max(0, head.offsetHeight + (parseFloat(getComputedStyle(head).top) || 0)) : 0;
    journey.style.setProperty('--j-top', `${stuck}px`);
    // Out of the reading column, to the edges of the window.
    const page = document.documentElement.clientWidth;
    journey.style.setProperty('--j-width', `${page}px`);
    journey.style.setProperty('--j-left', `${-journey.parentElement.getBoundingClientRect().left - parseFloat(getComputedStyle(journey.parentElement).paddingLeft) - parseFloat(getComputedStyle(journey.parentElement).borderLeftWidth)}px`);
    W = box.clientWidth; H = box.clientHeight; wide = document.documentElement.clientWidth; map?.resize();
    top = stuck;
    const card = data[0].card.getBoundingClientRect();
    focus = folded ? { x: W / 2, y: H * .45 } : phone.matches ? { x: W / 2, y: H * .32 } : { x: Math.max(220, (card.left - box.getBoundingClientRect().left) * .54), y: H * .5 };
    const all = wholeView();
    views = [...data.map(d => d.at ? { ...d.at, zoom: d.zoom } : all), all];
    const size = Math.min(phone.matches ? W : focus.x * 2, H) * .8;
    flights = views.slice(1).map((view, i) => {
      const same = view.x === views[i].x && view.y === views[i].y && view.zoom === views[i].zoom;
      const miles = Math.hypot(view.x - views[i].x, view.y - views[i].y) * 512 * 2 ** Math.max(view.zoom, views[i].zoom) / size;
      return { at: flight(views[i], view, size), same, run: same ? 0 : clamp(.4 + .12 * Math.log2(1 + miles), .45, 1.4) }; // scroll length, in screens
    });
    if (folded) return; // the stops are put away: nothing more to measure
    const A = .3; const B = .82; // a trip starts when the last card's foot passes A of the screen, and ends as the next card's head reaches B
    data.forEach((d, i) => { d.el.style.setProperty('--gap', i === 0 ? `${H * .5}px` : flights[i - 1].same ? '0px' : `${(flights[i - 1].run + B - A) * H}px`); });
    end.style.setProperty('--end', `${(flights[data.length - 1].run + 1 - A + .55) * H}px`);
    const base = journey.getBoundingClientRect().top;
    const rects = data.map(d => d.card.getBoundingClientRect());
    keys = data.map((d, i) => { const head = rects[i].top - base; const foot = rects[i].bottom - base;
      return { top: head, foot, rest: head - H * (i && flights[i - 1].same ? .42 : B), leave: foot - H * A }; });
    keys.push({ rest: keys[data.length - 1].leave + flights[data.length - 1].run * H });
  };

  /* ---------- from scroll to place ---------- */
  // 4 is "at stop 5"; 4.5 is half way from there to the next.
  const depth = () => top - journey.getBoundingClientRect().top; // how far into the journey the page is
  const where = () => {
    if (folded) return 0;
    const y = depth();
    for (let i = data.length - 1; i >= 0; i -= 1) {
      if (y < keys[i].rest && i > 0) continue;
      if (flights[i].same) return i;
      const v = (y - keys[i].leave) / (keys[i + 1].rest - keys[i].leave);
      return i + clamp(v);
    }
    return 0;
  };
  let goal = null; // the stop Previous or Next is taking the reader to
  let hushed = ''; let shown = -1; let p = 0; let before = 0; let running = false;
  const steps = 96;
  let held = { i: 0, part: 0 }; // where the reader is, in terms that survive a change of size
  const hold = () => {
    if (folded) { held = { i: 0, part: 0 }; return; }
    if (document.documentElement.clientWidth !== wide) return; // the phone is turning: keep the place until the journey is measured again
    const y = depth();
    let i = data.length - 1;
    while (i > 0 && y < keys[i].rest) i -= 1;
    held = { i, part: (y - keys[i].rest) / (keys[i + 1].rest - keys[i].rest), inside: y > 0 && journey.getBoundingClientRect().bottom > 0 };
  };
  const draw = () => {
    bar.style.visibility = depth() > 90 - H ? '' : 'hidden'; // not before the map itself is on screen
    const i = Math.min(Math.floor(p), data.length - 1);
    const f = ease(p - i);
    const from = views[i]; const to = views[i + 1];
    const now = flights[i].at(f);
    const cam = flights[i].same ? from : { x: from.x + (to.x - from.x) * now.u, y: from.y + (to.y - from.y) * now.u, zoom: now.zoom };
    if (![cam.x, cam.y, cam.zoom].every(Number.isFinite)) return; // measured mid-change; the next frame has it
    const px = 512 * 2 ** cam.zoom;
    map?.jumpTo({ center: unflatten({ x: cam.x + (W / 2 - focus.x) / px, y: cam.y + (H / 2 - focus.y) / px }), zoom: cam.zoom });
    const sx = x => focus.x + (x - cam.x) * px; const sy = y => focus.y + (y - cam.y) * px;

    // The trip in hand is drawn as far as the camera has come; older trips show only from a distance.
    const going = legTo[i + 1] && p > i ? i + 1 : 0;
    let latest = null; legs.forEach(leg => { if (leg.to <= p) latest = leg; });
    const far = clamp((11.6 - cam.zoom) / 1.4);
    legs.forEach(leg => {
      const reach = leg.to <= p ? 1 : leg.to === going ? now.u : 0;
      const past = leg !== latest || going || p > data.length - 1 || !data[i].at;
      const main = leg.to === going || !past;
      leg.path.classList.toggle('is-past', !main);
      const opacity = !reach ? 0 : main ? 1 : leg === latest && going ? Math.max(1 - f * 3, far * .5) : far * .5;
      leg.path.style.opacity = opacity;
      if (opacity < .01) { leg.path.style.display = 'none'; return; }
      leg.path.style.display = '';
      let d = '';
      for (let s = 0; s <= steps; s += 1) { const q = leg.point(reach * s / steps); d += `${s ? 'L' : 'M'}${sx(q.x).toFixed(1)} ${sy(q.y).toFixed(1)}`; }
      leg.path.setAttribute('d', d);
    });
    key?.classList.toggle('is-on', legs.some(leg => leg.path.classList.contains('is-likely') && leg.path.style.display !== 'none' && Number(leg.path.style.opacity) > .3));
    const stop = p - i > .86 ? Math.min(i + 1, data.length - 1) : i;
    const resting = p - i < .1 || p - i > .86;
    pins.forEach(pin => {
      pin.el.style.transform = `translate(${sx(pin.at.x)}px,${sy(pin.at.y)}px)`;
      pin.el.classList.toggle('is-ahead', p < .4); // the opening shows every place to come
      pin.el.classList.toggle('is-visited', data.some((d, n) => d.pin === pin && n <= p));
      pin.el.classList.toggle('is-here', resting && p <= data.length - .9 && data[stop].pin === pin);
    });
    if (data[stop].pin) data[stop].pin.date.textContent = data[stop].date;
    // The map's own name for the place steps aside while the stop's label says it.
    const said = resting && data[stop].at ? data[stop].label : '';
    if (said !== hushed && map?.getLayer('city')) { hushed = said; ['town', 'city'].forEach(id => map.setFilter(id, said ? ['all', NAMES[id], ['!=', name, said]] : NAMES[id])); }
    mark(goal ?? stop);
  };
  const mark = stop => {
    if (stop === shown) return;
    shown = stop;
    count.textContent = `Stop ${stop + 1} of ${data.length}`;
    picks.forEach((pick, i) => pick.toggleAttribute('aria-current', i === stop));
    prev.disabled = stop === 0; next.disabled = stop === data.length - 1;
  };

  /* A leap: the land being left is kept as a still picture over the map until the next place has drawn, then dissolves. */
  let sheet = null; let due = 0; let inView = false;
  const lift = () => {
    clearTimeout(due); map?.off('idle', lift);
    if (!sheet) return;
    const old = sheet; sheet = null;
    old.animate({ opacity: [1, 0] }, { duration: 500, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => old.remove());
  };
  const turn = () => {
    if (!map || !inView || !box.classList.contains('is-drawn')) return;
    if (!sheet) {
      map.redraw(); const gl = map.getCanvas();
      const copy = document.createElement('canvas'); copy.width = gl.width; copy.height = gl.height; copy.getContext('2d').drawImage(gl, 0, 0);
      sheet = document.createElement('div'); sheet.className = 'j-sheet'; sheet.append(copy); box.append(sheet);
    }
    clearTimeout(due); map.off('idle', lift); map.once('idle', lift); due = setTimeout(lift, 700);
  };
  const frame = now => {
    const aim = where();
    if (!Number.isFinite(p)) p = aim;
    const gap = aim - p;
    if (Math.abs(gap) > 2.2 || still.matches) {
      // A leap (a link, the scroll bar): cut to the new place instead of racing through the rest.
      if (Math.abs(gap) > .3 && !still.matches) turn();
      p = still.matches ? Math.round(aim) : aim;
    } else if (flights[Math.min(Math.floor(p), data.length - 1)].same && Math.floor(aim) !== Math.floor(p)) p = aim;
    else p += gap * (1 - Math.exp(-clamp(now - before, 0, 50) / 130)); // take the steps out of a mouse wheel
    if (Math.abs(aim - p) < .0004) p = aim;
    before = now;
    hold();
    draw();
    const seen = box.getBoundingClientRect(); inView = seen.bottom > 0 && seen.top < innerHeight;
    if (p !== aim && !(still.matches)) requestAnimationFrame(frame); else running = false;
  };
  const wake = () => { if (running) return; running = true; before = performance.now(); requestAnimationFrame(frame); };

  /* ---------- Previous / Next: the same journey, with the page scrolled for you ---------- */
  let ride = 0;
  const halt = event => {
    if (event?.target.closest?.('.j-prev, .j-next')) return; // another press adds a stop to the ride
    ride += 1; goal = null;
  };
  const go = (n, leap = false) => {
    n = clamp(n, 0, data.length - 1);
    const k = keys[n];
    const riding = goal !== null;
    const aim = n && flights[n - 1].same ? k.top - H * .34 : phone.matches && data[n].at ? k.top - H * .46 : // on a phone the card stops below its place on the map
      Math.max(0, k.foot - k.top < H * .84 ? k.top - Math.max(H * .08, (H - (k.foot - k.top)) / 2) : k.top - H * .08);
    const y0 = scrollY; const y = y0 + aim - depth(); const id = ride += 1;
    if (leap || still.matches) { scrollTo({ top: y, behavior: 'instant' }); return; }
    goal = n; mark(n); // the count answers the press; the map follows
    const ms = riding ? clamp(Math.abs(y - y0) / H * 400, 500, 1400) : clamp(Math.abs(y - y0) / H * 900, 500, 2600);
    let t0 = 0;
    const roll = now => {
      if (id !== ride) return;
      t0 ||= now;
      const v = clamp((now - t0) / ms);
      scrollTo({ top: y0 + (y - y0) * (.5 - Math.cos(Math.PI * v) / 2), behavior: 'instant' });
      if (v < 1) requestAnimationFrame(roll); else { goal = null; wake(); }
    };
    requestAnimationFrame(roll);
  };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(type => addEventListener(type, halt, { passive: true }));
  prev.addEventListener('click', () => go(shown - 1));
  next.addEventListener('click', () => go(shown + 1));

  /* ---------- the list of stops, opened from the count ---------- */
  const listed = open => { list.hidden = !open; opener.setAttribute('aria-expanded', String(open));
    if (open) { const here = picks[shown]; list.scrollTop = here.offsetTop - list.clientHeight / 2; here.focus({ preventScroll: true }); } };
  opener.addEventListener('click', () => listed(list.hidden));
  picks.forEach((pick, i) => pick.addEventListener('click', () => { listed(false); opener.focus({ preventScroll: true }); go(i, true); }));
  list.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); listed(false); opener.focus({ preventScroll: true }); } });
  addEventListener('pointerdown', event => { if (!list.hidden && !list.contains(event.target) && !opener.contains(event.target)) listed(false); });

  // Skip at once: scrolling past the whole journey to leave it would defeat the point.
  skip.addEventListener('click', event => {
    const target = document.querySelector(skip.hash);
    if (!target) return;
    event.preventDefault(); halt(); listed(false); fold(true);
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    scrollTo({ top: target.getBoundingClientRect().top + scrollY - top - 80, behavior: 'instant' });
  });

  // Changing the journey's height must not move a reader who is already past it.
  const holding = change => {
    const after = journey.getBoundingClientRect().bottom;
    change();
    if (after < 0) scrollBy({ top: journey.getBoundingClientRect().bottom - after, behavior: 'instant' });
  };
  // "until-found" keeps the folded stops within reach of the browser's own Find, which opens them.
  const fold = on => {
    if (folded === on) return;
    folded = on;
    holding(() => {
      journey.classList.toggle('is-folded', on);
      if (on) stage.setAttribute('hidden', 'until-found'); else stage.removeAttribute('hidden');
      if (journey.classList.contains('is-live')) measure();
    });
    size = sizeNow(); p = where(); hold(); draw();
  };
  enter.addEventListener('click', () => { fold(false); next.focus({ preventScroll: true }); go(0); });
  stage.addEventListener('beforematch', () => fold(false));
  const linked = () => stops.findIndex(el => `#${el.id}` === location.hash);
  // Before the page's own landing on the link, which needs the stop laid out.
  ['popstate', 'hashchange'].forEach(type => addEventListener(type, () => { if (linked() >= 0 && journey.classList.contains('is-live')) fold(false); }, { capture: true }));
  const toStop = () => {
    const at = linked();
    if (at < 0) return;
    halt(); fold(false);
    scrollBy({ top: keys[at].top - H * (at && flights[at - 1].same ? .34 : .1) - depth(), behavior: 'instant' });
  };

  // While the page is still settling (pictures, fonts), keep a linked stop in place until the reader moves.
  let arriving = linked() >= 0;
  const arrived = () => { arriving = false; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(type => addEventListener(type, arrived, { passive: true, once: true }));
  addEventListener('load', () => { if (arriving) { measure(); toStop(); setTimeout(() => { if (arriving) toStop(); arrived(); }, 1200); } });

  let size = '';
  const sizeNow = () => `${document.documentElement.clientWidth}x${innerHeight}x${journey.offsetHeight}`;
  journey.classList.add('is-live'); if (arriving) holding(measure); else fold(true);
  toStop();
  p = where();
  draw();
  addEventListener('scroll', wake, { passive: true });
  addEventListener('hashchange', toStop);
  const refit = new ResizeObserver(() => {
    if (!box.clientHeight) return; // printing puts the map away; nothing to measure until it is back
    if (sizeNow() === size) return;
    const { i, part } = held; const inside = size && held.inside; // as it was before the text re-wrapped
    holding(measure);
    if (inside) scrollBy({ top: keys[i].rest + part * (keys[i + 1].rest - keys[i].rest) - depth(), behavior: 'instant' }); // the same point of the same stop
    size = sizeNow();
    if (arriving) toStop();
    p = where(); draw(); wake();
  });
  refit.observe(journey);
  refit.observe(document.documentElement);

  const giveUp = error => {
    console.warn('Story map:', error.message);
    refit.disconnect();
    removeEventListener('scroll', wake); removeEventListener('hashchange', toStop);
    clearTimeout(due); sheet?.remove(); sheet = null; map?.remove(); map = null;
    folded = false; journey.classList.remove('is-folded'); stage.removeAttribute('hidden'); enter.remove();
    const at = data[Math.min(Math.floor(p), data.length - 1)].card;
    const inside = depth() > 0 && journey.getBoundingClientRect().bottom > 0;
    const was = at.getBoundingClientRect().top;
    holding(() => journey.classList.remove('is-live'));
    if (inside) scrollBy({ top: at.getBoundingClientRect().top - Math.max(was, top + 20), behavior: 'instant' });
  };
  const load = async () => {
    const { Map } = await import('./vendor/maplibre/maplibre-gl.mjs');
    const it = new Map({ container: journey.querySelector('.j-gl'), style: STYLE, center: [0, 0], zoom: 8, interactive: false, attributionControl: { compact: false }, fadeDuration: 200, maxPitch: 0 });
    map = it;
    draw();
    await mapData(it);
    box.classList.add('is-ready'); whenDrawn(it, () => box.classList.add('is-drawn'));
  };
  // The map and its data are fetched only for readers who come within two screens of it.
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    near.disconnect();
    load().catch(giveUp);
  }, { rootMargin: '200% 0px' });
  near.observe(journey);
};

/* Once the map has drawn, or two seconds after its first piece arrives, whichever comes first. */
export const whenDrawn = (gl, then) => {
  let told = false; const tell = () => { if (!told) { told = true; then(); } };
  gl.once('idle', tell);
  const piece = e => { if (e.tile?.state !== 'loaded') return; gl.off('data', piece); setTimeout(tell, 2000); };
  gl.on('data', piece);
};
export { STYLE, flatten, unflatten, mapData, NAMES, name }; // the home page (home-maps.js) draws the same map

const canDraw = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
if (canDraw() && 'ResizeObserver' in window) document.querySelectorAll('.journey').forEach(start);
