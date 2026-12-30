// Validate every trip: required fields, photos and routes present, links between trips.
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ctx = vm.createContext({});
const files = ['data.js', 'next.js', 'trips.js', 'hikes.js', 'trips-more.js', 'multi-more.js', 'hikes-more.js', 'drives.js', 'wild.js', 'sights.js', 'thrills.js', 'enrich.js'];
let bad = 0; const err = (...a) => { bad++; console.log('✗', ...a); };
for (const f of files) {
  if (!fs.existsSync(path.join(root, f))) { console.log('– missing', f); continue; }
  try { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }); } catch (e) { err(f, 'does not parse:', e.message); }
}
const get = n => { try { return vm.runInContext(n, ctx); } catch { return null; } };
const PHOTOS = get('PHOTOS'), ROUTES = get('ROUTES'), ENRICH = get('ENRICH') || {};
const groups = { next: get('NEXT') || [], day: [...get('DAY_TRIPS'), ...(get('MORE_DAY_TRIPS') || [])], hike: [...get('HIKES'), ...(get('MORE_HIKES') || [])], drive: get('DRIVES') || [], wild: get('WILD') || [], sight: get('SIGHTS') || [], thrill: get('THRILLS') || [], multi: [...get('MULTI_TRIPS'), ...(get('MORE_MULTI') || [])] };
const all = Object.entries(groups).flatMap(([k, l]) => l.map(t => ({ ...t, ...(ENRICH[t.id] || {}), cat: k })));
const ids = new Set();
const isArr = Array.isArray, ll = p => isArr(p) && p.length === 2 && p[0] > 35 && p[0] < 44 && p[1] > -8 && p[1] < 5;
for (const t of all) {
  const e = (...a) => err(`${t.cat}/${t.id}:`, ...a);
  if (!/^[\w-]+$/.test(t.id || '')) e('bad id');
  if (ids.has(t.id)) e('duplicate id'); ids.add(t.id);
  for (const k of ['title', 'summary', 'cover']) if (typeof t[k] !== 'string' || !t[k]) e('missing', k);
  for (const p of [t.cover, ...(t.photos || [])]) { if (!PHOTOS[p]) e('photo not in data.js:', p); else if (!fs.existsSync(path.join(root, 'img', p + '.jpg'))) e('photo file missing:', p); }
  if (!isArr(t.photos) || t.photos.length < 2) e('needs 2+ photos');
  if (!ROUTES[t.k || t.id]) e('no route line');
  if (!t.cost || typeof t.cost.two !== 'number' || !isArr(t.cost.items)) e('cost missing or malformed');
  if (!isArr(t.best) || !t.best.every(m => Number.isInteger(m) && m >= 1 && m <= 12)) e('best months missing or malformed');
  for (const v of t.videos || []) if (!isArr(v) || !/^[\w-]{11}$/.test(v[0]) || !v[1]) e('bad video', JSON.stringify(v));
  for (const k of ['book', 'links']) for (const b of t[k] || []) if (!isArr(b) || !/^https?:\/\//.test(b[1] || '')) e(`bad ${k} entry`, JSON.stringify(b));
  for (const f of t.facts || []) if (!isArr(f) || f.length !== 2) e('bad fact', JSON.stringify(f));
  if (t.cat === 'multi') {
    for (const k of ['days', 'nights', 'km']) if (typeof t[k] !== 'number') e('missing', k);
    for (const k of ['short', 'bases', 'color', 'weather', 'weatherNote']) if (!t[k]) e('missing', k);
    for (const k of ['days_', 'stopsList', 'pros', 'cons']) if (!isArr(t[k]) || !t[k].length) e('missing', k);
    for (const s of t.stopsList || []) if (!ll(s[1])) e('bad stop', JSON.stringify(s));
    for (const d of t.days_ || []) if (!isArr(d) || d.length !== 3) e('day needs [heading, text, driving]');
    for (const s of t.stays || []) if (!isArr(s) || s.length !== 5) e('stay needs 5 fields', JSON.stringify(s));
    if (!t.timing && !t.christmas) e('missing timing');
    continue;
  }
  if (typeof t.total !== 'number' || (t.total * 2) % 1) e('total must be hours in halves');
  if (!/\d+\s*(h|min)/.test(t.drive || '')) e('drive missing');
  if (!t.where) e('missing where');
  if (!isArr(t.tags)) e('tags missing');
  if (!isArr(t.plan) || t.plan.length < 2) e('plan missing'); else for (const p of t.plan) if (!isArr(p) || p.length !== 4) e('plan row needs 4 fields', JSON.stringify(p).slice(0, 80));
  if (!isArr(t.tips)) e('tips missing');
  if (!isArr(t.stops) || !t.stops.length) e('stops missing'); else for (const s of t.stops) if (!ll(s[1])) e('bad stop', JSON.stringify(s));
  for (const p of t.pairs || []) if (!all.find(x => x.id === p)) e('pairs with unknown id', p);
  if (t.cat === 'next') {
    for (const k of ['when', 'who']) if (!t[k]) e('missing', k);
    for (const k of ['kv', 'todo', 'tables', 'drive_']) if (!isArr(t[k]) || !t[k].length) e('missing', k);
    for (const x of t.tables || []) for (const r of x.rows) if (r.length !== x.cols.length) e('table', x.id, 'row has the wrong number of cells');
  }
  if (t.cat === 'hike') {
    if (!['hike', 'ferrata'].includes(t.type)) e('type'); if (!get('GRADE')[t.grade]) e('grade');
    for (const k of ['dist', 'gain', 'trail']) if (!t[k]) e('missing', k);
    if (t.type === 'ferrata' && !t.kg) e('missing kg'); if (!isArr(t.bring)) e('bring missing');
  } else if (!['easy', 'medium', 'hard'].includes(t.effort)) e('effort must be easy|medium|hard');
}
for (const id of Object.keys(ENRICH)) if (!ids.has(id)) err('enrich.js has unknown id', id);
const used = new Set(all.flatMap(t => [t.cover, ...(t.photos || [])]));
const unused = fs.readdirSync(path.join(root, 'img')).filter(f => f.endsWith('.jpg') && !used.has(f.slice(0, -4)));
console.log(Object.entries(groups).map(([k, l]) => `${k} ${l.length}`).join(' · '), `· total ${all.length}`);
console.log(`${unused.length} photos in img/ not used by a trip` + (process.argv.includes('--unused') ? ': ' + unused.join(' ') : ''));
console.log(bad ? `${bad} problems` : 'all good'); process.exit(bad ? 1 : 0);
