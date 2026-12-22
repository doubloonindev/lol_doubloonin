// scripts/download-lol-assets.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const VERSION = '16.24.1';
const BASE = 'https://ddragon.leagueoflegends.com/cdn';
const OUT_ICONS = 'static/images/lol/icons';
const OUT_SPLASH = 'static/images/lol/splash';

await mkdir(OUT_ICONS, { recursive: true });
await mkdir(OUT_SPLASH, { recursive: true });

const res = await fetch(`${BASE}/${VERSION}/data/en_US/champion.json`);
const { data } = await res.json();
const championIds = Object.keys(data);

console.log(`Found ${championIds.length} champions on patch ${VERSION}`);

for (const id of championIds) {
  const iconUrl = `${BASE}/${VERSION}/img/champion/${id}.png`;
  const splashUrl = `${BASE}/img/champion/splash/${id}_0.jpg`;

  const [iconRes, splashRes] = await Promise.all([fetch(iconUrl), fetch(splashUrl)]);
  if (iconRes.ok) {
    await writeFile(path.join(OUT_ICONS, `${id}.png`), Buffer.from(await iconRes.arrayBuffer()));
  }
  if (splashRes.ok) {
    await writeFile(path.join(OUT_SPLASH, `${id}_0.jpg`), Buffer.from(await splashRes.arrayBuffer()));
  }
}

console.log('Done.');