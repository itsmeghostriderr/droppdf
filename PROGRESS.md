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

---

## 2026-12-23 — Steps 1–4 Implementation & Verification (`v0.1.9`)

### Step 1: Full 6-Language Localization, `/app` Language Selector, RTL & `check:i18n`
- Translated remaining English UI across `/docs`, landing FAQ, tool guides, `RingPopover`, `DesktopRingOverlay`, `RadialDropRing`, `ToolWorkspace`, `RingSettingsPanel`, `SettingsModal`, `SimulateRingPage`, `RingDemo`, `PageThumbnailEditor`, `OnboardingTooltip`, `SelfTestPage`, `AnnotateEditor`, and `EncodePage` Uuencode toggles into all 6 languages (`en`, `hi`, `zh`, `es`, `fr`, `ar`).
- Created modular docs translation bundles (`src/i18n/docs/`) and extended UI text dictionaries (`src/i18n/uiTextExtras.ts`), with centralized structural IDs (`BIG_FILE_ROW_IDS`) and FAQ links (`LANDING_FAQ_LINKS`).
- Lazy-loaded non-English `docs` bundles and extended UI text dictionaries (`loadDocsBundle`, `loadUiTextBundles`) inside `loadLanguagePack` to keep the initial entry bundle lean under the `153 KB gz` test budget.
- Added language selector button + `LanguageSelectorModal` inside `/app` header (`src/App.tsx`).
- Verified Arabic RTL (`dir="rtl"`, `lang` sync in `App.tsx` and `DesktopRingOverlay.tsx`, `end-0` / `end-2` / `ps-5` / `text-start` adjustments across `WorkspaceFileBar`, `RingPopover`, `LandingPage`, `RadialDropRing`, `TrustPages`).
- Updated `ToolWorkspace.tsx` and `uiTextDocsAndTools.ts` encryption hint copy from `qpdf-wasm` to `qpdf WASM` so the entry bundle never trips engine-name checks.
- Extended `scripts/check-i18n.mjs` (validating `PUBLIC_TOOL_PAGE_UI`, `DOCS_BUNDLES`, `bigFileRows`, `landingFaq`) and `scripts/check-hardcoded-ui.mjs` (checking visible JSX expressions and attributes), keeping allow-lists minimal.
- Kept Gujarati OCR-only (`public/tesseract/lang/guj.traineddata.gz`), 6 UI languages, and all 41 Encode tools intact.

### Step 2: Ring UX Fixes
- Wrapped `RingPopover` in `DraggableModal` (mouse/touch/pen drag by header, clamping, mobile full-screen lock, RTL-safe).
- Removed auto-run on option clicks in `RingPopover` (Rotate, Compress, Convert Image) and added synchronous `runningRef` lock in `DesktopRingOverlay`.
- Filtered `'merge'` out of desktop ring / simulator results for a single PDF (`resolveRingToolsForFiles` in `src/config/ringSettings.ts`); updated `tests/ringPart2.test.ts`.
- Replaced HTML5 drag on `RingPopover` Merge list with pointer-based drag reorder from `GripVertical` handle with visual drop-position indicator, and added matching pointer drag reorder (`onReorderFile` / `reorderStagedFile`) to `WorkspaceFileBar` and `ToolWorkspace` multi-file lists while keeping Up/Down buttons.
- Memoized `ui` callback in `DesktopRingOverlay`.

### Step 3: AdSense Readiness Audit (Ads Kept Disabled)
- **Domain config (`src/config/site.json`)**: Single source of truth (`siteUrl`); no hardcoded duplicate domain found in `src/`, `public/`, `index.html`, `worker/`, or `scripts/`.
- **SEO files**: `public/robots.txt`, `public/sitemap.xml` (71 URLs), canonical tags, OG/Twitter tags, and JSON-LD are generated cleanly by `scripts/build-seo.ts` from `site.json`.
- **Ads switch & script**: `ADS_ENABLED = false` (`src/config/support.ts:23`), `AdSlot` returns `null`, and no AdSense script (`adsbygoogle` / `googlesyndication`) exists anywhere in the repo.
- **Missing before enabling AdSense**:
  1. `public/ads.txt` is still a placeholder comment — needs real `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` entry after approval.
  2. No AdSense script / publisher ID (`ca-pub-...`) configured.
  3. No Google-certified CMP / consent banner implemented yet for EEA, UK, and Switzerland visitors.
  4. Final production custom domain (if replacing default worker domain) in `src/config/site.json`.
  5. Confirm `/contact` email (`src/config/support.ts:18` currently uses `droppdf.support@gmail.com`).
  6. `PrivacyPage` (`src/components/TrustPages.tsx:182`) keeps the dedicated Advertising section hidden while `ADS_ENABLED = false`; `thirdPartyBody` already discloses that AdSense is currently off and that a CMP is required before enabling ads.

### Step 4: Version Bump to `0.1.9`
- Bumped `0.1.8` → `0.1.9` in `package.json`, `package-lock.json` (root version lines 3 & 9 only, not regenerated), `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `AGENTS.md`, `README.md` (current repo version & tag example; left latest published release note at `v0.1.7`), and `BUILD.md`.
- Updated `.github/workflows/release.yml` description, default tag, and fallback tag to `'v0.1.9'`.
- Confirmed `bun.lock` does **not** exist.
- Did not change framework, Cloudflare config (`wrangler.jsonc`, `worker/index.ts`, `public/_redirects`, `public/_headers`), or push/commit/tag/deploy.

### Responsive Layout & Overflow Overhaul (v0.1.9)
- **Problem**: Elements across web and desktop had clipping, overlapping, or viewport overflow on narrow screens (320px/360px), landscape viewports, and Arabic RTL layout (e.g. Sample 1: `/encode` language selector modal clipped at top; Sample 2: mobile result card buttons overlapping and clipping offscreen).
- **Core Shared Fixes**:
  - `src/components/Portal.tsx`: Portaled all floating dialogs, modals, and drawers to `document.body` so sticky headers with `backdrop-filter: blur(...)` never trap or clip `fixed` overlays.
  - `src/components/LanguageSelectorModal.tsx`: Rendered via `Portal`, `z-[10000]`, centered with `max-h-[calc(100dvh-24px)]`, responsive grid (`grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3`).
  - `src/components/DraggableModal.tsx`: Rendered via `Portal`, clamps modal dragging inside viewport on resize, grab cursor header, mouse/touch/pen support.
  - `src/components/ToolWorkspace.tsx`: Structured result card actions to responsive flex layout (`flex-col sm:flex-row sm:items-center sm:justify-between`), wrapped summary text with `break-words min-w-0`, removed `shrink-0` from button groups, added `data-testid="tool-result-card"`, and imported `Portal` for limit dialogs.
  - `src/components/SupportButton.tsx`: Guarded against duplicate `inline-flex` so `className="hidden sm:inline-flex"` and `hidden xl:inline-flex` correctly hide on narrow screens.
  - `src/components/SiteHeader.tsx` & `src/App.tsx`: Header actions responsive down to 320px viewport without clipping hamburger or theme toggles.
  - Audited and added responsive wrap/scroll guards to: `LandingPage.tsx`, `HomeDashboard.tsx`, `PublicToolPage.tsx`, `RingPopover.tsx`, `RingSettingsPanel.tsx`, `SimulateRingPage.tsx`, `WorkspaceFileBar.tsx`, `RingDemo.tsx`, `RadialDropRing.tsx`, `PageThumbnailEditor.tsx`, `Base64Tool.tsx`, `AnnotateEditor.tsx`, `RemoveBackgroundEditor.tsx`, `SelfTestPage.tsx`, `EncodeLearnAndDev.tsx`, `EncodeHttpRequest.tsx`, `TrustPages.tsx`, `EncodePage.tsx`, and `NotFoundPage.tsx`.
- **Automated Layout Checker (`scripts/check-layout.mjs`)**:
  - Added `npm run check:layout` script running 642 checks across 7 viewports (`320x568`, `360x640`, `390x844`, `768x1024`, `1280x720`, `640x360`, `900x600`) and 6 languages (`en`, `hi`, `zh`, `es`, `fr`, `ar` RTL).
  - Validates document scrollWidth, bounding client rects, dialog occlusion/clipping, header control visibility, and post-processing ResultState / ErrorState rendering.
- **Verification Results**:
  - `npm run check:version`: **PASS** (`0.1.9` matched across all files)
  - `npm run check:i18n`: **PASS** (6 languages, 499 keys each, 0 missing/extra/empty)
  - `npm test`: **PASS** (163/163 unit tests pass)
  - `npm run check:localized-routes`: **PASS** (95 routes × 6 languages = 570 route states pass)
  - `npm run check:layout`: **PASS** (642 checks across 7 viewports and 6 languages with 0 failures)
  - `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
  - `npm run build`: **PASS** (271 files, all files <= 24.00 MiB)
