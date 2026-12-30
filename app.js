// Renders the trip tiles, the filters and shortlist, the detail view (#trip/<id>) and the maps.
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const gm = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light';
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const hrs = h => (Math.floor(h) + (h % 1 ? '½' : '')) + ' h';
// A data file that is missing or broken must not take the page down: read each list by name.
const list = n => { try { return (0, eval)(n) || []; } catch (e) { return []; } };
const ENR = (() => { try { return (0, eval)('ENRICH'); } catch (e) { return {}; } })();

const CATS = [
  { k: 'next', label: 'Next up', one: 'Next up', icon: '🎆', v: '--terra', items: list('NEXT') },
  { k: 'day', label: 'Day trips', one: 'Day trip', icon: '🧭', v: '--sea', items: [...DAY_TRIPS, ...list('MORE_DAY_TRIPS')] },
  { k: 'hike', label: 'Hikes & via ferrata', one: 'Hike', icon: '🥾', v: '--olive', items: [...HIKES, ...list('MORE_HIKES')] },
  { k: 'drive', label: 'Scenic drives', one: 'Scenic drive', icon: '🛣️', v: '--ochre', items: list('DRIVES') },
  { k: 'wild', label: 'Animals', one: 'Animals', icon: '🦩', v: '--teal', items: list('WILD') },
  { k: 'sight', label: 'Museums & sights', one: 'Museums & sights', icon: '🔭', v: '--plum', items: list('SIGHTS') },
  { k: 'thrill', label: 'Thrills', one: 'Bookable activity', icon: '🪂', v: '--terra', items: list('THRILLS') },
  { k: 'multi', label: 'Multi-day trips', one: 'Multi-day trip', icon: '🛏', v: '--ink', items: [...MULTI_TRIPS, ...list('MORE_MULTI')] },
];
const CAT = Object.fromEntries(CATS.map(c => [c.k, c]));
const MONTH = new Date().getMonth() + 1;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const driveMin = s => { const h = /(\d+)\s*h/.exec(s || ''), m = /h\s*(\d+)|(\d+)\s*min/.exec(s || ''); return (h ? +h[1] * 60 : 0) + (m ? +(m[1] || m[2]) : 0); };
CAT.hike.items.sort((a, b) => GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade));
CATS.forEach(c => c.items.forEach((t, i) => {
  Object.assign(t, ENR[t.id] || {});
  t.cat = c.k; t.i = i; t.tags = t.tags || []; t.photos = (t.photos || []).filter(p => PHOTOS[p]);
  if (!PHOTOS[t.cover]) t.cover = t.photos[0];
  t.dmin = t.days ? 9999 : driveMin(t.drive);
  t.hours = t.days ? t.days * 24 : t.total;
  t.eur = t.cost && typeof t.cost.two === 'number' ? t.cost.two : null;
  t.text = [t.title, t.where, t.summary, t.bases, c.label, t.tags.join(' ')].join(' ').toLowerCase();
}));
const ALL = CATS.flatMap(c => c.items);
const byId = id => ALL.find(t => t.id === id);
const routeOf = t => ROUTES[t.k || t.id];

// Months as a short label: [10,11,12,1,2,3] → "Oct–Mar".
function bestLabel(b) {
  if (!b || !b.length) return '';
  if (b.length >= 12) return 'All year';
  const on = m => b.includes(((m - 1 + 12) % 12) + 1), out = [];
  for (let m = 1; m <= 12; m++) if (on(m) && !on(m - 1)) { let e = m; while (on(e + 1)) e++; out.push(e === m ? MON[m - 1] : MON[m - 1] + '–' + MON[(e - 1) % 12]); }
  return out.join(', ');
}

/* ---------- shortlist & done, kept in this browser ---------- */
const store = (() => { try { return JSON.parse(localStorage.getItem('spain-trips') || '{}'); } catch (e) { return {}; } })();
const star = new Set((store.star || []).filter(byId)), done = new Set((store.done || []).filter(byId));
const save = () => { try { localStorage.setItem('spain-trips', JSON.stringify({ star: [...star], done: [...done] })); } catch (e) { } };

