import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DOWNLOAD = process.argv.includes('--download');
const INDEXES = [
  { id: 'gen1', url: 'https://raw.githubusercontent.com/bryanthaboi/gen1recomp-mod-index/main/site/data/index.json', apps: ['gen1recomp'], games: null },
  { id: 'gen2', url: 'https://raw.githubusercontent.com/DuskPromised/gen2recomp-mod-index/main/site/data/index.json', apps: ['gen2recomp'], games: ['gold', 'silver', 'crystal'] }
];
const API = 'https://api.github.com';
const ownerRepo = process.env.GITHUB_REPOSITORY || 'inevitableworry/Gen1recomp-Mod-Database';
const currentBase = `https://github.com/${ownerRepo}/releases/download/archive-current`;
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const gameNames = { red: 'Pokemon Red', blue: 'Pokemon Blue', yellow: 'Pokemon Yellow', gold: 'Pokemon Gold', silver: 'Pokemon Silver', crystal: 'Pokemon Crystal', firered: 'Pokemon FireRed', leafgreen: 'Pokemon LeafGreen', ruby: 'Pokemon Ruby', sapphire: 'Pokemon Sapphire', emerald: 'Pokemon Emerald' };
const groups = { all: Object.keys(gameNames), gen1: ['red', 'blue', 'yellow'], gen2: ['gold', 'silver', 'crystal'], gen3: ['firered', 'leafgreen', 'ruby', 'sapphire', 'emerald'], frlg: ['firered', 'leafgreen'], rse: ['ruby', 'sapphire', 'emerald'] };
const projects = [
  { id: 'gen1recomp', title: 'Gen1Recomp', repo: 'bryanthaboi/gen1recomp', folder: 'gen1recomp', games: Object.keys(gameNames) },
  { id: 'gen2recomp', title: 'Gen2Recomped', repo: 'UNDERdecoded/Gen2Recomped', folder: 'gen2recomp', games: ['gold', 'silver', 'crystal'] },
  { id: 'fulldex', title: 'Pokemon FullDex', repo: 'mamesj/fulldex', folder: 'Pokemon fulldex', games: [] },
  { id: 'pkforge', title: 'PKForge', repo: 'sofianeelhor/PKForge', folder: 'PKForge', games: [] }
];