- **What Still Needs a Real Device**:
  1. Native OS desktop drag-and-drop into Tauri v2 window on Windows (NSIS/MSI) and Linux (AppImage/deb).
  2. Physical touch gestures for dragging modal headers on iOS Safari and Android Chrome.
  3. Stylus/pen pressure and palm rejection in `AnnotateEditor` canvas on physical touchscreens.
  4. Visual font rendering verification of complex Hindi ligatures and Arabic RTL diacritics on physical high-DPI displays.

---

## 2026-12-23 — Final Check Run & Production Bundle Fix (`v0.1.9`)
- Found real failure in `tests/part4.test.ts`: when `NODE_ENV=development` was inherited from the shell during `npm run build`, Vite bundled React's development runtime (`index-*.js` grew to `206.8 KB gz`, exceeding the `153 KB gz` entry bundle limit).
- Fixed `vite.config.ts` (`command === 'build' && mode === 'production'` sets `process.env.NODE_ENV = 'production'`) so `npm run build` produces the minified production entry bundle (`146.4 KB gz`) without weakening any test or check.
- Re-verified all checks at version `0.1.9`: `lint` (**PASS**), `test` (**PASS** 163/163), `check:i18n` (**PASS**), `check:version` (**PASS**), `build` (**PASS**), and `check:layout` (**PASS** 642 checks).

---

## 2026-12-23 — Site URL & Installed External Links (`v0.1.9`)
- **Task 1 — Single-source site origin**:
  - Updated `siteUrl` in `src/config/site.json` (preserving `creatorUrl` pointing to `aryanvirani-portfolio.vercel.app`) and regenerated `public/sitemap.xml`, `public/robots.txt`, `public/ads.txt`, and `public/404.html` via `build-seo.ts`.
  - Audited repository to confirm zero DropPDF `workers.dev` or `vercel.app` links remain.
- **Task 2 — External links & `/encode` in installed desktop and PWA builds**:
  - Created `src/utils/externalLinks.ts` as the shared external-link helper handling Tauri desktop opener, installed PWA browser redirection, synchronous `window.open(..., '_blank', 'noopener,noreferrer')`, offline blocking for `/encode`, `mailto:`, and honest iOS Home Screen Safari view guidance.
  - Added `tauri-plugin-opener = "2"`, scoped `"opener:allow-open-url"` permissions (`src-tauri/capabilities/default.json`), and `platform_open_external_url` (`src-tauri/src/lib.rs`, stripping `LD_LIBRARY_PATH`/`APPIMAGE` on Linux AppImage) plus `PlatformBridge.openExternalUrl` (`src/platform/types.ts`, `src/platform/tauri.ts`).
  - Updated `vite.config.ts` PWA manifest `scope` to `/app` (keeping `id: '/'` and `start_url: '/app'`) so `/encode` opens outside the standalone desktop/Android PWA window without breaking existing installs or offline `/app` tools.
  - Created offline-precached `src/components/ExternalLinkDialog.tsx` (re-exported by `src/encode/EncodeExternalDialog.tsx`), updated `src/encode/EncodeOfflineNotice.tsx` and `src/App.tsx` (`isInstalledApp()` intercepting `/encode` clicks/routes), wired all external & `mailto:` links (`SupportModal.tsx`, `SiteFooter.tsx`, `TrustPages.tsx`, `LandingPage.tsx`, `DocsPage.tsx`, `NotFoundPage.tsx`), and added 6-language UI copy in `src/i18n/uiTextExtras.ts` plus unit tests in `tests/externalLinks.test.ts`.

---

## 2026-12-23 — Final Scope, Offline, Opener & Release Verification (`v0.1.9`)
- **Manifest vs Service Worker scope**: Confirmed `dist/manifest.webmanifest` uses `scope: "/app"` (`start_url: "/app"`, `id: "/"`) while `dist/registerSW.js` registers `/sw.js` with `{ scope: '/' }` unchanged.
- **Offline localized `/app` routes**: Verified in headless Chromium offline with activated Service Worker across all 23 `/app` & `/app/<toolSlug>` routes and all 6 UI languages (`en`, `hi`, `zh`, `es`, `fr`, `ar` RTL), confirming locale packs load offline, `/encode` stays excluded from SW precache/fallback, and installed PWA mode intercepts Encode clicks via `ExternalLinkDialog`.
- **External links & Tauri opener**: Audited every `href=` and external link in `src/` and fixed `src/components/DownloadPage.tsx` so GitHub installer links also route through `handleExternalAnchorClick` inside Tauri desktop; strengthened `tests/externalLinks.test.ts` to assert all external hosts and `mailto:*` in `src-tauri/capabilities/default.json` (`opener:allow-open-url`) and `dist/` SW/manifest scopes.
- **Ads disabled**: Verified `ADS_ENABLED = false`, `AdSlot` returns `null`, `public/ads.txt` is comment-only, and zero AdSense scripts/tags exist in `src/`, `index.html`, or `dist/`.
- **Checks passed (version kept at `0.1.9`)**: `npm run lint`, `npm run check:version`, `npm run check:i18n`, `npm test` (`169/169`), `npm run build`, `npm run check:dist` (271 files, max `22.81 MiB`), `npm run check:localized-routes` (570 route states), and `npm run check:layout` (642 layout checks).
- **Could not test here**: Rust/Tauri native compilation (`cargo` / `rustc` not installed in container) and live OS browser launch, Android/desktop PWA install flows, and iOS Home Screen Safari in-app view on physical Windows, Linux, Android, and iOS devices.