/* ---------- pieces ---------- */
function photo(name, { label = '', cls = '', lazy = true, alt = '', link = true, dir = '' } = {}) {
  const p = PHOTOS[name];
  if (!p) return `<figure class="ph ${cls}"></figure>`;
  return `<figure class="ph ${cls}"><img src="img/${dir}${name}.jpg" alt="${esc(alt || label)}" ${lazy ? 'loading="lazy"' : ''} width="${p.w}" height="${p.h}">${label ? `<span class="lbl">${esc(label)}</span>` : ''}<figcaption>${link ? `<a href="${p.page}" target="_blank" rel="noopener">${esc(p.credit)}</a>` : `<span style="color:#fff">${esc(p.credit)}</span>`}</figcaption></figure>`;
}
function tiles(m) {
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors' }).addTo(m);
  if (dark) m.getContainer().style.filter = 'brightness(.82) contrast(1.05)';
}
const pin = c => L.divIcon({ className: '', html: `<div class="pin" style="background:${c}"></div>`, iconSize: [14, 14], iconAnchor: [7, 7] });
const num = (n, c) => L.divIcon({ className: '', html: `<div class="num" style="background:${c}">${n}</div>`, iconSize: [22, 22], iconAnchor: [11, 11] });
const homeIcon = L.divIcon({ className: '', html: '<div class="home">⌂</div>', iconSize: [26, 26], iconAnchor: [13, 13] });
const effortChip = e => `<span class="chip ${e === 'easy' ? 'easy' : e === 'medium' ? 'med' : 'hard'}">${EFFORT[e] || e}</span>`;
const GRADE_VAR = { easy: '--olive', moderate: '--ochre', hard: '--terra', vhard: '--plum' };
const gradeChip = g => `<span class="chip g-${g}">${GRADE[g]}</span>`;
const kindLabel = t => t.type === 'ferrata' ? `🧗 Via ferrata ${t.kg}${t.kNote ? ' · ' + t.kNote : ''}` : '🥾 Hike';
const colorOf = t => t.color || css(t.grade ? GRADE_VAR[t.grade] : CAT[t.cat].v);
const eur = t => t.eur === null ? '' : `≈ €${t.eur}`;
function tagChips(t) {
  const T = t.tags, out = [];
  if (t.best && t.best.length < 12) out.push(`<span class="chip ${t.best.includes(MONTH) ? 'now' : 'off'}">${t.best.includes(MONTH) ? 'Good in ' + MON[MONTH - 1] : 'Best ' + bestLabel(t.best)}</span>`);
  if (T.includes('mom')) out.push('<span class="chip">👵 Good with Mom</span>');
  if (T.includes('book')) out.push('<span class="chip">🎟 Book ahead</span>');
  if (T.includes('rain')) out.push('<span class="chip">☔ Rainy day</span>');
  return out.join('');
}

/* ---------- tiles ---------- */
function tileHtml(t) {
  const multi = t.cat === 'multi';
  const pic = multi ? `<div class="tmap"><div class="lm" id="tm-${t.id}"></div></div>`
    : photo(t.cover, { alt: t.title, link: false, dir: 't/' }).replace('</figure>', `<span class="dur">${hrs(t.total)}</span></figure>`);
  let body;
  if (t.cat === 'next') return `<div class="tile wide" id="tile-${t.id}" data-id="${t.id}">
    <a href="#trip/${t.id}">${photo(t.cover, { alt: t.title, link: false, lazy: false }).replace('</figure>', `<span class="dur">${esc(t.when)}</span></figure>`)}<div class="tb">
      <div class="where">${esc(t.who)}</div><h3>${esc(t.title)}</h3><p>${t.summary}</p>
      <div class="meta">${t.kv.slice(2).map(([v, l]) => `<span><b>${v}</b> ${l}</span>`).join('')}</div>
      <span class="btn">Open the plan: times, rooms, buses, map →</span></div></a>
    <span class="donebadge">✓ Done</span>
    <button type="button" class="star" data-star="${t.id}" aria-label="Add to shortlist" title="Shortlist">☆</button></div>`;
  if (multi) body = `<h3>${t.days} days · ${t.nights} nights</h3><div class="name">${esc(t.title)}</div>
      <div class="meta"><span>🚗 ≈ ${t.km} km</span><span>🛏 ${esc(t.bases)}</span>${t.eur !== null ? `<span><b>${eur(t)}</b> for two</span>` : ''}</div>
      <div class="tags">${tagChips(t)}</div>`;
  else body = `<h3>${esc(t.title)}</h3><div class="where">${esc(t.where || '')}</div>
      ${t.cat === 'hike' ? `<div class="meta"><span>${kindLabel(t)}</span></div><div class="meta">${t.type === 'hike' ? `<span><b>${t.dist}</b></span><span>⬆ ${t.gain}</span>` : `<span><b>${t.trail}</b> out</span>`}<span>🚗 ${t.drive}</span>${t.eur !== null ? `<span>${eur(t)}</span>` : ''}</div>`
      : `<div class="meta"><span><b>≈ ${hrs(t.total)}</b> total</span><span>🚗 ${t.drive}</span>${t.boat ? `<span>⛴ ${t.boat} boat</span>` : ''}${t.eur !== null ? `<span><b>${eur(t)}</b> for two</span>` : ''}</div>`}
      <div class="tags">${t.cat === 'hike' ? gradeChip(t.grade) : effortChip(t.effort)}${tagChips(t)}</div>`;
  return `<div class="tile${multi ? ' multi' : ''}" id="tile-${t.id}" data-id="${t.id}"${multi ? ` style="--c:${t.color}"` : ''}>
    <a href="#trip/${t.id}">${pic}<div class="tb">${body}</div></a>
    <span class="donebadge">✓ Done</span>
    <button type="button" class="star" data-star="${t.id}" aria-label="Add to shortlist" title="Shortlist">☆</button></div>`;
}
CATS.forEach(c => {
  const sec = $('#' + c.k); if (!sec) return;
  sec.hidden = !c.items.length;
  const nav = $(`.nav a[href="#${c.k}"]`); if (nav) nav.hidden = !c.items.length;
  $(`#tiles-${c.k}`).innerHTML = c.items.map(tileHtml).join('');
});
const tileMapOpts = { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false };
CAT.multi.items.forEach(t => {
  if (!routeOf(t)) return;
  const m = L.map('tm-' + t.id, tileMapOpts); tiles(m);
  const line = L.polyline(routeOf(t), { color: t.color, weight: 4, opacity: .9 }).addTo(m);
  L.marker(HOME, { icon: homeIcon }).addTo(m);
  t.stopsList.filter(s => s[2]).forEach(s => L.marker(s[1], { icon: num('🛏', t.color) }).addTo(m));
  m.fitBounds(line.getBounds(), { padding: [14, 14] });
});

