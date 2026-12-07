// Rebuilds frontend/data/stations.json from the Environment Agency API.
// Run it now and then, from the repository root: node scripts/build-stations.mjs
//
// The API can take ten seconds or more to list its stations, so the page ships
// with a compact copy. Only readings are fetched live.
import { writeFileSync } from 'node:fs';

const API = 'https://environment.data.gov.uk/flood-monitoring';
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const text = (x) => String(list(x)[0] ?? '').trim();
const number = (x) => (Number.isFinite(x) ? x : null);

async function items(path) {
  const response = await fetch(API + path, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return (await response.json()).items;
}

const stations = await items('/id/stations?status=Active&parameter=level&_view=full&_limit=10000');
const latest = await items('/data/readings?latest&parameter=level&_limit=10000');

// Many stations still list measures that stopped years ago. Keep recent ones.
const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
const idOf = (url) => url.split('/').pop();
const live = new Set(latest.filter((r) => r.dateTime > cutoff).map((r) => idOf(text(r.measure))));

const order = ['Stage', 'Tidal Level', 'Groundwater', 'Downstream Stage'];
const rank = (m) => (order.indexOf(m.qualifier) + order.length + 1) % (order.length + 1);

const rows = [];
for (const s of stations) {
  const measures = list(s.measures)
    .filter((m) => m.parameter === 'level' && ['m', 'mASD', 'mAOD'].includes(m.unitName) && live.has(idOf(m['@id'])))
    .map((m) => ({ id: idOf(m['@id']), qualifier: text(m.qualifier), unit: m.unitName }))
    .sort((a, b) => rank(a) - rank(b));
  if (!measures.length) continue;
  const scale = list(s.stageScale)[0] ?? {};
  const low = number(scale.typicalRangeLow);
  const high = number(scale.typicalRangeHigh);
  // The usual range is measured from the station's own zero, so it only fits
  // mAOD readings where that zero is also the Ordnance Datum.
  const ranged = low !== null && high !== null && high > low;
  rows.push([
    text(s.stationReference), text(s.label), text(s.riverName), text(s.town),
    ranged ? [low, high] : null,
    measures.map((m) => [
      m.id, m.qualifier, m.unit,
      ranged && ['Stage', 'Tidal Level'].includes(m.qualifier) && (m.unit !== 'mAOD' || scale.datum === 0) ? 1 : 0,
    ]),
  ]);
}
if (rows.length < 1500) throw new Error(`Only ${rows.length} stations came back, so the old list was kept.`);
rows.sort((a, b) => a[1].localeCompare(b[1], 'en'));

const out = { updated: new Date().toISOString().slice(0, 10), stations: rows };
writeFileSync(new URL('../frontend/data/stations.json', import.meta.url), JSON.stringify(out).replaceAll('],["', '],\n["') + '\n');
console.log(`${rows.length} stations saved`);