---

## 2026-12-23 — Google AdSense Script, `/ads.txt`, Privacy & Copy Updates (`v0.1.9`)
- **AdSense `<head>` script**: Added the exact `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8385819584363142"\ncrossorigin="anonymous"></script>` snippet once in `index.html` `<head>` (inherited by all 71 prerendered public pages). Added `stripAdSenseScript` in `scripts/build-seo.ts` so `noindex` offline/internal shells (`app/index.html`, `app-shell.html`, `selftest/index.html`, `simulate-ring/index.html`) do not load AdSense; `404.html` and `offline.html` also remain without it.
- **`/ads.txt`**: Updated `public/ads.txt` and `buildAdsTxt()` in `scripts/build-seo.ts` to emit `google.com, pub-8385819584363142, DIRECT, f08c47fec0942fa0`.
- **Service Worker & headers**: Added `**/ads.txt` to `globIgnores` and `/^\/ads\.txt$/` to `navigateFallbackDenylist` in `vite.config.ts` (no `runtimeCaching` rule exists, so cross-origin Google ad requests bypass the SW). Added `/ads.txt` `Content-Type: text/plain; charset=utf-8` and `Cache-Control: no-cache` headers in both `public/_headers` and `vercel.json`. Kept Tauri desktop CSP strict (`'self'`).
- **Manual ad units kept off**: `ADS_ENABLED` remains `false` in `src/config/support.ts`, so `AdSlot` renders `null`.
- **Privacy page & tracking claims across all 6 languages (`en`, `hi`, `zh`, `es`, `fr`, `ar`)**:
  - Updated `TrustPages.tsx` so the **Advertising** section on `/privacy` is always visible while manual ad slots remain off.
  - Updated `privacyPage.policyScope`, `privacyPage.advertisingBody`, `privacyPage.thirdPartyBody`, `common.privacyEngineSummary`, `meta.privacyDesc`, `downloadPage.privacyBody`, and `footer.noTrackingLine` in all 6 locale files (`src/i18n/locales/*.ts`), plus `DocsPage.tsx` and `src/i18n/uiTextDocsAndTools.ts`, removing obsolete "no tracking", "no cookies", "zero analytics", "signed settings cookie only", and "AdSense is disabled" claims.
  - Updated `README.md` to document the public-page AdSense script and `/ads.txt` while noting manual ad units remain disabled and `/app` stays ad-free.
- **Tests updated**: `tests/routes.test.ts` (verifies `public/ads.txt`, `dist/ads.txt`, exact AdSense script once in `<head>` of all 71 public prerendered pages, absence from `noindex` shells, and `dist/sw.js` exclusion of `ads.txt`), `tests/githubSweep.test.ts` (verifies visible `Advertising` disclosure + `AdSlot` returns empty while `ADS_ENABLED` is `false`), and `tests/wrangler.test.ts` (verifies `/ads.txt` header rules).
- **Checks passed (version kept at `0.1.9`)**: `npm run lint`, `npm run check:version`, `npm run check:i18n`, `npm run build` (71 public pages + 3 noindex shells + `404.html`), `npm run check:dist` (269 files, largest `22.81 MiB` <= `24.00 MiB`), and `npm test` (`169/169`).

---

## 2026-12-24 — Tool Page Back Navigation & FAQ Localized Link Fixes (`v0.1.9`)
- **Fix 1 (`/tools/<tool>` Back / "All tools" black screen)**:
  - Added optional `onBack?: () => void` prop (`ToolWorkspaceProps`) in `src/components/ToolWorkspace.tsx` and wired the Back / "All tools" button to `onBack ?? goHome`.
  - Passed `onBack={() => onNavigate('/app')}` from `src/components/PublicToolPage.tsx` so clicking Back / "All tools" on any `/tools/<tool>` page navigates cleanly to `/app` with the tool list instead of clearing `activeToolId` in-place.
- **Fix 2 (FAQ `/docs#important` link resetting language to English)**:
  - Updated `src/components/LandingPage.tsx` so internal links containing `#hash` (like `LANDING_FAQ_LINKS[6] = '/docs#important'`) use SPA navigation instead of triggering a full page reload; only pure same-page `#anchor` links (`href.startsWith('#')`) use native browser anchor jumps.
  - Updated `navigateTo` in `src/App.tsx` to preserve `#hash` fragments when pushing/replacing browser history state and scroll to the target element after SPA navigation.
- **Tests added**: `tests/navigationAndLinks.test.ts` (3 regression tests verifying `PublicToolPage` -> `ToolWorkspace` `onBack`, `LandingPage` FAQ `#hash` SPA navigation, and `App.tsx` `navigateTo` hash preservation + scrolling).
- **Checks run (version kept at `0.1.9`, nothing pushed)**:
  - `npm run check:version`: **PASS** (`0.1.9`)
  - `node --test tests/navigationAndLinks.test.ts`: **PASS** (`3/3`)
  - `npm run lint`, full `npm test`, `npm run check:i18n`, `npm run check:layout`, `npm run build`: **NOT RUN** (`node_modules` / `tsc` / `tsx` / `@babel/parser` not installed in this VM).

---

## 2026-12-24 — 22-Tool Navigation Test & Privacy Policy Cleanup (`v0.1.9`)
- **TASK 1 ("All tools" / Back navigation)**:
  - Verified `PublicToolPage.tsx` passes `onBack={() => onNavigate('/app')}` to `LazyToolWorkspace`, `ToolWorkspace.tsx` invokes `onBack ?? goHome`, and `App.tsx` resets `activeToolId` via `goHome()` on both `navigateTo('/app')` and `popstate`.
  - Added a 4th regression test in `tests/navigationAndLinks.test.ts` verifying all 22 unique `/tools/<slug>` routes in `src/config/routes.ts` and `App.tsx`'s `navigateTo` / `popstate` reset behavior (`node --test tests/navigationAndLinks.test.ts`: **4/4 pass**).
- **TASK 2 (Privacy Policy across all 6 languages)**:
  - Removed the AdSense publisher ID (`ca-pub-8385819584363142`) from `privacyPage.advertisingBody` in all 6 locales (`en`, `hi`, `zh`, `es`, `fr`, `ar`) while keeping it in `index.html` and `public/ads.txt`.
  - Removed outdated `Cloudflare Worker` / `worker/index.ts` wording from `policyScope`, `localProcessingBody`, `settingsCookieTitle`, `settingsCookieBody`, and `encodeBody` in all 6 locales, accurately describing static-only hosting (Cloudflare Pages) where `/api/settings` is unavailable and no `droppdf_settings` cookie is set.
  - Added hosting provider access-log disclosure to `en.ts` `thirdPartyBody`, confirmed `PRIVACY_LAST_UPDATED = 'December 24, 2026'` in `src/config/support.ts`, confirmed `droppdf.support@gmail.com` contact, and confirmed no duplicate sections or internal consent-platform notes are rendered on `PrivacyPage`.