/* ---------- filters ---------- */
// One state for the whole page (the bar under the menu) plus one tag filter per section.
const F = { q: '', star: false, month: false, drive: 0, cheap: false, mom: false, rain: false, hideDone: false, sort: 'default' };
const SEC = { day: 'all', hike: 'all' };
const SECF = {
  day: [['all', 'All'], ['mom', 'Good with Mom'], ['hike', 'Hiking'], ['coast', 'Coast'], ['town', 'Towns'], ['short', 'Under 8 h']],
  hike: [['all', 'All'], ['hike', 'Hikes'], ['ferrata', 'Via ferrata'], ...GRADE_ORDER.map(g => [g, GRADE[g]])],
};
const secMatch = (t, f) => f === 'all' || (t.cat === 'hike' ? t.type === f || t.grade === f : f === 'short' ? t.total < 8 : t.tags.includes(f));
function visible(t) {
  if (F.q && !F.q.split(/\s+/).every(w => t.text.includes(w))) return false;
  if (F.star && !star.has(t.id)) return false;
  if (F.month && t.best && !t.best.includes(MONTH)) return false;
  if (F.drive && t.dmin > F.drive) return false;
  if (F.cheap && !(t.eur !== null && t.eur <= 40)) return false;
  if (F.mom && !t.tags.includes('mom')) return false;
  if (F.rain && !t.tags.includes('rain')) return false;
  if (F.hideDone && done.has(t.id)) return false;
  return !SEC[t.cat] || secMatch(t, SEC[t.cat]);
}
const SORTS = { default: t => t.i, near: t => t.dmin, cheap: t => t.eur === null ? 1e9 : t.eur, short: t => t.hours };
const ordered = c => [...c.items].sort((a, b) => SORTS[F.sort](a) - SORTS[F.sort](b) || a.i - b.i);
const shown = c => ordered(c).filter(visible);
function apply() {
  let total = 0;
  CATS.forEach(c => {
    if (!c.items.length) return;
    let n = 0;
    ordered(c).forEach((t, i) => {
      const el = $('#tile-' + t.id), v = visible(t);
      el.hidden = !v; el.style.order = i; if (v) n++;
      el.classList.toggle('isdone', done.has(t.id));
      const s = el.querySelector('.star'); s.textContent = star.has(t.id) ? '★' : '☆'; s.setAttribute('aria-pressed', star.has(t.id));
    });
    total += n;
    $(`#count-${c.k}`).textContent = n === c.items.length ? n : `${n} of ${c.items.length}`;
    $(`#none-${c.k}`).hidden = n > 0;
    const nav = $(`.nav a[href="#${c.k}"] i`); if (nav) nav.textContent = n;
  });
  $('#found').textContent = total === ALL.length ? `${total} ideas` : `${total} of ${ALL.length}`;
  $$('#bar [data-t]').forEach(b => b.setAttribute('aria-pressed', !!F[b.dataset.t]));
  $('#bar [data-t="star"]').textContent = `★ Shortlist${star.size ? ' · ' + star.size : ''}`;
  renderShortlist();
}
$('#bar').innerHTML = `
  <input type="search" id="q" placeholder="Search: flamingos, castle, K3…" aria-label="Search trips">
  <button type="button" data-t="star">★ Shortlist</button>
  <button type="button" data-t="month">Good in ${MON[MONTH - 1]}</button>
  <button type="button" data-t="mom">👵 With Mom</button>
  <button type="button" data-t="rain">☔ Rainy day</button>
  <button type="button" data-t="cheap">Under €40 for two</button>
  <button type="button" data-t="hideDone">Hide done</button>
  <select id="fdrive" aria-label="Driving limit"><option value="0">Any driving</option><option value="60">≤ 1 h driving</option><option value="120">≤ 2 h driving</option><option value="180">≤ 3 h driving</option></select>
  <select id="fsort" aria-label="Sort"><option value="default">Sort: suggested</option><option value="near">Least driving first</option><option value="cheap">Cheapest first</option><option value="short">Shortest first</option></select>
  <button type="button" id="lucky">🎲 Surprise me</button>
  <span class="found" id="found"></span>`;
