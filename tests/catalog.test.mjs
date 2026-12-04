import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const catalog = JSON.parse(await readFile(new URL('../site/data/catalog.json', import.meta.url)));
test('catalog covers every supported Gen1Recomp game', () => assert.deepEqual(catalog.games.map(game => game.id), ['red', 'blue', 'yellow', 'gold', 'silver', 'crystal', 'firered', 'leafgreen', 'ruby', 'sapphire', 'emerald']));
test('every downloadable item has an upstream and stable mirror URL', () => {
  for (const mod of catalog.mods.filter(mod => mod.available)) { assert.match(mod.download, /^https:\/\//); assert.match(mod.mirror, /archive-current/); }
  for (const app of catalog.apps) assert.ok(app.assets.every(asset => asset.download && asset.mirror));
});
test('bundle catalog does not include ROMs', () => assert.equal(JSON.stringify(catalog).match(/\.(gb|gbc|gba|nds|3ds)(\"|\?)/gi), null));