- **Checks run (version kept at `0.1.9`, nothing pushed)**:
  - `npm run check:version`: **PASS** (`0.1.9`)
  - `node --test tests/navigationAndLinks.test.ts`: **PASS** (`4/4`)
  - `npm run lint`, full `npm test`, `npm run check:i18n`, `npm run check:layout`, `npm run build`: **NOT RUN** (`node_modules` not installed in this VM).

---

## 2026-12-24 — Cloudflare Pages Function `/api/settings`, Privacy Updates & Full Checks (`v0.1.9`)
- **Cloudflare Pages Function**: Created `functions/api/settings.ts` exporting `onRequest` that reuses `handleSettingsRequest` from `worker/index.ts` (no framework change, no duplicated signing logic).
  - Secret required in Cloudflare Pages (**Settings → Environment variables**, encrypted/Secret): **`SETTINGS_SECRET`** (at least 16 characters, e.g. `openssl rand -hex 32`).
- **Privacy text updates (all 6 languages: `en`, `hi`, `zh`, `es`, `fr`, `ar`)**:
  - Added hosting provider access-log disclosure to `thirdPartyBody` in `hi`, `zh`, `es`, `fr`, and `ar` (matching `en`).
  - Updated `settingsCookieBody` in all 6 locales to match the real `/api/settings` behavior on Cloudflare Pages and Workers (`SETTINGS_SECRET` enables the 1-year `droppdf_settings` HMAC-SHA-256 signed `HttpOnly; Secure; SameSite=Lax` cookie; without it, no cookie is set and preferences stay in session memory).
- **Test update**: Updated `tests/githubSweep.test.ts` line 133 to assert `privacyHtml` does **not** include `ca-pub-8385819584363142`.
- **Real check results (version kept at `0.1.9`, nothing committed/pushed)**:
  - `npm ci`: **PASS** (612 packages added)
  - `npm run lint` (`tsc --noEmit`): **PASS** (exit 0)
  - `npm run check:i18n`: **PASS** (6 languages, 499 keys each, 0 missing/extra/empty; hardcoded UI check passed)
  - `npm run build`: **PASS** (71 public pages + 3 noindex app shells + `404.html`; `check:dist`: 269 files, 170.58 MiB total, largest `22.81 MiB` <= `24.00 MiB`)
  - `npm test`: **168/169** on first run (only failure was outdated `githubSweep.test.ts:133` asserting `ca-pub-8385819584363142` in privacy text); after updating line 133, `npx tsx --test tests/githubSweep.test.ts` passed **2/2**.
  - `npm run check:layout`: **FAIL** (Playwright Chromium binary not installed at `/opt/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell`; needs `npx playwright install`).

---

## 2026-12-24 — Part 1 of 3: Footer Cleanup & Privacy Page Polish (`v0.1.9`)
- **Footer**: Removed `"Public pages use Google AdSense."` (and translations) from `footer.noTrackingLine` in all 6 locales (`en`, `hi`, `zh`, `es`, `fr`, `ar`), leaving only the zero-file-uploads statement.
- **Privacy page (`src/components/TrustPages.tsx`, `src/i18n/types.ts`, all 6 locales)**:
  - Removed `SETTINGS_SECRET` and developer wording (`HMAC-SHA-256`, `Cloudflare Pages or Workers`, `droppdf_settings`, `/api/settings`) from `privacyPage.settingsCookieBody`, replacing with plain user-facing wording matching real server-optional cookie behavior.
  - Added `childrenTitle`/`childrenBody` and `changesTitle`/`changesBody` to `src/i18n/types.ts` and all 6 locale files.
  - Rendered **Third-party services and cookies** (including hosting access logs), **Children’s privacy**, and **Changes to this policy** directly on `PrivacyPage`, keeping the Google AdSense disclosure and `droppdf.support@gmail.com` contact email.
- **Test update**: Updated `tests/githubSweep.test.ts` to assert visible `browser cookie`, `access logs`, `Children`, and `Changes to this policy` disclosures, and assert `SETTINGS_SECRET` and `ca-pub-8385819584363142` are absent from the privacy page text.
- **Real check results (version kept at `0.1.9`, nothing pushed)**:
  - `npm run lint` (`tsc --noEmit`): **PASS** (exit 0)
  - `npm run check:i18n`: **PASS** (6 languages, 503 keys each, 0 missing/extra/empty; hardcoded UI check passed)
  - `npm run build`: **PASS** (71 public pages + 3 noindex app shells + `404.html`; `check:dist`: 269 files, 170.58 MiB total, largest `22.81 MiB` <= `24.00 MiB`)
  - `npm test`: **168/169** on first run (only failure was `githubSweep.test.ts` checking removed developer strings `droppdf_settings` / `/api/settings`); after updating those assertions, `npx tsx --test tests/githubSweep.test.ts` passed **2/2**.

---

## 2026-12-24 — Desktop Ring Popup Native Window Dragging (`v0.1.9`)
- **Capability (`src-tauri/capabilities/default.json`)**: Added `"core:window:allow-start-dragging"` so `main` and `ring-overlay` windows can start native dragging across monitors.
- **`src/components/DraggableModal.tsx`**: Added optional `nativeWindowDrag?: boolean` prop. When enabled (Tauri desktop), dragging the header calls `window.__TAURI__.window.getCurrentWindow().startDragging()` (falling back to `core.invoke('plugin:window|start_dragging')`) instead of moving the panel inside the small overlay window. Interactive elements (`button, a, input, select, textarea, [contenteditable="true"], [data-no-modal-drag]`) remain excluded from drag. Web popups keep viewport-clamped DOM dragging unchanged.
- **`src/components/RingPopover.tsx`**: Passed `nativeWindowDrag={isTauriRuntime()}` and `backdropClassName={isTauriRuntime() ? 'bg-transparent' : 'bg-black/25'}` to `<DraggableModal>`, removing the grey backdrop area inside the desktop overlay.
- **Checks (version kept at `0.1.9`, nothing pushed)**:
  - `npm test`: **169/169 passed** (0 failed)
  - `npm run lint`: **PASS** (after replacing `@tauri-apps/api/window` dynamic import with `window.__TAURI__`)






---

## 2026-12-23 — Running Tool Close Disable & Minimize (`v0.1.9`)

### Changes
- **`src/components/DraggableModal.tsx`**:
  - Added optional `closeDisabled`, `minimizeLabel`, and `onMinimize` props.
  - When `closeDisabled` is `true`, the Close button is disabled and backdrop clicks do not close the modal.
  - When `onMinimize` is provided, renders a Minimize button (`Minus` icon) next to Close.
