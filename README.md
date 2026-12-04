# Recomp Archive

An organized, automatically refreshed archive for **Gen1Recomp**, **Gen2Recomped**, their public mods, **Pokémon FullDex**, and **PKForge**.

The public catalog and bundle builder live at **https://pokmn.orosapp.us**.

## What is here

- `gen1recomp/` — Gen1Recomp releases, source snapshot metadata, and mods arranged by supported game.
- `gen2recomp/` — Gen2Recomped releases, source snapshot metadata, and mods arranged by supported game.
- `Pokemon fulldex/` — the current FullDex release and source snapshot metadata.
- `PKForge/` — the current PKForge release plus its complete published version history.
- `catalog/` — machine-readable normalized catalog, curated community sources, and provenance.
- `site/` — the static catalog, app guide, mod browser, and client-side ZIP bundler.
- `tools/update.mjs` — repeatable catalog/mirror updater.
- `.github/workflows/update-archive.yml` — scheduled updater and archive publisher.

## Binary archive layout

GitHub source repositories reject files larger than 100 MB. Several supported releases exceed that limit, so binaries are stored as assets on two releases in this repository:

- `archive-current` — the newest copy of each app and mod.
- `previous-versions` — replaced files retained for rollback.

Every game folder contains a `mods.json` manifest with the original download, stable mirrored filename, version, compatibility, checksum when published upstream, and provenance. No ROMs, game data, or saves are included.

## Updating

Requires Node.js 20+ and a GitHub token when publishing mirrors.

```powershell
node tools/update.mjs
node tools/update.mjs --download
```

The first command refreshes manifests and the website catalog. `--download` also stages the current artifacts in `.archive-cache/`; the GitHub workflow uploads them to `archive-current`, archives replaced assets, commits metadata changes, and deploys the site.

## Sources and trust

The canonical application sources are [Gen1Recomp](https://github.com/bryanthaboi/gen1recomp), [Gen2Recomped](https://github.com/UNDERdecoded/Gen2Recomped), [FullDex](https://github.com/mamesj/fulldex), and [PKForge](https://github.com/sofianeelhor/PKForge). Mod discovery merges the maintained [Gen1Recomp Mod Index](https://github.com/bryanthaboi/gen1recomp-mod-index), the broader [Gen2Recomp mod index](https://github.com/DuskPromised/gen2recomp-mod-index), and validated projects in `catalog/community-sources.json`. Each item remains the property of its author and retains its upstream license. Review a mod's permissions and license before installing it.

This archive is an independent fan index. It is not affiliated with Nintendo, Game Freak, Creatures, or The Pokémon Company. Bring your own legally obtained game files.