$('#bar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'lucky') { const p = ALL.filter(t => visible(t) && !done.has(t.id)); if (p.length) location.hash = '#trip/' + p[Math.floor(Math.random() * p.length)].id; return; }
  F[b.dataset.t] = !F[b.dataset.t]; apply();
});
$('#q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); apply(); });
$('#fdrive').addEventListener('change', e => { F.drive = +e.target.value; apply(); });
$('#fsort').addEventListener('change', e => { F.sort = e.target.value; apply(); });
Object.keys(SECF).forEach(k => {
  const box = $(`#filters-${k}`);
  box.innerHTML = SECF[k].map(([v, l], i) => `<button type="button" data-f="${v}" aria-pressed="${i === 0}">${l}</button>`).join('');
  const set = f => { SEC[k] = f; box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === f)); apply(); };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(b.dataset.f); });
  if (k === 'hike') $('#ladder').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(b.dataset.f); });
});
$('#ladder').innerHTML = GRADE_ORDER.map(g => {
  const n = CAT.hike.items.filter(t => t.grade === g);
  return `<button type="button" class="rung g-${g}" data-f="${g}"><b>${GRADE[g]} · ${n.length}</b><small>${n.map(t => esc(t.title.split(/ [&·]| via|,/)[0])).join(' · ')}</small></button>`;
}).join('');
$('#alsoHikes').innerHTML = '<span class="muted">Also hiking, under Day trips:</span>' + HIKE_LINKS.map(([id, g]) => `<a class="chip g-${g}" href="#trip/${id}">${esc(byId(id).title)} · ${GRADE[g]}</a>`).join('');

function toggle(set, id) { set.has(id) ? set.delete(id) : set.add(id); save(); apply(); syncDetailButtons(); }
document.addEventListener('click', e => {
  const s = e.target.closest('[data-star]'); if (s) { e.preventDefault(); toggle(star, s.dataset.star); return; }
  const d = e.target.closest('[data-done]'); if (d) { e.preventDefault(); toggle(done, d.dataset.done); }
});

function renderShortlist() {
  const items = ALL.filter(t => star.has(t.id));
  const box = $('#shortlist');
  if (!items.length) { box.innerHTML = '<p class="hint">Nothing here yet. Tap ☆ on any trip to collect the ones you like, then compare them here. The list is kept in this browser.</p>'; return; }
  const sum = items.reduce((a, t) => a + (t.eur || 0), 0);
  box.innerHTML = `<p class="hint"><b>${items.length}</b> shortlisted · about <b>€${sum}</b> for two in fuel, tickets and stays, before food.</p><div class="slist">` + items.map(t => `
    <div class="srow${done.has(t.id) ? ' isdone' : ''}"><a href="#trip/${t.id}">${t.cover ? `<img src="img/t/${t.cover}.jpg" alt="" loading="lazy">` : '<span class="noimg"></span>'}
      <span><b>${esc(t.title)}</b><small>${CAT[t.cat].icon} ${CAT[t.cat].one} · ${t.days ? t.days + ' days · ≈ ' + t.km + ' km' : '≈ ' + hrs(t.total) + ' · 🚗 ' + t.drive}${t.eur !== null ? ' · ' + eur(t) : ''}${t.best && t.best.length < 12 ? ' · ' + bestLabel(t.best) : ''}</small></span></a>
      <button type="button" data-done="${t.id}" title="Mark as done" aria-pressed="${done.has(t.id)}">✓</button><button type="button" data-star="${t.id}" title="Remove">✕</button></div>`).join('') + '</div>';
}