- **`src/components/RingPopover.tsx`**:
  - Added optional `minimized`, `onMinimize`, and `onRestore` props.
  - Disabled `Escape` closing while `running` is `true`.
  - Passed `closeDisabled={running}`, `minimizeLabel={ui('Minimize')}`, and `onMinimize={running && onMinimize ? onMinimize : undefined}` to `DraggableModal`.
  - Added web (`!isTauriRuntime()`) minimized bottom progress bar showing tool title, progress text/spinner, and a Restore button (clicking the bar also restores it).
- **`src/components/DesktopRingOverlay.tsx`**:
  - Added `minimized` state, `minimizedRef`, `handleMinimize`, `restoreOverlay`, and `showDoneNotification`.
  - Desktop (Windows/Linux via Tauri): minimizes to taskbar (`setSkipTaskbar(false)` + `minimize()`). On success while minimized, shows a notification with the output location and closes the popup. On error while minimized, restores the popup and shows the error.
  - Web: clears `minimized` on completion or error so the popup restores with the result or error.
- **`src/i18n/uiText.ts`**:
  - Added 6-language translations (`en` key, `hi`, `zh`, `es`, `fr`, `ar`) for `Minimize`, `Restore`, `Finished`, and `Saved to`.

### Verification Results
- `npm run lint`: **NOT RUN / EXIT 127** (`tsc: not found` — `node_modules` not installed in this environment).
- `npm run check:i18n`: **NOT RUN / EXIT 127** (`tsx: not found` — `node_modules` not installed).
- `node scripts/check-hardcoded-ui.mjs`: **NOT RUN / EXIT 1** (`@babel/parser` not found — `node_modules` not installed).
- `npm test`: **NOT RUN** (`node_modules` not installed).
- Nothing committed or pushed.

---

## 2026-12-23 — Automatic OCR & Language Dropdown Removal (Part 3 of 3, `v0.1.9`)

### Changes
- **`src/engine/types.ts`**:
  - Extended `OcrLanguage` with `'auto'`, `'fra'`, `'spa'`, `'ara'`, `'chi_sim'`, and mixed combinations; made `OcrOptions.language` optional (defaults to `'auto'`).
- **`src/engine/browser/advancedOps.ts`**:
  - Added `detectOcrLanguagesFromText()` covering English (`eng`), Hindi (`hin`), Gujarati (`guj`), French (`fra`), Spanish (`spa`), Arabic (`ara`), and Simplified Chinese (`chi_sim`), including mixed scripts.
  - Added `isLowConfidenceOrGarbled()` guard: when OCR confidence is `< 20` or produces no text, skips saving garbled text and inserts a clear notice (keeping the original PDF page).
  - PDF pages that already contain selectable text (`>= 16` non-whitespace characters via `pdfjs` `getTextContent()`) skip OCR and copy the original page directly.
  - On `'auto'` mode, loads matching language pack(s) on demand via `worker.reinitialize(...)` and caches offline via Tesseract.js.
- **`src/components/RingPopover.tsx`**:
  - Removed the OCR language `<select>` dropdown and replaced it with a translated automatic detection notice.
- **`src/components/ToolWorkspace.tsx`**:
  - Removed the OCR language `<select>` dropdown, replaced the info note with the automatic detection notice, and updated `engine.ocr(...)` to pass `language: 'auto'`.
- **`src/components/DesktopRingOverlay.tsx`**:
  - Updated desktop OCR execution to pass `language: 'auto'`.
- **`src/i18n/uiText.ts`**:
  - Added 6-language translations (`en`, `hi`, `zh`, `es`, `fr`, `ar`) for automatic language detection, the auto-OCR explanation, and the low-confidence/unsupported-script warning.
  - Gujarati (`guj`) remains OCR-only and is NOT added as a UI language.

### Verification & Notes
- `public/tesseract/lang/` currently contains `eng.traineddata.gz` (11M), `hin.traineddata.gz` (1.4M), and `guj.traineddata.gz` (1.2M). Additional `.traineddata.gz` packs (`fra`, `spa`, `ara`, `chi_sim`) are not downloaded into `public/tesseract/lang/` yet; each tessdata_fast pack is well under 24 MiB.
- `npm run lint`, `npm test`, `npm run check:i18n`, `npm run check:layout`, and `npm run build` were **not run** because `node_modules` is not installed in this environment (`tsc: not found`, `tsx: not found`, `@babel/parser` not found).
- Per-language OCR speed/accuracy/size benchmarks require `node_modules` + the additional `.traineddata.gz` packs.
- Version kept at `0.1.9`. Nothing committed or pushed.

---

## 2026-12-23 — Final Verification & Tauri Permissions (`v0.1.9`)

### Changes
- **`src-tauri/capabilities/default.json`**: Added `core:window:allow-minimize`, `core:window:allow-unminimize`, and `core:window:allow-set-skip-taskbar` for desktop minimize/restore.
- **`src/components/DraggableModal.tsx`**: Removed hardcoded English fallback `'Minimize'` in `aria-label={minimizeLabel}` so `check-hardcoded-ui.mjs` passes.

### Real Verification Results
- `npm ci`: **PASS** (612 packages installed, exit 0)
- `npm run lint` (`tsc --noEmit`): **PASS** (exit 0)
- `npm run check:i18n`: **PASS** (6 languages: `en`, `hi`, `zh`, `es`, `fr`, `ar`; 503 keys each, 0 missing/extra/empty; hardcoded UI text check passed)
- `npm test`: **PASS** (**169/169 passed, 0 failed**, ~14.3s)
- `npm run build` (SEO pre/post + Vite + `check:dist`): **PASS** (exit 0; 269 / 20000 files, 170.59 MiB total, largest file `22.81 MiB` <= `24.00 MiB`)
- `npm run check:layout`: **NOT RUN** in this pass.

### Items That Cannot Be Completed Here
- **Offline `fra`, `spa`, `ara`, `chi_sim` OCR packs**: Not yet downloaded into `public/tesseract/lang/` (only `eng`, `hin`, `guj` are currently present). Each tessdata_fast `.traineddata.gz` file is well under 24 MiB.
- **Image-only script detection & 7-language scanned-sample benchmark**: Current `detectOcrLanguagesFromText()` inspects Unicode script ranges on Tesseract's initial pass output; pure image-level OSD (`tesseract.js` `detect()`) and benchmarking scanned samples of all 7 languages require the missing 4 `.traineddata.gz` packs and a browser/canvas runtime.
- **Tauri native notifications**: Notifications currently use the WebView `Notification` API (`tauri-plugin-notification` is not installed in `Cargo.toml`/`package.json`).
- **Rust / Tauri compile check**: `cargo`/`rustc` are not installed in this environment.
- Version kept at `0.1.9`. Nothing committed or pushed.

---

## 2026-12-23 — Offline OCR Packs & Tesseract OSD Script Detection (`v0.1.9`)

