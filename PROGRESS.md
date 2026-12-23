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

---

## 2026-12-23 — Code Review (Read-Only)

Scope: **Read-only code review** (no app code, framework, project structure, or Cloudflare config modified). Waiting for user approval before fixing anything.

### Review Results (Items 1–9)

| # | Requirement | Status | Proof (Files & Lines) |
|---|---|---|---|
| 1 | Version `0.1.8` everywhere, and no `0.1.9` left | **Partly done** | **No `0.1.9` found anywhere.** `0.1.8` is set in `package.json:4`, `package-lock.json:3,9` (synced from GitHub `main`), `src-tauri/Cargo.toml:3`, `src-tauri/tauri.conf.json:4`, `AGENTS.md:4`, `README.md:8`, `BUILD.md:94-95,115-116,152`. Website reads `__APP_VERSION__` from `package.json` via `src/config/releases.ts:12-13`. **Note:** `.github/workflows/release.yml:10,12,38` still defaults to `'v0.1.7'` (matches latest published release `v0.1.7`). `src-tauri/Cargo.lock` and `CHANGELOG.md` do not exist. |
| 2 | All six languages translate every page; Arabic RTL; Gujarati OCR kept | **Partly done** | 6 UI locales (`en`, `hi`, `zh`/`zh-Hans`, `es`, `fr`, `ar`) defined in `src/i18n/languages.ts:1-89`; Arabic sets `dir: 'rtl'` and `src/App.tsx:289-290` syncs `document.documentElement.lang` and `dir`. `npm run check:i18n` passes (499 keys × 6 locales, 0 missing/extra/empty; hardcoded UI check passed). `tests/toolPagesLocalization.test.ts` confirms all 22 public tool pages are localized. Gujarati OCR pack kept in `public/tesseract/lang/guj.traineddata.gz` (plus `eng`, `hin`). **Gap:** `src/components/RingPopover.tsx` still has untranslated hardcoded strings (`files (`, `Hide password`/`Show password`, `Extract these pages as one file`, `One file per range`, `Every page`, `Width`/`Height`/`Longest`, `Percent (e.g. 50)`/`Pixels (e.g. 1920)`, `Height (px)`/`Width (px)`, `Running...`/`Run` at lines `107, 235, 310, 325-327, 535-537, 581, 606, 729`). |
| 3 | All ring tool modals are draggable | **Partly done** | `src/components/DraggableModal.tsx:23-208` implements pointer drag (mouse/touch/pen), move cursor, viewport clamping on resize/ResizeObserver, interactive-element exclusion, centering, mobile full-screen lock, and RTL-compatible layout. It is used for the **All Tools** modal in `src/components/RadialDropRing.tsx:190-222`. **Gap:** `src/components/RingPopover.tsx:191-216` (the quick modal for Protect, Unlock, Split, Delete, Rotate, Compress, Watermark, OCR, Merge, Convert/Compress/Resize Image) does **not** use `DraggableModal` and cannot be dragged; `src/components/DesktopRingOverlay.tsx:1059-1085` mounts it in a fixed centered wrapper. |
| 4 | Selecting an option never auto-runs a tool (Rotate, Compress and others) | **Not done** | Full-page `src/components/ToolWorkspace.tsx:835-854, 2032-2040` and `src/components/RemoveBackgroundEditor.tsx:738` only run on button click and `ToolWorkspace` guards with `runLockRef`. **However, `src/components/RingPopover.tsx` still auto-runs on option click in 3 tools:** Rotate (`line 381`: `if (isAll) onRun({ rotateAngle: deg })`), Compress PDF (`line 422`: `onRun({ compressLevel: lvl })`), and Convert Image (`line 491`: `onRun({ imgFormat: fmt })`). Also `src/components/DesktopRingOverlay.tsx:420-445` uses `setRunning(true)` without a synchronous ref lock against rapid double-clicks before re-render. |
| 5 | Merge is hidden for one PDF; drag reorder works with two or more | **Partly done** | **Browser ring** hides Merge when `< 2` PDFs (`src/config/ringTools.ts:228`). **Desktop ring / Ring Simulator** (`src/config/ringSettings.ts:582-620`, `DEFAULT_RING_TOOLS_BY_GROUP.pdf` at `line 210`, tested in `tests/ringPart2.test.ts:401-403`) still **includes `merge` for 1 PDF** because `detectMultiFileRuleKey` returns `null` for single files and `resolveRingToolsForFiles` does not filter `merge` out. **Drag reorder:** `src/components/RingPopover.tsx:655-672` uses HTML5 `draggable` on the row `div` (not pointer drag from the `GripVertical` handle), so it lacks touch/pen support and has no clear drop-position indicator; `src/components/WorkspaceFileBar.tsx:276-328` has up/down buttons only (no drag handle at all). Up/down buttons work in both, and `DesktopRingOverlay.tsx:455` uses `vals.mergePaths` order when running Merge. |
| 6 | Linux ring opens on file drag, with the shortcut as fallback | **Not done** | `src-tauri/src/os/linux_drag_watcher.rs:1-37` explicitly only sets diagnostic text reporting that neither Wayland nor X11 can observe global external file drags in this build. Only the configured shortcut (`src-tauri/src/lib.rs:159-227, 883-884`) and in-window drop zone are implemented as fallbacks. |
| 7 | Every shortcut has Default / None / Custom | **Done** | There is one configurable global shortcut (`settings.hotkey`, default `'Ctrl+Shift+D'` in `src/config/ringSettings.ts:244`). `src/components/RingSettingsPanel.tsx:59-63, 252-277, 860-937` provides `default`, `none`, and `custom` options with key capture (`src/config/hotkeys.ts:28-60`), validation, conflict note, and backend registration/unregistration (`src-tauri/src/lib.rs:159-227, 476-495, 597-602`, `tests/ringSettings.test.ts:331`). |
| 8 | SEO and AdSense pages: footer pages, meta and canonical, robots.txt, sitemap.xml, ads.txt, tool guides and FAQs | **Partly done** | Footer links `/about`, `/privacy`, `/terms`, `/contact`, `/download`, `/docs`, `/encode` (`src/components/SiteFooter.tsx:82-139`). Meta, OG, Twitter, and canonical tags exist in `src/utils/seo.ts:38-63`, `index.html:12-19`, and `scripts/build-seo.ts:66-105, 269-359`. `public/robots.txt` disallows `/app`, `/selftest`, `/simulate-ring` and points to sitemap. `public/sitemap.xml` has 71 `<loc>` URLs including `/about`, `/privacy`, `/terms`, `/contact`. `public/404.html` has `noindex`. All 22 tool pages have how-to guides, tips, limits, and 3 FAQs each across all 6 languages (`src/components/PublicToolPage.tsx:128-199`, `tests/toolPagesLocalization.test.ts`). **AdSense gap:** `public/ads.txt:1` is still a placeholder comment, and `src/config/support.ts:23` sets `ADS_ENABLED = false`, so `src/components/AdSlot.tsx:9` renders `null`. |
| 9 | About page and footer credit Aryan Virani, with no "House Of Vibes" | **Done** | `src/components/TrustPages.tsx:323` (About) and `src/components/SiteFooter.tsx:63` (Footer) credit **Aryan Virani**, linking to `CREATOR_URL` (`https://aryanvirani-portfolio.vercel.app/` in `src/config/site.json:4`). `src/config/routes.ts:382` also credits Aryan Virani. Zero UI/content occurrences of "House Of Vibes" exist (the only match is the forbidden-text guard list in `scripts/check-hardcoded-ui.mjs:49`). |