async function json(url) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'recomp-archive-updater' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response.json();
}
async function jsonOrNull(url) {
  try { return await json(url); } catch (error) { if (String(error.message).startsWith('404 ')) return null; throw error; }
}
const safe = value => String(value).normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
function expandGames(values, fallback) {
  if (!values?.length) return fallback;
  const result = new Set();
  for (const value of values) {
    if (groups[value]) groups[value].forEach(game => result.add(game));
    else if (gameNames[value]) result.add(value);
  }
  return result.size ? [...result] : fallback;
}
const mirrorName = (kind, id, filename) => `${safe(kind)}--${safe(id)}--${safe(filename)}`;
async function download(item) {
  const target = path.join(ROOT, '.archive-cache', 'current', item.mirrorName);
  await mkdir(path.dirname(target), { recursive: true });
  let existing;
  try { existing = JSON.parse(await readFile(`${target}.json`, 'utf8')); } catch {}
  if (existing?.source === item.download && existing?.version === item.version) return;
  if (existing) {
    const prior = path.join(ROOT, '.archive-cache', 'previous versions', safe(existing.version), path.basename(target));
    await mkdir(path.dirname(prior), { recursive: true });
    await rename(target, prior).catch(() => {});
    await rename(`${target}.json`, `${prior}.json`).catch(() => {});
  }
  const response = await fetch(item.download, { redirect: 'follow' });
  if (!response.ok) throw new Error(`Download failed: ${item.download}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(target, bytes);
  await writeFile(`${target}.json`, JSON.stringify({ source: item.download, version: item.version, sha256: createHash('sha256').update(bytes).digest('hex') }, null, 2));
}
async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}
async function releaseProject(project) {
  const release = await json(`${API}/repos/${project.repo}/releases/latest`);
  const assets = release.assets.map(asset => {
    const name = mirrorName(project.id, release.tag_name, asset.name);
    return { name: asset.name, size: asset.size, contentType: asset.content_type, download: asset.browser_download_url, mirrorName: name, mirror: `${currentBase}/${encodeURIComponent(name)}`, digest: asset.digest || null };
  });
  const sourceName = mirrorName(project.id, release.tag_name, 'source.zip');
  assets.push({ name: 'source.zip', size: null, contentType: 'application/zip', download: `https://github.com/${project.repo}/archive/refs/tags/${encodeURIComponent(release.tag_name)}.zip`, mirrorName: sourceName, mirror: `${currentBase}/${encodeURIComponent(sourceName)}`, digest: null, source: true });
  return { ...project, version: release.tag_name, releaseName: release.name, publishedAt: release.published_at, releasePage: release.html_url, assets };
}

async function communityMod(source) {
  const repo = await json(`${API}/repos/${source.repo}`);
  const release = await jsonOrNull(`${API}/repos/${source.repo}/releases/latest`);
  const rootFiles = release ? [] : await jsonOrNull(`${API}/repos/${source.repo}/contents`);
  const asset = release?.assets.find(item => /\.(zip|g1rmod|g1rcart)$/i.test(item.name)) || (Array.isArray(rootFiles) ? rootFiles.find(item => /\.(zip|g1rmod|g1rcart)$/i.test(item.name)) : null);
  const downloadUrl = asset?.browser_download_url || asset?.download_url || null;
  const version = release?.tag_name || repo.pushed_at.slice(0, 10);
  const filename = asset?.name || `${safe(source.id)}-source.zip`;
  const name = mirrorName('community', `${repo.owner.login}-${source.id}-${version}`, filename);
  return { id: `${repo.owner.login}@${source.id}`, title: source.title, author: repo.owner.login, summary: repo.description || '', version, categories: source.categories || [], tags: repo.topics || [], api: null, profile: 'community', permissions: [], dependencies: [], conflicts: [], license: repo.license?.spdx_id || null, games: source.games, apps: source.apps, repo: repo.html_url, releasePage: release?.html_url || repo.html_url, download: downloadUrl, size: asset?.size || null, mirrorName: name, mirror: downloadUrl ? `${currentBase}/${encodeURIComponent(name)}` : null, kind: 'mod', available: Boolean(downloadUrl), catalogSource: 'community-discovery' };
}

const upstreams = await Promise.all(INDEXES.map(async context => ({ ...context, data: await json(context.url) })));
const appData = await Promise.all(projects.map(releaseProject));
const pkforgeHistory = await json(`${API}/repos/sofianeelhor/PKForge/releases?per_page=100`);
const allGames = Object.keys(gameNames);
const indexedMods = upstreams.flatMap(context => [...context.data.mods.map(entry => ({ entry, context, kind: 'mod' })), ...(context.data.carts || []).map(entry => ({ entry, context, kind: 'cart' }))]).map(({ entry, context, kind }) => {
  const games = expandGames(entry.games, context.games || allGames);
  const zip = entry.latest?.zip;
  const version = entry.latest?.version || entry.version;
  const file = zip?.name || `${safe(entry.id)}-${safe(version)}.zip`;
  const name = mirrorName('mod', `${entry.author}-${entry.id}-${version}`, file);
  return { id: `${entry.author}@${entry.id}`, title: entry.title, author: entry.author, summary: entry.summary || '', version, categories: entry.categories || [], tags: entry.tags || [], api: entry.api || null, profile: entry.profile || null, permissions: entry.permissions || [], dependencies: entry.dependencies || [], conflicts: entry.conflicts || [], license: entry.license || null, games, apps: context.apps, repo: entry.repo, releasePage: entry.latest?.url || entry.repo, download: zip?.url || entry.downloadURL || null, size: zip?.size || null, mirrorName: name, mirror: (zip?.url || entry.downloadURL) ? `${currentBase}/${encodeURIComponent(name)}` : null, kind, available: Boolean(zip?.url || entry.downloadURL), catalogSource: context.id };
});
const communitySources = JSON.parse(await readFile(path.join(ROOT, 'catalog', 'community-sources.json'), 'utf8'));
const communityMods = await Promise.all(communitySources.map(communityMod));
const byId = new Map();
for (const mod of [...communityMods, ...indexedMods]) if (!byId.has(mod.id.toLowerCase())) byId.set(mod.id.toLowerCase(), mod);
const mods = [...byId.values()].sort((a, b) => a.title.localeCompare(b.title));
const catalog = { schemaVersion: 2, generatedAt: new Date().toISOString(), sources: upstreams.map(source => ({ id: source.id, url: source.url, generatedAt: source.data.generated_at })), games: allGames.map(id => ({ id, title: gameNames[id] })), apps: appData, mods };
await writeJson(path.join(ROOT, 'catalog', 'catalog.json'), catalog);
await writeJson(path.join(ROOT, 'site', 'data', 'catalog.json'), catalog);
for (const app of appData) {
  await writeJson(path.join(ROOT, app.folder, 'release.json'), app);
  await writeJson(path.join(ROOT, app.folder, 'source', 'source.json'), app.assets.find(asset => asset.source));
  await mkdir(path.join(ROOT, app.folder, 'previous versions'), { recursive: true });
  await writeFile(path.join(ROOT, app.folder, 'previous versions', 'README.md'), '# Previous versions\n\nReplaced builds are retained on the repository’s `previous-versions` release.\n');
}
await writeJson(path.join(ROOT, 'PKForge', 'previous versions', 'releases.json'), pkforgeHistory.map(release => ({
  version: release.tag_name,
  name: release.name,
  publishedAt: release.published_at,
  releasePage: release.html_url,
  assets: release.assets.map(asset => ({ name: asset.name, size: asset.size, download: asset.browser_download_url, digest: asset.digest || null }))
})));
for (const app of appData.filter(app => app.id === 'gen1recomp' || app.id === 'gen2recomp')) {
  for (const game of app.games) {
    const compatible = mods.filter(mod => mod.apps.includes(app.id) && mod.games.includes(game));
    await writeJson(path.join(ROOT, app.folder, gameNames[game], 'mods.json'), compatible);
    await writeFile(path.join(ROOT, app.folder, gameNames[game], 'README.md'), `# ${gameNames[game]}\n\n${compatible.length} indexed mods. See \`mods.json\` for versions, compatibility, provenance, and downloads.\n`);
  }
}
if (DOWNLOAD) {
  const artifacts = [...appData.flatMap(app => app.assets.map(asset => ({ ...asset, version: app.version }))), ...mods.filter(mod => mod.download).map(mod => ({ ...mod, download: mod.download }))];
  let done = 0;
  for (const artifact of artifacts) {
    await download(artifact);
    done += 1;
    if (done % 20 === 0) console.log(`Downloaded ${done}/${artifacts.length}`);
  }
}
console.log(`Cataloged ${mods.length} mods across ${allGames.length} games and ${appData.length} applications.`);