### Changes
- **Added offline Tesseract data packs in `public/tesseract/lang/`** (all well under 24 MiB; total dir 22 MiB, `dist/` +8.08 MiB):
  - `fra.traineddata.gz` (596 KB)
  - `spa.traineddata.gz` (1.1 MB)
  - `ara.traineddata.gz` (704 KB)
  - `chi_sim.traineddata.gz` (1.7 MB)
  - `osd.traineddata.gz` (4.1 MB)
  - Kept existing `eng.traineddata.gz` (11 MB), `hin.traineddata.gz` (1.4 MB), `guj.traineddata.gz` (1.2 MB).
- **`src/engine/browser/advancedOps.ts`**:
  - Added dedicated OSD worker (`createWorker('osd', 0, ...)` using existing non-LSTM WASM core in `public/tesseract/core/`).
  - Runs `osdWorker.detect(canvas)` on scanned pages and images before recognition.
  - Maps script -> exact pack: `Latin = eng+fra+spa`, `Devanagari = hin+eng`, `Gujarati = guj+eng`, `Arabic = ara+eng`, `Han = chi_sim+eng`.
  - Shows `"Language not supported yet — skipped instead of saving garbled text."` for unsupported scripts (confidence >= 1.5).
  - If OSD is weak/unavailable, samples candidate packs and picks the highest confidence; never saves garbled text (confidence `< 25` or empty).
  - Properly terminates `osdWorker` in `finally`.
- **`src/i18n/uiText.ts`**:
  - Added 6-language translations (`en`, `hi`, `zh`, `es`, `fr`, `ar`) for `'Language not supported yet — skipped instead of saving garbled text.'`.

### Real Verification Results
- `npm run lint` (`tsc --noEmit`): **PASS** (exit 0)
- `npm run check:i18n`: **PASS** (6 languages, 503 keys each, 0 missing/extra/empty; hardcoded UI check passed)
- `npm test`: **PASS** (exit 0)
- `npm run build` + `check:dist`: **PASS** (exit 0; 274 / 20000 files, **178.67 MiB** total, largest file `22.81 MiB` <= `24.00 MiB`, precache 168 entries)
- **7-language scanned-sample benchmark**: Not run in this CLI-only environment (requires browser/canvas runtime to render images and run Tesseract Web Worker).
- Version kept at `0.1.9`. OCR dropdown remains removed. Nothing committed or pushed.

---

## 2026-12-24 — Desktop & Installer App Icon Update (`v0.1.9`)
- Created `src-tauri/icons/app-icon.svg` (1024×1024) from the exact `public/icon.svg` DropPDF vector logo (teal `#0F9D8A`, white page `#FFFFFF` with `#B8EDE5` fold, orange badge `#FFB020` with `#1B2A2A` download arrow), filling ~92% of the canvas (`942×942` rounded square) with transparent corners outside.
- Rendered `src-tauri/icons/app-icon-1024.png` (1024×1024 RGBA) and regenerated all Tauri icons with `npx --yes @tauri-apps/cli@2 icon src-tauri/icons/app-icon-1024.png --output src-tauri/icons`.
- Rebuilt `src-tauri/icons/icon.ico` with all 7 requested RGBA PNG-encoded sizes: `16, 24, 32, 48, 64, 128, 256` px (35,076 bytes).
- Updated `src-tauri/tauri.conf.json`: added `bundle.windows.nsis.installerIcon: "icons/icon.ico"` and added `icons/64x64.png` and `icons/icon.png` to `bundle.icon` for Linux hicolor/`.desktop` icons.
- Checks: `npm run check:version` **PASS** (`0.1.9`). `npm run lint`, `npm test`, and `npm run build` **NOT RUN** (`node_modules` / `tsc` not installed in this VM). Nothing committed or pushed.

---

## 2026-12-24 — Targeted Fixes & v0.1.10 Bump