/* ---------- detail view ---------- */
// Justified photo rows: each photo grows in proportion to its aspect ratio, so rows fill edge to edge.
function gallery(t) {
  return `<div class="gal">${t.photos.map((p, i) => {
    const r = Math.min(Math.max(PHOTOS[p].w / PHOTOS[p].h, 1), 2).toFixed(3);
    return photo(p, { lazy: i > 0, alt: t.title, label: (t.captions || {})[p] || '' }).replace('<figure class="ph ', `<figure style="--r:${r}" class="ph `);
  }).join('')}</div>`;
}
// Video thumbnails; a tap swaps in the player, so nothing loads from YouTube until asked.
function videosHtml(t) {
  if (!t.videos || !t.videos.length) return '';
  return `<div><h3 class="h3">Watch first</h3><div class="vids">${t.videos.map(([id, title, ch]) => `
    <div class="vid"><button type="button" class="vthumb" data-yt="${esc(id)}" aria-label="Play: ${esc(title)}"><img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt="" loading="lazy"><span class="play">▶</span></button>
    <a href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener">${esc(title)}</a><small>${esc(ch || 'YouTube')}</small></div>`).join('')}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-yt]'); if (!b) return;
  b.outerHTML = `<div class="vthumb"><iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1" title="Video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
});
let dmap = null, cmap = null;
function mapsRoute(stops) {
  const home = HOME.join(',');
  const wp = stops.map(s => s[1].join(',')).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${home}&destination=${home}&waypoints=${encodeURIComponent(wp)}&travelmode=driving`;
}
function pairsHtml(t) {
  const p = (t.pairs || []).map(byId).filter(Boolean);
  if (!p.length) return '';
  return `<div class="pairs"><span class="muted">Combine on back-to-back days with:</span>${p.map(x => `<a class="chip" href="#trip/${x.id}">${esc(x.title)}</a>`).join('')}</div>`;
}
function prevNext(t) {
  let l = shown(CAT[t.cat]); if (!l.includes(t)) l = ordered(CAT[t.cat]);
  if (l.length < 2) return '';
  const i = l.indexOf(t), p = l[(i - 1 + l.length) % l.length], n = l[(i + 1) % l.length];
  return `<div class="pn"><a id="prev" href="#trip/${p.id}">← ${esc(p.title)}</a><span class="muted">${i + 1} of ${l.length} · ${CAT[t.cat].label}</span><a id="next" href="#trip/${n.id}">${esc(n.title)} →</a></div>`;
}
const planHtml = t => `<div style="display:grid;gap:10px"><h3 class="h3" style="margin-top:0">Itinerary</h3>
  <ol class="plan">${t.plan.map(([time, h, p, d]) => `<li><div class="t">${time}</div><div><b class="h">${h}</b>${p ? `<p>${p}</p>` : ''}${d ? `<div class="drv">${d}</div>` : ''}</div></li>`).join('')}</ol></div>`;