### Review Checks Run (Read-Only)
- `npm run check:i18n` — **PASS** (6 languages, 499 keys each, 0 missing/extra/empty; hardcoded UI text check passed)
- `npm run lint` (`tsc --noEmit`) — **PASS**
- `npm test` — **PASS** (`163/163 passed`)
- Not re-run during review: `npm run build`, `npm run check:localized-routes`, `cargo check` (Rust toolchain not installed here).

### Manual Testing Needed (Review Additions)
- Mouse, touch, and pen modal dragging in LTR and Arabic RTL, window resizing, mobile full-screen lock, and scrolling/inputs inside modals once `RingPopover` uses `DraggableModal`.
- Ring popover option selection in Rotate, Compress, and Convert Image (confirm no auto-run until **Run** is clicked, plus rapid double-click locking).
- Dropping 1 PDF vs 2+ PDFs on both browser and desktop rings, and drag-reordering via the grip handle using mouse, touch, and pen with a visual drop indicator.
- Linux Wayland/X11 sessions for drag behavior (currently unsupported globally), custom/none/default shortcut registration & conflicts, and `Ctrl+Shift+D` fallback.
- Visual review of all 6 languages on mobile and desktop, and confirming `public/ads.txt` + `ADS_ENABLED` after AdSense approval.
- Waiting for user approval before making any fixes.

---

## 2026-12-23 — Removed `bun.lock`
- Verified `package-lock.json` matches `package.json` via `npm ci --dry-run` (exit `0`).
- Confirmed no script, config, or GitHub workflow requires `bun.lock` (only `tests/siteUrl.test.ts:109` skips it if present, and `AGENTS.md` had no `bun.lock` rule).
- Deleted `bun.lock` so Cloudflare installs from `package-lock.json`.
- Did not modify `package.json`, `package-lock.json`, app code, or Cloudflare config.

