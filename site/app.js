const catalogUrl = 'https://raw.githubusercontent.com/inevitableworry/Gen1recomp-Mod-Database/main/site/data/catalog.json';
const catalog = await fetch(catalogUrl, { cache: 'no-store' }).then(response => {
  if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);
  return response.json();
}).catch(() => fetch('data/catalog.json').then(response => response.json()));
const $ = selector => document.querySelector(selector);
const formatBytes = bytes => bytes ? `${(bytes / 1048576).toFixed(bytes > 104857600 ? 0 : 1)} MB` : '—';
const appDescriptions = { gen1recomp: 'Native LÖVE recreation spanning Kanto, Johto, and Hoenn with the broadest mod compatibility.', gen2recomp: 'A focused Gen II build for Gold, Silver, and Crystal with desktop, mobile, and console packages.', fulldex: 'One launcher for supported GBA, DS, and 3DS Pokémon games on modern widescreen devices.', pkforge: 'Android save manager, collection tools, Pokéwalker features, and cross-game utilities.' };
const appColors = { gen1recomp: '#1557b7', gen2recomp: '#e64a3c', fulldex: '#6d5cae', pkforge: '#228b61' };

$('#freshness').textContent = `Indexed ${new Date(catalog.generatedAt).toLocaleDateString()}`;
$('#mod-count').textContent = catalog.mods.length;
$('#game-count').textContent = catalog.games.length;
$('#app-count').textContent = catalog.apps.length;

$('#app-grid').innerHTML = catalog.apps.map((app, index) => `
  <article class="app-card" data-number="0${index + 1}" style="--app:${appColors[app.id]}">
    <span class="tag">Current ${app.version}</span><h3>${app.title}</h3><p>${appDescriptions[app.id]}</p>
    <div class="game-list">${app.games.length ? app.games.map(id => `<span>${catalog.games.find(game => game.id === id)?.title.replace('Pokemon ', '')}</span>`).join('') : '<span>Companion utility</span>'}</div>
    <div class="card-actions"><a class="button primary" href="#bundle" data-pick-app="${app.id}">Bundle</a><a class="button" href="${app.releasePage}">Releases ↗</a></div>
  </article>`).join('');

for (const game of catalog.games) $('#game-filter').insertAdjacentHTML('beforeend', `<option value="${game.id}">${game.title}</option>`);
let visibleLimit = 24;
function filteredMods() {
  const q = $('#search').value.trim().toLowerCase();
  const app = $('#app-filter').value;
  const game = $('#game-filter').value;
  const type = $('#type-filter').value;
  const allowed = app === 'gen2recomp' ? new Set(['gold', 'silver', 'crystal']) : null;
  return catalog.mods.filter(mod => (!q || `${mod.title} ${mod.author} ${mod.summary} ${mod.categories.join(' ')}`.toLowerCase().includes(q)) && (game === 'all' || mod.games.includes(game)) && (type === 'all' || mod.kind === type) && (!allowed || mod.games.some(id => allowed.has(id))));
}
function renderMods() {
  const mods = filteredMods();
  $('#result-summary').textContent = `${mods.length} compatible entries · ${mods.filter(mod => mod.available).length} ready to download`;
  $('#mod-grid').innerHTML = mods.slice(0, visibleLimit).map(mod => `<article class="mod-card"><div><div class="mod-top"><div><span class="author">${mod.author}</span><h3>${mod.title}</h3></div><span class="version">${mod.version}</span></div><p>${mod.summary || 'See the upstream repository for details.'}</p></div><div class="chips">${mod.categories.slice(0, 3).map(value => `<span class="chip">${value}</span>`).join('')}${mod.permissions.includes('network') ? '<span class="chip">NETWORK</span>' : ''}</div><div class="mod-foot"><span class="folio">${mod.games.length} GAME${mod.games.length === 1 ? '' : 'S'}</span><a href="${mod.download || mod.repo}">${mod.available ? 'Download' : 'Source'} ↗</a></div></article>`).join('');
  $('#load-more').hidden = visibleLimit >= mods.length;
}
for (const id of ['search', 'app-filter', 'game-filter', 'type-filter']) $(`#${id}`).addEventListener('input', () => { visibleLimit = 24; renderMods(); });
$('#load-more').addEventListener('click', () => { visibleLimit += 24; renderMods(); });
renderMods();

