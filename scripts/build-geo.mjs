// Builds local basemap files from Natural Earth (world-atlas). Run: node scripts/build-geo.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { feature, mesh } from 'topojson-client';
const require = createRequire(import.meta.url);
const round = (g, d) => JSON.parse(JSON.stringify(g, (k, v) => (typeof v === 'number' ? +v.toFixed(d) : v)));
for (const res of ['50m', '110m']) {
  const topo = require(`world-atlas/countries-${res}.json`);
  const land = feature(topo, topo.objects.land), borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);
  fs.writeFileSync(`public/geo/land-${res}.json`, JSON.stringify(round(land, res === '50m' ? 3 : 2)));
  fs.writeFileSync(`public/geo/borders-${res}.json`, JSON.stringify(round(borders, res === '50m' ? 3 : 2)));
}
console.log('ok');