const noteBox = (title, items, c) => items && items.length ? `<div class="notes"${c ? ` style="border-left-color:${c}"` : ''}><h3>${title}</h3><ul>${items.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
function costBox(t) {
  if (!t.cost) return '';
  return `<div class="notes cost"><h3>What it costs${t.cost.head ? ` <span>${t.cost.head}</span>` : t.eur !== null ? ` <span>≈ €${t.eur} for two</span>` : ''}</h3>
    <table>${(t.cost.items || []).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <p class="small muted">${t.cost.note || 'Two adults sharing one car, food not counted. Fuel at about €0.10 per km.'}${t.checked ? ' Prices checked ' + t.checked + '.' : ''}</p></div>`;
}
function whenBox(t) {
  if (!t.best && !t.seasonNote) return '';
  const b = t.best || [];
  return `<div class="notes when"><h3>When to go${b.length ? ` <span>${bestLabel(b)}</span>` : ''}</h3>
    ${b.length ? `<div class="months">${MON.map((m, i) => `<span class="${b.includes(i + 1) ? 'on' : ''}${i + 1 === MONTH ? ' cur' : ''}">${m[0]}</span>`).join('')}</div>` : ''}
    ${t.seasonNote ? `<p>${t.seasonNote}</p>` : ''}</div>`;
}
function bookBox(t) {
  if (!t.book || !t.book.length) return '';
  return `<div class="notes book"><h3>Book</h3><ul>${t.book.map(([l, u, n]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>${n ? ` <span class="muted">· ${n}</span>` : ''}</li>`).join('')}</ul></div>`;
}
const sourcesHtml = t => t.links && t.links.length ? `<p class="srcline">Sources: ${t.links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a>`).join(' · ')}</p>` : '';
const mapButtons = t => `<div class="dmap" id="dmap"></div>
  <div class="btnrow"><a class="btn" href="${mapsRoute(t.stops.slice(0, 9))}" target="_blank" rel="noopener">Open the route in Google Maps ↗</a>${t.stops.map(s => `<a class="btn ghost" href="${gm(s[2] || s[0])}" target="_blank" rel="noopener">${esc(s[0])} ↗</a>`).join('')}</div>`;
const kvExtra = t => `${t.eur !== null ? `<div><b>≈ €${t.eur}</b><span>for two, before food</span></div>` : ''}${t.best ? `<div><b>${bestLabel(t.best)}</b><span>best months</span></div>` : ''}`;
const facts = t => (t.facts || []).map(([v, l]) => `<div class="fact"><b>${v}</b><span>${l}</span></div>`).join('');

function dayDetail(t) {
  const c = CAT[t.cat], col = css(c.v);
  return `
  <p class="eyebrow" style="color:${col}">${c.icon} ${c.one} from Torrevieja · ${esc(t.where)}</p>
  <h2>${esc(t.title)}</h2>
  <div class="kv"><div style="border-top:3px solid ${col}"><b>≈ ${hrs(t.total)}</b><span>door to door</span></div><div><b>${t.drive}</b><span>driving${t.boat ? ' + ' + t.boat + ' boat' : ''}</span></div>${facts(t)}<div><b>${EFFORT[t.effort] || t.effort}</b><span>effort</span></div>${kvExtra(t)}<div><b>${t.tags.includes('mom') ? 'Yes' : 'Better without'}</b><span>with Mom</span></div></div>
  <p class="lead">${t.summary}</p>
  ${gallery(t)}
  ${videosHtml(t)}
  <div class="tw" style="--c:${col}">
    ${planHtml(t)}
    <div style="display:grid;gap:14px;align-content:start">
      ${mapButtons(t)}
      ${bookBox(t)}
      ${noteBox('Good to know', t.tips)}
      ${costBox(t)}
      ${whenBox(t)}
    </div>
  </div>
  ${sourcesHtml(t)}
  ${pairsHtml(t)}
  ${prevNext(t)}`;
}
// The trip coming up: a to-do list first, then the plan, then tables for rooms, tickets and routes.
const tableHtml = x => `<div class="tbl" id="${x.id}"><h3 class="h3">${x.title}</h3><div class="tblwrap"><table class="stays"><thead><tr>${x.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>
  ${x.rows.map(r => `<tr${r.join('').includes('★') && x.rows.length > 2 ? ' class="pick"' : ''}>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${x.note ? `<p class="small muted">${x.note}</p>` : ''}</div>`;
function nextDetail(t) {
  const c = CAT[t.cat], col = css(c.v);
  return `
  <p class="eyebrow" style="color:${col}">${c.icon} ${c.one} · ${esc(t.when)} · ${esc(t.where)}</p>
  <h2>${esc(t.title)}</h2>
  <div class="kv">${t.kv.map(([v, l], i) => `<div${i ? '' : ` style="border-top:3px solid ${col}"`}><b>${v}</b><span>${l}</span></div>`).join('')}</div>
  <p class="lead">${t.summary}</p>
  ${noteBox('Still to do', t.todo, col)}
  ${gallery(t)}
  <div class="tw" style="--c:${col}">
    <div class="longt">${planHtml(t)}</div>
    <div style="display:grid;gap:14px;align-content:start">
      <h3 class="h3" style="margin-top:0">Granada close-up</h3>
      <div class="dmap" id="cmap"></div>
      <h3 class="h3">The whole route</h3>
      <div class="dmap" id="dmap"></div>
      <div class="btnrow"><a class="btn" href="${mapsRoute(t.drive_.map(i => t.stops[i]))}" target="_blank" rel="noopener">Open the route in Google Maps ↗</a>${t.stops.map(s => `<a class="btn ghost" href="${gm(s[2] || s[0])}" target="_blank" rel="noopener">${esc(s[0])} ↗</a>`).join('')}</div>
    </div>
  </div>
  ${t.tables.map(tableHtml).join('')}
  <div class="grid2">${noteBox('Good to know', t.tips)}${costBox(t)}</div>
  ${sourcesHtml(t)}`;
}
function hikeDetail(t) {
  const c = css(GRADE_VAR[t.grade]), fer = t.type === 'ferrata';
  return `
  <p class="eyebrow" style="color:${c}">${fer ? 'Via ferrata' : 'Hike'} from Torrevieja · ${esc(t.where)}</p>
  <h2>${esc(t.title)}</h2>
  <div class="kv"><div style="border-top:3px solid ${c}"><b style="color:${c}">${GRADE[t.grade]}</b><span>${fer ? 'grade ' + t.kg + (t.kNote ? ' · ' + t.kNote : '') : 'difficulty'}</span></div><div><b>${t.dist}</b><span>${fer ? 'route' : 'distance'}</span></div><div><b>${t.gain}</b><span>${fer ? 'access' : 'climb'}</span></div><div><b>${t.trail}</b><span>${fer ? 'on the mountain' : 'walking'}</span></div><div><b>≈ ${hrs(t.total)}</b><span>door to door · 🚗 ${t.drive}</span></div>${kvExtra(t)}</div>
  <p class="lead">${t.summary}</p>
  ${gallery(t)}
  ${videosHtml(t)}
  <div class="tw" style="--c:${c}">
    ${planHtml(t)}
    <div style="display:grid;gap:14px;align-content:start">
      ${mapButtons(t)}
      ${bookBox(t)}
      ${noteBox('Good to know', t.tips, c)}
      ${noteBox('Bring', t.bring, c)}
      ${costBox(t)}
      ${whenBox(t)}
    </div>
  </div>
  ${sourcesHtml(t)}
  ${pairsHtml(t)}
  ${prevNext(t)}`;
}
function multiDetail(t) {
  const timing = t.timing || [t.christmas, t.shorter].filter(Boolean);
  return `
  <p class="eyebrow" style="color:${t.color}">Multi-day trip from Torrevieja · ${t.days} days, ${t.nights} nights</p>
  <h2>${esc(t.title)}</h2>
  <div class="kv"><div style="border-top:3px solid ${t.color}"><b>${t.days} days</b><span>${t.nights} nights</span></div><div><b>≈ ${t.km} km</b><span>driving, round trip</span></div><div><b>${t.weather}</b><span>${t.weatherNote}</span></div><div><b>${t.bases.split('·').length} base${t.bases.includes('·') ? 's' : ''}</b><span>${esc(t.bases)}</span></div>${kvExtra(t)}</div>
  <p class="lead">${t.summary}</p>
  ${gallery(t)}
  ${videosHtml(t)}
  <div class="tw" style="--c:${t.color}">
    <div style="display:grid;gap:10px"><h3 class="h3" style="margin-top:0">Day by day</h3>
      <ol class="days">${t.days_.map(([h, p, d], i) => `<li><div class="d">Day ${i + 1}</div><div><b>${h}</b><p>${p}</p><div class="drv">${d}</div></div></li>`).join('')}</ol>
      ${noteBox('Timing', timing)}
      ${noteBox('Good to know', t.tips)}
    </div>
    <div style="display:grid;gap:14px;align-content:start">
      <div class="dmap" id="dmap"></div>
      <div class="btnrow"><a class="btn" style="background:${t.color}" href="${mapsRoute(t.stopsList.slice(0, 9))}" target="_blank" rel="noopener">Open the route in Google Maps ↗</a></div>
      ${bookBox(t)}
      ${t.stays && t.stays.length ? `<div class="tblwrap"><table class="stays"><thead><tr><th>Area</th><th>Place to stay (example)</th><th>/night</th></tr></thead><tbody>
        ${t.stays.map(([a, u, n, d, p]) => `<tr><td>${esc(a)}</td><td><a href="${u}" target="_blank" rel="noopener">${esc(n)}</a><br><span class="muted">${esc(d)}</span></td><td class="n">${p}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small muted">${t.christmas ? 'Prices from an Airbnb search on 18 Nov 2026 for 3 adults, before fees.' : 'Example prices' + (t.checked ? ' found on ' + t.checked : '') + ', for two.'} Use them for scale, not as a booking.</p>` : ''}
      ${costBox(t)}
      ${whenBox(t)}
      <div class="pc"><div><h4>👍 Why</h4><ul>${t.pros.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h4>👎 Watch out</h4><ul>${t.cons.map(x => `<li>${x}</li>`).join('')}</ul></div></div>
    </div>
  </div>
  ${sourcesHtml(t)}
  ${prevNext(t)}`;
}
function drawCityMap(t) {
  if (cmap) { cmap.remove(); cmap = null; }
  if (!t.city || !$('#cmap')) return;
  cmap = L.map('cmap', { scrollWheelZoom: false }); tiles(cmap);
  // A stop's fourth field says which side its label goes on, so labels don't cover other pins.
  t.stops.slice(0, t.city).forEach((s, i) => L.marker(s[1], { icon: num(i + 1, colorOf(t)) })
    .bindTooltip(esc(s[0].split(' (')[0]), { permanent: true, direction: s[3] || 'right', offset: { left: [-10, 0], top: [0, -10] }[s[3]] || [10, 0] })
    .bindPopup(`<b>${esc(s[0])}</b><br><a href="${gm(s[2] || s[0])}" target="_blank" rel="noopener">Open in Google Maps ↗</a>`).addTo(cmap));
  cmap.fitBounds(L.latLngBounds(t.stops.slice(0, t.city).map(s => s[1])), { padding: [34, 34] });
}
function drawDetailMap(t) {
  drawCityMap(t);
  if (dmap) { dmap.remove(); dmap = null; }
  dmap = L.map('dmap', { scrollWheelZoom: false }); tiles(dmap);
  const color = colorOf(t), r = routeOf(t);
  const b = L.latLngBounds([HOME]);
  if (r) b.extend(L.polyline(r, { color, weight: 4, opacity: .9 }).addTo(dmap).getBounds());
  L.marker(HOME, { icon: homeIcon, zIndexOffset: 1000 }).bindPopup('<b>Torrevieja</b><br>Mom’s house').addTo(dmap);
  const stops = t.stops || t.stopsList;
  stops.forEach((s, i) => {
    const q = t.stops ? s[2] || s[0] : s[0];
    const icon = t.stops ? num(i + 1, color) : (s[2] ? num('🛏', color) : pin(color));
    L.marker(s[1], { icon }).bindPopup(`<b>${esc(s[0])}</b><br><a href="${gm(q)}" target="_blank" rel="noopener">Open in Google Maps ↗</a>`).addTo(dmap);
    b.extend(s[1]);
  });
  if (t.id === 'tabarca') L.polyline([stops[0][1], stops[1][1]], { color, weight: 3, dashArray: '6 6' }).addTo(dmap);
  dmap.fitBounds(b, { padding: [20, 20] });
}
const detail = $('#detail');
const TITLE = document.title;
let current = null;
function syncDetailButtons() {
  if (!current) return;
  const s = $('#dstar'), d = $('#ddone');
  s.dataset.star = d.dataset.done = current.id;
  s.textContent = star.has(current.id) ? '★ Shortlisted' : '☆ Shortlist'; s.setAttribute('aria-pressed', star.has(current.id));
  d.textContent = done.has(current.id) ? '✓ Done' : 'Mark done'; d.setAttribute('aria-pressed', done.has(current.id));
}
function route() {
  const m = location.hash.match(/^#trip\/([\w-]+)/);
  const t = m && byId(m[1]);
  current = t || null;
  if (!t) {
    document.title = TITLE;
    if (!detail.hidden) { detail.hidden = true; document.body.classList.remove('locked'); if (dmap) { dmap.remove(); dmap = null; } }
    return;
  }
  $('#dcrumb').textContent = CAT[t.cat].label;
  $('#dbody').innerHTML = t.cat === 'next' ? nextDetail(t) : t.cat === 'hike' ? hikeDetail(t) : t.cat === 'multi' ? multiDetail(t) : dayDetail(t);
  detail.hidden = false; document.body.classList.add('locked'); detail.scrollTop = 0;
  document.title = t.title + ' · Spain from Torrevieja';
  syncDetailButtons();
  drawDetailMap(t);
}
function closeDetail() {
  // Drop the #trip/... hash without scrolling: the list underneath kept its scroll position.
  history.pushState(null, '', location.pathname + location.search);
  route();
}
$('#back').addEventListener('click', closeDetail);
// Links to a table inside the open trip: scroll there, but leave the #trip/... address alone.
$('#dbody').addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), x = a && !a.hash.startsWith('#trip/') && $('#dbody').querySelector(a.hash);
  if (x) { e.preventDefault(); x.scrollIntoView({ behavior: 'smooth' }); }
});
addEventListener('keydown', e => {
  if (detail.hidden || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape') closeDetail();
  const a = e.key === 'ArrowLeft' ? $('#prev') : e.key === 'ArrowRight' ? $('#next') : null;
  if (a) location.hash = a.getAttribute('href');
});
addEventListener('hashchange', route);

/* ---------- header numbers, multi-day comparison ---------- */
$('#facts').innerHTML = `<li><b>${ALL.length}</b><span>ideas</span></li>` + CATS.filter(c => c.items.length).map(c => `<li><a href="#${c.k}"><b>${c.items.length}</b><span>${c.icon} ${c.label}</span></a></li>`).join('');
$('#cmp').innerHTML = `<thead><tr><th></th><th>Length</th><th>Driving</th><th>Best months</th><th>For two</th><th>Sleep in</th></tr></thead><tbody>` + CAT.multi.items.map(t => `
  <tr><th><a href="#trip/${t.id}" style="color:${t.color};text-decoration:none">${esc(t.short)}</a></th><td>${t.days} days</td><td>≈ ${t.km} km</td><td>${t.best ? bestLabel(t.best) : '—'}</td><td>${t.eur !== null ? '≈ €' + t.eur : '—'}</td><td>${esc(t.bases)}</td></tr>`).join('') + '</tbody>';

apply();
route();

/* ---------- overview map ---------- */
(function () {
  const m = L.map('ovmap', { scrollWheelZoom: false }); tiles(m);
  const ov = {};
  CATS.forEach(c => {
    if (!c.items.length) return;
    const g = L.layerGroup().addTo(m);
    if (c.k === 'multi') {
      c.items.forEach(t => routeOf(t) && L.polyline(routeOf(t), { color: t.color, weight: 4, opacity: .8 }).bindPopup(`<b>${esc(t.title)}</b><br>${t.days} days · ≈ ${t.km} km<br><a href="#trip/${t.id}">Open the trip →</a>`).addTo(g));
      ov[`<span style="color:${css('--muted')}">━</span> ${c.label}`] = g;
      return;
    }
    c.items.forEach(t => {
      const s = t.stops[t.stops.length > 1 && t.id !== 'tabarca' ? 0 : t.stops.length - 1];
      const sub = t.cat === 'hike' ? `${t.type === 'ferrata' ? 'Via ferrata ' + t.kg : 'Hike'} · ${GRADE[t.grade]}` : `≈ ${hrs(t.total)}`;
      L.marker(s[1], { icon: pin(colorOf(t)) }).bindPopup(`<b>${esc(t.title)}</b><br>${c.icon} ${sub} · ${t.drive} driving${t.eur !== null ? ' · ' + eur(t) : ''}<br><a href="#trip/${t.id}">Open the trip →</a>`).addTo(g);
    });
    ov[`<span style="color:${css(c.v)}">●</span> ${c.icon} ${c.label}`] = g;
  });
  const evG = L.layerGroup().addTo(m);
  EVENTS.forEach(e => L.marker(e.ll, { icon: pin('#888') }).bindPopup(`<b>${esc(e.t)}</b><br>${esc(e.s)}<br><a href="${gm(e.q)}" target="_blank" rel="noopener">Open in Google Maps ↗</a>`).addTo(evG));
  ov['<span style="color:#888">●</span> Dec ’26 events'] = evG;
  L.marker(HOME, { icon: homeIcon, zIndexOffset: 1000 }).bindPopup('<b>Torrevieja</b><br>Mom’s house').addTo(m);
  L.control.layers(null, ov, { collapsed: innerWidth < 700 }).addTo(m);
  m.fitBounds([[36.7, -3.2], [40.5, 0.5]]);
})();