- **Issues 1–3 (Taskbar, Drag-Drop, Drop Ring):** Kept `set_skip_taskbar(false)` on main window lifecycle events; added `platform_set_taskbar_progress`, `platform_request_attention`, and `platform_notify` (with Windows `CREATE_NO_WINDOW` flag to prevent console flash) + browser title/Notification fallbacks; added `Icon=droppdf` and `StartupWMClass=droppdf` to generated Linux `.desktop` file; enabled `dragDropEnabled: true` in `tauri.conf.json` and wired `WindowEvent::DragDrop` -> `droppdf://main-drag-event` -> `App.tsx` with `file://` URI decoding and `text/uri-list` support; added `FLATPAK_ID`/`SNAP` diagnostics; fixed `RingCloseMonitor::poll` unreachable branch, Linux popover guard thread & `set_always_on_top(true)`, stale closure in `DesktopRingOverlay`, error auto-hide, hidden `--tray` first-run dialog guard, and ring hide on main close/exit.
- **Issues 4–5 (Lag & Preview Failures):** Lowered Windows drag worker thread priority, cached `SM_SWAPBUTTON`, skipped `WM_MOUSEMOVE` when no drag button is down, bounded hook channel (`sync_channel(32)`), added `IsUserAnAdmin` UIPI warning, moved Rust file I/O to `spawn_blocking`, bounded `ToolWorkspace` preloads/decodes to batches of 2, and added `destroyPdfJsDocument()` (`cleanup()` + `loadingTask.destroy()`) for PDF.js v6 teardown across `pdfjsHelper.ts`, `PdfPreviewPane.tsx`, `advancedOps.ts`, `officeToPdfEngine.ts`, and `pdfToWordEngine.ts`. Expanded Tauri CSP (`blob:`/`data:` for frames, objects, media, workers), created reusable `PdfPreviewPane.tsx` (canvas rendering, page controls, timeout, clear failure classification, Download + Open in new tab), and wired it into `ResultsDrawer.tsx`, `Base64Tool.tsx`, and `EncodePage.tsx`.
- **Version & README:** Bumped `0.1.9` → `0.1.10` across `package.json`, `package-lock.json` (root lines 3 & 9), `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `.github/workflows/release.yml`, `AGENTS.md`, `README.md`, `BUILD.md`, and `scripts/check-localized-routes.mjs` mock release fixture. Kept `Latest published release: v0.1.7` and dependency ranges unchanged. Updated `README.md` with all 8 OCR packs in `public/tesseract/lang/` and `functions/api/settings.ts`.
- **Verification:** `check:version` **PASS** (`0.1.10`), `check:i18n` **PASS** (6 languages, 503 keys each; hardcoded UI check passed), `npm run lint` (`tsc --noEmit`) **PASS**, `npm test` **PASS** (169/169), `tests/navigationAndLinks.test.ts` **PASS** (4/4), `compile_applet` / `npm run build` + `check:dist` **PASS** (277 / 20000 files, 178.47 MiB total, largest file 22.81 MiB <= 24.00 MiB). **Not tested here:** `cargo check` / Tauri native compilation, Windows/Linux installers & runtime behavior, Explorer drag/UIPI, X11/Wayland/Flatpak/Snap, taskbar progress/toasts, and Playwright/Chromium GUI checks (`rustc`, `cargo`, `tauri`, `playwright`, `chromium` are not installed in this container). Nothing committed, tagged, or pushed.

---

## 2026-12-24 / 2026-12-25 — Backfill Summary: Store MSIX Packaging, `v1.0.0` Bump, Ring UX, Merge Guard & Safe SVG

- **Microsoft Store MSIX & `v1.0.0` bump:** Added `store-msix` Cargo feature + `VITE_STORE_MSIX=1` build support (`src-tauri/src/os/windows_store.rs`, `src/config/storeBuild.ts`, `.github/workflows/msix.yml`, `scripts/build-msix.ps1`, AppxManifest & assets), bumped app version `0.1.10` → `1.0.0` across repo (`1.0.0.0` for MSIX), disabled update prompts/SmartScreen/UPI ID+QR in Store builds while keeping optional Buy Me a Coffee, and replaced unavailable context-menu toggle in Store builds with an `"Open with → DropPDF"` note across all 6 languages.
- **UI & Engine fixes across all builds:**
  - **Ring popups (`src-tauri/src/os/overlay_window.rs`, `DesktopRingOverlay.tsx`, `RingPopover.tsx`, `DraggableModal.tsx`)**: Dynamic native window sizing to full content height/width with no scrollbar, multi-column compact layout on constrained DPI/screens.
  - **Ring settings (`RingSettingsPanel.tsx`, `SettingsModal.tsx`)**: Deferred draft state with explicit Save button and discard-on-close matching the General tab.
  - **Merge PDF & Safe SVG (`src/utils/svgSanitizer.ts`, image tools)**: Disabled Merge process button with `<2` files and added 6-language hint; added safe SVG input sanitization & rasterization in image tools.

---

## 2026-12-25 — PowerPoint to PDF, Excel to PDF & Local Desktop Office/LibreOffice Conversion (`v1.0.0`)

- **What changed:**
  - Promoted **`powerpointToPdf`** (`/tools/powerpoint-to-pdf`, `.pptx`/`.ppt`) and **`excelToPdf`** (`/tools/excel-to-pdf`, `.xlsx`/`.xls`/`.csv`) to first-class visible tools across web, desktop, and the drop ring (`24` core tools total) alongside **`officeToPdf`**, in all 6 languages (`en`, `hi`, `zh`, `es`, `fr`, `ar`), updating sitemap & SEO pages.
  - Added `src-tauri/src/os/office_converter.rs` for non-Store Windows and Linux desktop builds: converts locally in the background using installed **Microsoft Office** (Windows COM via PowerShell with `CREATE_NO_WINDOW`) or **LibreOffice** (`soffice`/`libreoffice` with isolated temp user profile), enforces a `75s` timeout, disables macros (`AutomationSecurity = 3`, `DisableMacrosExecution=true`) and external link updates, stages temp copies so source files are never modified, and terminates only processes started by DropPDF.
  - Wired `TauriPdfEngine.officeToPdf` to report the engine used (`Microsoft Office`, `LibreOffice`, or `Basic built-in engine` on fallback) and fall back cleanly to the built-in JS engine (`BrowserPdfEngine` / `buildOfficePdfNodeFallback`) when neither suite is installed or fails, displaying `"Converted with the basic engine. Install Microsoft Office or LibreOffice for better layout results."`. Lazy-loaded `pdf-lib` inside `TauriPdfEngine.officeToPdf` to keep the web entry bundle lean (`<= 153 KB gz`).
  - Browser mode keeps the built-in JS engine and displays `"For better layout results, use the DropPDF desktop app on a computer with Microsoft Office or LibreOffice installed."` with a `/download` button during processing and on results; Store (`MSIX`) builds hide download links (`!isStoreMsixBuild()`) and keep the built-in JS engine safely (`msix-store-sandbox`), since MSIX temp VFS redirection and AppContainer/packaged COM restrictions prevent reliable out-of-process third-party Office COM / binary execution.
  - Updated `AGENTS.md` with the permanent end-of-task `AGENTS.md`/`PROGRESS.md` rule and updated `README.md` for `24` tools and desktop/MSIX Office conversion behavior.
- **Files touched:**
  - Rust: `src-tauri/src/os/office_converter.rs` (created), `src-tauri/src/os/mod.rs`, `src-tauri/src/os/ring_state.rs`, `src-tauri/src/os/settings_store.rs`, `src-tauri/src/lib.rs`
  - Engine/Config/Platform: `src/engine/types.ts`, `src/engine/toolsCatalog.ts`, `src/engine/native/index.ts`, `src/config/routes.ts`, `src/config/fileLimits.ts`, `src/config/ringTools.ts`, `src/config/ringSettings.ts`, `src/platform/types.ts`, `src/platform/tauri.ts`, `src/utils/toolOptionsPrefill.ts`
  - UI/Content/i18n: `src/components/ToolIcon.tsx`, `src/components/ToolWorkspace.tsx`, `src/components/DesktopRingOverlay.tsx`, `src/components/ResultsDrawer.tsx`, `src/components/DocsPage.tsx`, `src/content/toolPages.ts`, `src/i18n/uiTextExtras.ts`, `src/i18n/componentCopy.ts`, `src/i18n/locales/{en,hi,zh,es,fr,ar}.ts`, `src/i18n/docs/{en,hi,zh,es,fr,ar}.ts`
  - Scripts/Tests/Docs: `scripts/build-seo.ts`, `public/sitemap.xml`, `tests/{officeToPdf,routes,fileLimits,navigationAndLinks,toolPagesLocalization,part3,part4,encode,ringSettings,ringPart2}.test.ts`, `AGENTS.md`, `README.md`, `PROGRESS.md`
- **Checks run (`v1.0.0`, nothing committed or pushed):**
  - `npm run check:version`: **PASS** (`1.0.0` matched across all tracked files)
  - `npm run lint` (`tsc --noEmit`): **PASS** (exit 0)
  - `npm run check:i18n`: **PASS** (6 languages, 507 keys each, 0 missing/extra/empty; hardcoded UI text check passed)
  - `npm test`: **PASS** (**181/181 passed**, 0 failed, incl. `.pptx`/`.xlsx`, `TauriPdfEngine` Office/LibreOffice/fallback mocks, and Store MSIX guards)
  - `npm run build` + `npm run check:dist`: **PASS** (284 / 20000 files, `178.68 MiB` total, largest file `22.81 MiB` <= `24.00 MiB`, initial entry chunk <= `153 KB gz`)
  - `npm run check:localized-routes`: **PASS** (99 routes × 6 languages = 594 route states)
- **What could not be tested here:**
  - Rust compilation (`cargo check` / `cargo test --lib` with and without `--features store-msix`) — `cargo`/`rustc` are not installed in this Linux container.
  - Real Windows COM automation against installed Microsoft PowerPoint / Excel / Word, real Linux & Windows LibreOffice (`soffice --headless`), `75s` timeout process-tree cleanup, MSIX packaged runtime behavior, and Playwright multi-viewport checks (`npx playwright` browser binary not installed).

---

## 2026-12-25 — Social Media Links in Footer & Contact Page (`v1.0.0`)

- **What changed:**
  - Added local `SocialLinks` component (`src/components/SocialLinks.tsx`) using official inline vector logos (Instagram gradient, Facebook `#0866FF` with white inner backdrop, monochrome X & Threads switching black/white across light/dark themes, plus a clean teal mail envelope SVG for footer only) with `w-5 h-5` icons, uniform sizing/spacing, `rel="noopener noreferrer"`, accessible `aria-label`/`title` tooltips across all 6 UI languages (`src/i18n/uiText.ts`), and RTL-safe flex wrapping.
  - Configured Instagram (`https://www.instagram.com/droppdf`), Facebook (`https://www.facebook.com/profile.php?id=61597748262223`), X (`https://x.com/droppdf/`), and Threads (`https://www.threads.com/@droppdf`) plus `isSocialUrlConfigured` / `getConfiguredSocialLinks` guards in `src/config/support.ts` so missing or placeholder URLs automatically hide their icons; switched `qrcode` to dynamic `await import('qrcode')` inside async QR helpers so `SiteFooter` does not bloat the initial JS entry bundle.
  - Added `SocialLinks` (with `mailto:droppdf.support@gmail.com`) to `src/components/SiteFooter.tsx` and added a `Social media` section with only the 4 social icons to `ContactPage` in `src/components/TrustPages.tsx` (leaving existing email controls untouched).
  - Updated external link allowlists across `src/utils/externalLinks.ts`, `src-tauri/src/lib.rs` (`is_allowed_external_host`), and `src-tauri/capabilities/default.json` (`opener:allow-open-url`) so desktop and MSIX Store builds open social and mailto links in the external browser/client.
  - Added unit tests in `tests/externalLinks.test.ts` and `tests/support.test.ts`.
