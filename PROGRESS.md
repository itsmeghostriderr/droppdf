# DropPDF Progress

Current branch: `main` (clean start at `a816bb3`)
Target version: `0.1.8` (latest published release: `v0.1.7`)

## Checklist
- [x] 1. Check `git status`, tags, and GitHub Releases (`v0.1.7` is latest published)
- [x] 2. Create/update `PROGRESS.md`
- [x] 3. Set version to `0.1.8` everywhere
- [x] 4. Create/update `AGENTS.md`
- [x] 5. Update `README.md` from real code
- [x] 6. Run checks (`check:i18n`, `lint`, `test`, `build`, `check:localized-routes`, `check:dist`, desktop check if supported)
- [x] 7. Verify version consistency, languages, routes, PDF/image tools, Encode tools, Arabic RTL, Gujarati OCR, desktop config
- [x] 8. Final report

## Done
- Checked `git status`: clean working tree on `main` (`a816bb3`, up to date with `origin/main`).
- Verified tags: `v0.1.0`–`v0.1.7`. Verified GitHub Releases via `gh release list`: latest published is `DropPDF v0.1.7`.
- Inventoried codebase counts: 22 PDF/image tools (`src/engine/toolsCatalog.ts`), 41 Encode tools (`src/encode/encodeCatalog.ts`), 6 UI languages (`src/i18n/languages.ts`), 3 OCR packs (`eng`, `hin`, `guj`).
- Updated version from `0.1.9` to `0.1.8` in: `package.json`, `package-lock.json` (lines 3 & 9), `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`. Updated `BUILD.md` artifact filenames and tag example from `0.1.7` to `0.1.8`. (Website reads `__APP_VERSION__` from `package.json`; desktop diagnostics reads `CARGO_PKG_VERSION` from `Cargo.toml`.)
- Updated `AGENTS.md` (summary, stack, folder map, real commands, agent rules) while keeping the permanent 24 MiB file-size rule intact.
- Updated `README.md` from real code (22 PDF/image tools, 41 Encode tools, 6 UI languages + Arabic RTL, Gujarati OCR-only note, web/desktop platforms, commands, Cloudflare Workers & Vercel deploy, release steps).
- Verified `dist/assets/index-B_DF2xjP.js` contains `0.1.8` and zero files in `dist/assets/*.js` contain `0.1.9`.
- Confirmed `.github/workflows/*`, `src/i18n/*`, `src/encode/*`, and `tests/*` are untouched.

## Remaining / Manual Testing Needed
- **Rust / Tauri desktop build & check**: Cannot run locally (`cargo` / `rustc` / `tauri` not installed). Verify via GitHub Actions (`rust-check.yml` / `release.yml`) or on Windows/Linux with Rust installed.
- **Manual browser & offline checks** (not exercised by headless tests):
  - Full interactive PDF/image workflows on real large files (OCR accuracy for `eng`/`hin`/`guj`, background-removal ONNX mask brushes, PDF->Word/Excel visual fidelity, AES-256 protect/unlock).
  - Real offline PWA install & airplane-mode reload.
  - Visual Arabic RTL layout review on interactive modals/tool workspaces.
  - Interactive Encode tools requiring binary media playback (audio/video/PDF preview) and clipboard copy.
- **Manual Windows/Linux desktop checks**: Tray launch, Explorer drag ring, multi-monitor DPI clamping, context menu, autostart, `Ctrl+Shift+D` hotkey (see `BUILD.md` Section 6).

## Localization Status
- 6 UI languages preserved: `en`, `hi`, `zh` (`zh-Hans`), `es`, `fr`, `ar` (RTL).
- `npm run check:i18n` passed: 6 languages, 499 keys each, 0 missing/extra/empty; hardcoded UI check passed.
- `tests/i18n.test.ts` and `tests/toolPagesLocalization.test.ts` passed (part of `npm test`).
- `npm run check:localized-routes` passed: 95 routes in 6 languages (570 route states) at desktop and mobile widths.
- Gujarati (`guj`) is OCR-only (`public/tesseract/lang/guj.traineddata.gz`), excluded from UI languages.
- No new localization work performed; no translation files modified.

## Test & Verification Results
- `npm run check:i18n`: **PASS** (6 languages, 499 keys each, 0 missing/extra/empty; hardcoded UI text check passed)
- `npm run lint` (`tsc --noEmit`): **PASS** (exit 0)
- `npm test` (`tsx --test`): **PASS** (**163/163 passed, 0 failed**, ~31.4s)
- `npm run build` (SEO pre/post + Vite + `check:dist`): **PASS** (exit 0; 71 public pages + 3 noindex app shells + `404.html` prerendered)
- `npm run check:dist` (size guard in `postbuild`): **PASS** (265 / 20000 files, 170.41 MiB total, largest file `22.81 MiB` <= `24.00 MiB`)
- `npm run check:localized-routes`: **PASS** (95 routes × 6 languages = 570 route states at desktop & mobile widths)
- Desktop Rust check (`cargo check` / `tauri build`): **NOT RUN** (Rust / `cargo` / `tauri` CLI not installed)

## Known Issues & Notes
- `src-tauri/Cargo.lock` does not exist in this repository.
- `CHANGELOG.md` does not exist in this repository.
- `bun.lock` has no root `"version"` field (root workspace name is `"react-example"`); left untouched to avoid unrelated changes.
- `.github/workflows/release.yml` has default `v0.1.7` (matches latest published release); left untouched per rules.
- `dev-dist/sw.js` had its auto-generated `index.html` revision hash updated (`0.7st6c1v9d38` -> `0.c1fge2qm2og`) during build/verification; left untouched to avoid discarding changes.
- Rust / `cargo` / `tauri` CLI are not installed in this environment.
- `metadata.json` mentions `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` and `.env.example` lists `GEMINI_API_KEY`/`APP_URL` (leftover template files; not modified).

## Log
- **2026-12-23**: Verified repo state, tags, and GitHub Releases (`v0.1.7` latest). Created `PROGRESS.md`.
- **2026-12-23**: Updated version to `0.1.8` in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `BUILD.md`. Updated `AGENTS.md` and `README.md`.
- **2026-12-23**: Ran `check:i18n`, `lint`, `test` (163/163), `build`, `check:dist` (max 22.81 MiB), and `check:localized-routes` (570 states) — all passed. Verified `0.1.8` in `dist/assets/index-B_DF2xjP.js` with no `0.1.9` left. Confirmed localization files and `.github/workflows/*` preserved. Nothing committed, tagged, pushed, deployed, or released.
