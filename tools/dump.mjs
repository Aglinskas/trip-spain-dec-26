// Print every trip as JSON (used by the other tools).
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ctx = vm.createContext({});
for (const f of ['next.js', 'trips.js', 'hikes.js', 'trips-more.js', 'multi-more.js', 'hikes-more.js', 'drives.js', 'wild.js', 'sights.js', 'thrills.js', 'enrich.js'])
  if (fs.existsSync(path.join(root, f))) try { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx); } catch (e) { console.error(f, e.message); }
const g = n => { try { return vm.runInContext(n, ctx) || []; } catch { return []; } };
const E = (() => { try { return vm.runInContext('ENRICH', ctx); } catch { return {}; } })();
const all = [['next', 'NEXT'], ['day', 'DAY_TRIPS'], ['day', 'MORE_DAY_TRIPS'], ['hike', 'HIKES'], ['hike', 'MORE_HIKES'], ['drive', 'DRIVES'], ['wild', 'WILD'], ['sight', 'SIGHTS'], ['thrill', 'THRILLS'], ['multi', 'MULTI_TRIPS'], ['multi', 'MORE_MULTI']]
  .flatMap(([c, n]) => g(n).map(t => ({ ...t, ...(E[t.id] || {}), cat: c })));
console.log(JSON.stringify(all));