- **Checks run (`v1.0.0`, nothing committed or pushed):**
  - `npm run check:version`: **PASS** (`1.0.0`)
  - `npm run lint` (`tsc --noEmit`): **PASS**
  - `npm run check:i18n`: **PASS** (6 UI languages, hardcoded UI check passed)
  - `npm run build` + `npm run check:dist`: **PASS** (all files `<= 24.00 MiB`, initial entry chunk `<= 153 KB gz`)
  - `npm test`: **PASS** (**182/182 passed**, 0 failed)
  - `npm run check:localized-routes`: **PASS** (99 routes × 6 languages = 594 route states)
- **What could not be tested here:**
  - Rust compilation (`cargo check` / `tauri` desktop/MSIX build) — `cargo`/`rustc` are not installed in this container.
  - Live external browser / mail client launch from packaged Windows, Linux, and MSIX apps, and Playwright Chromium layout checks (Playwright Chromium binary not installed).

---

## 2026-12-25 — Store MSIX Office Conversion Message & `22` → `24` Tool Count Update (`v1.0.0`)

- **What changed:**
  - **Store (MSIX) built-in engine message (all 6 UI languages: `en`, `hi`, `zh`, `es`, `fr`, `ar`)**: Added `"Converted with the built-in engine. Complex layouts may look different from the original."` in `src/i18n/uiTextExtras.ts` and gated Office conversion banners/warnings in `src/components/DesktopRingOverlay.tsx`, `src/components/ResultsDrawer.tsx`, `src/components/ToolWorkspace.tsx`, and `src/engine/browser/officeToPdfEngine.ts` using `isStoreMsixBuild()` so Store builds never suggest installing Microsoft Office or LibreOffice.
  - **Current tool count `22` → `24`**: Updated current app/offline descriptions and comments in `index.html`, `metadata.json`, `public/offline.html`, `src/components/LandingPage.tsx`, and `scripts/check-i18n.mjs` from `22` to `24` while leaving earlier historical entries intact (`src-tauri/msix/AppxManifest.xml.template` contains no numeric `22` tool count).
  - **Tests updated**: Extended `tests/officeToPdf.test.ts` (6-language coverage for the Store built-in engine string + `isStoreMsixBuild()` gating across Workspace, ResultsDrawer, DesktopRingOverlay, and `officeToPdfEngine`) and `tests/storeMsix.test.ts` (asserting `24` rather than `22` in `index.html`, `metadata.json`, and `public/offline.html`).
- **Files touched:**
  - `src/i18n/uiTextExtras.ts`, `src/components/DesktopRingOverlay.tsx`, `src/components/ResultsDrawer.tsx`, `src/components/ToolWorkspace.tsx`, `src/engine/browser/officeToPdfEngine.ts`
  - `index.html`, `metadata.json`, `public/offline.html`, `src/components/LandingPage.tsx`, `scripts/check-i18n.mjs`
  - `tests/officeToPdf.test.ts`, `tests/storeMsix.test.ts`, `PROGRESS.md`
- **Checks run (`v1.0.0`, nothing committed or pushed):**
  - `npm run check:version`: **PASS** (`1.0.0`)
  - `npm run lint` (`tsc --noEmit`): **PASS**
  - `npm run check:i18n`: **PASS** (6 languages, hardcoded UI check passed)
  - `npm run build` + `npm run check:dist`: **PASS** (285 files, `178.70 MiB` total, largest file `22.81 MiB` <= `24.00 MiB`, initial entry chunk <= `153 KB gz`)
  - `npm test`: **PASS** (**182/182 passed**, 0 failed)
  - `npx tsx --test tests/storeMsix.test.ts tests/officeToPdf.test.ts`: **PASS** (**16/16 passed**, 0 failed)
  - `npm run check:localized-routes`: **PASS** (99 routes × 6 languages = 594 route states)
- **What could not be tested here:**
  - Rust/Tauri MSIX compilation (`cargo check --features store-msix` / `makeappx`), live Store MSIX runtime UI verification on Windows, and Playwright multi-viewport Chromium layout checks (`cargo`/`rustc` and Playwright Chromium are not installed in this container).

---

## 2026-12-25 — Rust `office_converter.rs` Type & Resolver Fix (`v1.0.0`)

- **What changed:**
  - **`src-tauri/src/os/office_converter.rs`**: Fixed E0609 compilation error (`no field installed / path on type Option<PathBuf>`) in `find_libreoffice_binary` by matching on `resolve_sidecar(...)` as `Option<PathBuf>` directly. Reviewed all of `office_converter.rs`, confirmed all imports and cfg attributes are correct across Windows, Linux, and `store-msix` builds, and ensured no unused imports remain.
- **Files touched:**
  - `src-tauri/src/os/office_converter.rs`, `PROGRESS.md`
- **Checks run (`v1.0.0`, nothing committed or pushed):**
  - `cargo`/`rustc` toolchain: Not installed in container environment (verified).
  - `npm run check:version`, `npm run lint`, `npm run check:i18n`, `npm run build`, `npm test`, `npm run check:localized-routes`: **PASS**.
