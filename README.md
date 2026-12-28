<!--# <img src="assets/icon0.png" width="64" align="absmiddle"> GT7Patcher-->
# GT7Patcher

[![](https://img.shields.io/static/v1?label=Sponsor&message=%E2%9D%A4&logo=GitHub&color=fe8e86&style=for-the-badge)](https://github.com/sponsors/jimnastic89)
[![ko-fi](https://img.shields.io/badge/ko--fi-%E2%9D%A4-fe8e86?logo=ko-fi&style=for-the-badge)](https://ko-fi.com/C7F829U518)

GT7Patcher is a payload for applying patches to the PS5 version of Gran Turismo 7 at runtime without modifying the game files. It provides a web interface for selecting patches, and can be configured to apply saved patches automatically when the payload starts.

Included patches as of version 0.41:

- Offline mode
- Power Pack and vehicle DLC unlock
- Language, unit, and country flag preferences
- Quick Used and Legend Store Rotation
- Independent front and rear wheel offset dropdowns in GT Auto
- Edit visibility of individual race HUD items from in-game or via web UI
- Unlock debug Settings
- In-game credit editor
- Silence short music jingles (race start, race finish, car purchase)
- Sync game clock to PS5 system clock
- File cleaner to remove old offline patches from game files
- Save Data: move your online career into the Offline Mode save


Configuration is via the web interface on port `7210`, which can be access via a shortcut installed to the PS5's Media tab, or from any device on the same LAN.

Patches only work on a clean version of `PPSA01317` version `01.710.000`. It has only been tested on firmware 12.40, but should work on other firmwares.

## Run

1. Load `GT7Patcher.elf` with a PS5 ELF loader.
2. Open the **GT7Patcher** shortcut installed in the media tab, or browse to `http://PS5_IP:7210/`.
3. Choose the patches and display preferences; changes are saved automatically.
4. Start the patch engine from the web interface.
5. Optional: turn on automatic start to start the engine with the saved settings next time the payload runs.
6. Launch GT7.

The payload and patch engine must be running before GT7 launches. The saved settings and home-screen shortcut persist across reboots, but the payload must be loaded again after each console reboot. Do not run another patch engine at the same time.

## Clean older game files

In **Help**, choose or drop the listed files from a supported older offline-patched PPSA01317 version 01.710.000 dump. Files can be added in several batches from different directories. Only newly added or replaced files are verified; earlier verification results are retained until cleared. The picker filters extensions; exact filenames are checked after selection. Unrelated files are ignored. The converter verifies their SHA-256 hashes and enables **Unpatch files** when it finds at least one supported older file. It warns before generating an incomplete set. Download the generated ZIP and extract its contents over the game folder while GT7 is closed. Keep the original files backed up.

Conversion runs locally in a browser worker. Game files are never uploaded to the payload and the original files are never overwritten. The ZIP contains only verified older files that can be reconstructed, using paths relative to the game root. The three unchanged files (`ampr_emu.index`, `fakelib/libSceAmpr.sprx`, and `fakelib/libScePlayGo.sprx`) are omitted from the converter; leave their existing copies in the installed game. Unknown or modified inputs are rejected. The four additional backport files are optional and are not generated when missing. A desktop browser is recommended for file selection and downloading the roughly 160 MB ZIP.

The file restoration manifest is in `data/cleaner.json`. It identifies supported older patched files and contains the byte-level recipes used to reconstruct clean versions. To regenerate it from private local reference files:

```sh
python3 build_cleaner.py --reference /path/to/GRAN_TURISMO_7_Clean_Backport --old /path/to/PPSA01317-app
```

### Clean a folder from the command line

From the source checkout, run the same cleaner with Node.js 22 or newer. No npm install is needed.

```sh
node clean.js /path/to/game-folder /path/to/restored.zip
```

Point it at the folder containing `eboot.bin`, with the original subfolders intact. The command reads only the files listed for conversion in the manifest. It writes a new ZIP containing only restored files and never overwrites an existing archive. It leaves the source folder untouched.

For unattended use, the command exits with a nonzero status and writes no ZIP if any of the seven required files are missing, a supplied file is unsupported, verification fails or everything is already clean. Run `node --test tests/clean.test.js` to test with synthetic data.

## Move your online career to Offline Mode

Offline Mode starts a new career, but the online game keeps a full copy of your career on the console, in each user's `sce_sdmemory` save. The **Save Data** tab moves it into the Offline Mode save, so your garage, credits and progress carry over.

1. Start GT7 once with Offline Mode on and reach the world map, so the Offline Mode save exists. Close GT7.
2. Open **Save Data**. It lists each user with GT7 saves, their Offline Mode save and the online career it found.
3. Press **Move to Offline Mode**, then start GT7 with Offline Mode on. The game updates the old data to its current format the first time it saves.

![Save Data tab after a move](docs/career/3-moved.png)

Before writing anything, the tab copies the Offline Mode save to `/data/gt7p/career/backups/`. The new save is written into a mounted copy, mounted again and read back, and only then replaces the save. Every backup can be restored, downloaded or deleted from the tab. The online save is only read. It is your career as of the last time GT7 saved it on this console. Two online-only records have no place in Offline Mode and are left out: the queue of changes waiting for the server (`BATCHQUE`) and broadcast data (`BROADCAS`). Liveries and the driver file live in saves of their own, which Offline Mode uses as they are.

If the online save is no longer on the console but you kept a copy of `sdimg_sce_sdmemory` from this console, add it with **Add an online save copy**. Saves from another console cannot be opened. If GT7 rewrote the start of the online save, the tab searches the rest of it for the career and says so; if the online save was written by a newer GT7 than the one installed, it warns before moving.

How it works: `memory.dat` (online) holds records as `{ u32 size; char name[8]; body }`, and Offline Mode's `gt7save.bin` holds the same bodies as `{ u64 index; u32 flag; u32 size; u64 stamp; char name[32]; body }`. The tab keeps the Offline Mode save's order, indexes and stamps and puts in the online body of every record with the same name (`src/career.c`). `make test-career MEMORY=memory.dat OFFLINE=gt7save.bin [EXPECTED=gt7save.bin]` checks the merge on a PC against decrypted saves.

## Build

Install [ps5-payload-sdk](https://github.com/ps5-payload-dev/sdk) at `/opt/ps5-payload-sdk`, then run from WSL or Linux:

```sh
make all
```

The normal development build is written to `build/gt7patcher.elf` with the
optional live-memory inspection and instrumentation API enabled, so the same
payload can be used while investigating the game.

Before packaging a release, run `make release`. This rebuilds the same
`build/gt7patcher.elf` path without the diagnostic API, after which
`python3 package.py` creates the release archive.

To create a release archive:

```sh
python3 package.py
```

## License and acknowledgements

GT7Patcher is licensed under GPL-3.0-only. See [LICENSE](LICENSE).

The GT7 patch definitions were AI-generated and released without author attribution. They build on work by High-Speed007 and PSVIETHOA, with testing credited to Dr.Yenyen. The notification helper is from `ps5-payload-dev/elfldr`; the physical-memory write method is based on `illusionyy/ps-patch-system`; and firmware offsets are derived from ShadowMountPlus by drakmor. The Save Data tab mounts save images the way Garlic SaveMgr by earthonion does. Full notices and retained upstream licenses are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `vendor/`.