const bundleApps = catalog.apps.filter(app => ['gen1recomp', 'gen2recomp'].includes(app.id));
$('#bundle-app').innerHTML = bundleApps.map(app => `<option value="${app.id}">${app.title} ${app.version}</option>`).join('');
const selectedMods = new Set();
function selectedApp() { return bundleApps.find(app => app.id === $('#bundle-app').value); }
function renderPlatforms() {
  const app = selectedApp();
  const builds = app.assets.filter(asset => !asset.source && !/sha256|\.cer$/i.test(asset.name));
  $('#bundle-platform').innerHTML = builds.map((asset, index) => `<option value="${app.assets.indexOf(asset)}">${asset.name} · ${formatBytes(asset.size)}</option>`).join('');
  $('#bundle-games').innerHTML = app.games.map((id, index) => `<label class="choice"><input type="checkbox" value="${id}" ${index === 0 ? 'checked' : ''}>${catalog.games.find(game => game.id === id).title}</label>`).join('');
  selectedMods.clear(); renderBundleMods();
}
function chosenGames() { return [...document.querySelectorAll('#bundle-games input:checked')].map(input => input.value); }
function compatibleBundleMods() { const games = chosenGames(); const q = $('#bundle-search').value.toLowerCase(); return catalog.mods.filter(mod => mod.available && games.some(game => mod.games.includes(game)) && (!q || `${mod.title} ${mod.author}`.toLowerCase().includes(q))); }
function renderBundleMods() {
  const mods = compatibleBundleMods();
  $('#bundle-mods').innerHTML = mods.map(mod => `<label class="bundle-row"><input type="checkbox" value="${mod.id}" ${selectedMods.has(mod.id) ? 'checked' : ''}><span>${mod.title}<small>${mod.author} · ${mod.version}</small></span><b>${formatBytes(mod.size)}</b></label>`).join('') || '<p class="bundle-row">Choose at least one game to see compatible mods.</p>';
  updateManifest();
}
function updateManifest() {
  const app = selectedApp(); const asset = app.assets[Number($('#bundle-platform').value) || 0]; const mods = catalog.mods.filter(mod => selectedMods.has(mod.id)); const games = chosenGames();
  $('#bundle-title').textContent = `${app.title} pack`;
  $('#bundle-summary').innerHTML = `<ul><li>${asset?.name || 'No platform selected'}</li><li>${games.length} game profile${games.length === 1 ? '' : 's'}</li><li>${mods.length} mod${mods.length === 1 ? '' : 's'}</li></ul>`;
  $('#bundle-size').textContent = formatBytes((asset?.size || 0) + mods.reduce((sum, mod) => sum + (mod.size || 0), 0));
  $('#download-bundle').disabled = !asset || !games.length;
}
$('#bundle-app').addEventListener('change', renderPlatforms);
$('#bundle-platform').addEventListener('change', updateManifest);
$('#bundle-games').addEventListener('change', renderBundleMods);
$('#bundle-search').addEventListener('input', renderBundleMods);
$('#bundle-mods').addEventListener('change', event => { if (event.target.type === 'checkbox') { event.target.checked ? selectedMods.add(event.target.value) : selectedMods.delete(event.target.value); updateManifest(); } });
$('#select-visible').addEventListener('click', () => { for (const mod of compatibleBundleMods()) selectedMods.add(mod.id); renderBundleMods(); });
document.addEventListener('click', event => { const id = event.target.closest('[data-pick-app]')?.dataset.pickApp; if (id) { $('#bundle-app').value = id; renderPlatforms(); } });

async function fetchFile(url, label, completed, total) {
  $('#bundle-status').innerHTML = `Fetching ${label}<div class="progress"><span style="width:${Math.round(completed / total * 100)}%"></span></div>`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${label}: ${response.status}`);
  return response.arrayBuffer();
}
$('#download-bundle').addEventListener('click', async () => {
  const button = $('#download-bundle'); button.disabled = true;
  try {
    const app = selectedApp(); const asset = app.assets[Number($('#bundle-platform').value) || 0]; const mods = catalog.mods.filter(mod => selectedMods.has(mod.id));
    const files = [{ name: `app/${asset.name}`, url: asset.download, label: asset.name }, ...mods.map(mod => ({ name: `mods/${mod.author}-${mod.title}/${mod.download.split('/').pop()}`, url: mod.download, label: mod.title }))];
    const zip = new JSZip();
    zip.file('README.txt', `RECOMP ARCHIVE BUNDLE\n\nApp: ${app.title} ${app.version}\nGames: ${chosenGames().join(', ')}\nMods: ${mods.map(mod => `${mod.title} ${mod.version} by ${mod.author}`).join(', ') || 'none'}\n\nNo ROMs are included. Add legally obtained game files according to the application documentation.\n`);
    let completed = 0;
    for (const file of files) { zip.file(file.name, await fetchFile(file.url, file.label, completed, files.length)); completed += 1; }
    $('#bundle-status').textContent = 'Compressing bundle…';
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `${app.id}-${chosenGames().join('-')}-bundle.zip`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    $('#bundle-status').textContent = `Done — ${files.length} files packed locally.`;
  } catch (error) { $('#bundle-status').textContent = `Bundle failed: ${error.message}. Try the individual download links.`; }
  finally { button.disabled = false; }
});
renderPlatforms();
