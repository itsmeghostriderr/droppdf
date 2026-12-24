# DropPDF — Build, Test & Desktop Packaging Guide

DropPDF is a **100% offline, local-first PDF and image toolkit**. All file operations execute on your device in Web Workers / WASM (browser) or native sidecars (Tauri desktop).

---

## 1. Browser App (Development & Production PWA)

### Prerequisites
- Node.js 20+ (22 recommended)
- npm 10+

### Commands
```bash
# 1. Install dependencies
npm install

# 2. Run in development (serves on http://localhost:3000 with PWA service worker)
npm run dev

# 3. Open the dev-only self-test suite in browser
# http://localhost:3000/selftest

# 4. Type-check and run engine unit tests
npm run lint
npm test

# 5. Build production PWA bundle (precaches WASM, OCR packs, and BG-removal model)
npm run build
npm run preview
```

---

## 2. Bundled Offline Assets (Zero Runtime CDN)

All heavy client-side assets are bundled under `public/` and precached by Workbox:
- `public/wasm/qpdf.wasm` — lossless AES-256 PDF encryption & decryption (`@neslinesli93/qpdf-wasm`)
- `public/tesseract/{worker.min.js,core/,lang/}` — Tesseract.js worker, SIMD/LSTM WASM cores, and `eng`/`hin`/`guj` traineddata
- `public/bg-removal/` — `@imgly/background-removal` `isnet_quint8` ONNX chunks + `onnxruntime-web` WASM + `resources.json`
- `public/pdfjs/standard_fonts/` — PDF.js standard font fallback files

---

## 3. Manual Test Checklist (All 23 Tools)

1. **Merge PDFs**: Drop 2+ PDFs, reorder with arrows, run -> verify combined page count.
2. **Split PDF**: Test `Ranges` (`1-2`), `Select` (thumbnail clicks), and `Every Page` (ZIP download).
3. **Rotate Pages**: Rotate all pages 90°, or click individual thumbnails -> verify rotation.
4. **Reorder Pages**: Drag-and-drop thumbnails or use arrow buttons -> verify new sequence.
5. **Delete Pages**: Click thumbnails (or Odd/Even) -> verify removed pages are gone.
6. **Compress PDF**: Test Low / Medium / High -> verify Before/After byte readout and original preservation if already smaller.
7. **Images to PDF**: Drop JPG/PNG/WebP -> set A4/Letter/Fit + margin -> verify PDF output.
8. **Office to PDF**: Drop `.docx`, `.xlsx`/`.csv`, or `.txt` -> verify paginated PDF.
9. **PDF to Images**: Export PNG/JPG at 72/150/300 DPI -> verify ZIP archive.
10. **Extract Text**: Drop selectable PDF -> verify `.txt` download and live text preview.
11. **OCR (Searchable PDF)**: Pick English, Hindi, or Gujarati -> verify searchable PDF + `.txt` transcript offline.
12. **PDF to Word**: Drop text PDF -> verify `.docx` opens in Word / LibreOffice.
13. **PDF to Excel**: Drop tabular PDF -> verify `.xlsx` opens with columns aligned.
14. **Add Password**: Enter opening password + permissions -> verify AES-256 encrypted PDF prompts for password when reopened and preserves vector text.
15. **Remove Password**: Drop password-protected PDF + supply password -> verify unlocked PDF opens freely and text stays selectable.
16. **Watermark**: Test text and PNG image watermark, opacity, angle, and Tile position.
17. **Page Numbers**: Test bottom-center / top-right and `Page 1 of N` format.
18. **Metadata Editor**: Load PDF, verify existing fields populate, edit Title/Author, save & re-inspect.
19. **Flatten PDF**: Drop fillable PDF -> verify fields are baked cleanly.
20. **Sign & Annotate**: Draw or upload signature, add text stamp & highlight, click page to place -> verify baked PDF.
21. **Image Utilities**: Test Resize, Compress, Convert (PNG/JPG/WebP), and EXIF/GPS strip.
22. **Remove Background**: Drop photo -> pick Fast/Balanced/High quality, test live mask sliders (threshold, feather, edge shift, fill holes, remove specks, defringe), Restore/Erase brushes + undo/redo + Before/After slider, export PNG/WebP/JPG.
23. **Base64 Converter**: Encode any file to plain / data URI / wrapped 76-char / URL-safe Base64; decode plain/data URI/URL-safe back to binary and verify magic-byte MIME/extension detection & preview.

---

## 4. Known Browser Limitations (Best-Effort Tools)

- **PDF → Word / Excel Fidelity**: Uses `pdfjs-dist` X/Y text-coordinate heuristics. Works well for clean text reports and aligned tables; complex multi-column magazine layouts or scanned tables (run OCR first) are best-effort.
- **Office → PDF Fidelity**: Uses `mammoth` (`.docx`) and `SheetJS` (`.xlsx`) rendered into `jsPDF`. Preserves text, headings, lists, and cell values, but drops complex Office themes, embedded charts, and macros.
- **HEIC Encoding**: Standard browsers lack native `.heic` encoders; PNG/JPG/WebP conversions run natively.

---

## 5. Building Windows & Linux Desktop Installers (Tauri v2)

### A. Windows (`.msi` and NSIS `.exe`)
1. Install Rust via `winget install Rustlang.Rustup` (or `https://rustup.rs`).
2. Install Visual Studio 2022 Build Tools with **Desktop development with C++** and Windows 10/11 SDK.
3. Ensure Microsoft Edge WebView2 Runtime is installed (included on Windows 11).
4. Install Tauri CLI and build:
   ```powershell
   npm install
   npm install -D @tauri-apps/cli
   npx tauri build
   ```
   Outputs:
   - `src-tauri/target/release/bundle/msi/DropPDF_0.1.10_x64_en-US.msi`
   - `src-tauri/target/release/bundle/nsis/DropPDF_0.1.10_x64-setup.exe`

### B. Linux (`.AppImage` and `.deb`)
1. Install Rust:
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```
2. Install system WebKitGTK & tray dependencies (Ubuntu / Debian):
   ```bash
   sudo apt-get update
   sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
     libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev patchelf
   ```
3. Install Tauri CLI and build:
   ```bash
   npm install
   npm install -D @tauri-apps/cli
   npx tauri build
   ```
   Outputs:
   - `src-tauri/target/release/bundle/appimage/DropPDF_0.1.10_amd64.AppImage`
   - `src-tauri/target/release/bundle/deb/DropPDF_0.1.10_amd64.deb`

---

## 6. Windows Desktop Drag Ring — Manual Test Checklist (Offline Wi-Fi OFF)

Run every step on a real Windows 10/11 desktop after installing `DropPDF-Setup.exe` with Wi-Fi disabled:

1. **Post-install Tray Launch**: Installer finishes and launches DropPDF in `--tray` mode with NO main window shown; verify the DropPDF tray icon appears in the Windows taskbar overflow/tray.
2. **Drag from Windows Explorer (PDF)**: With the main window closed, pick up any `.pdf` in File Explorer and drag > 8 px; verify the radial ring pops up centered at the cursor without stealing focus. Drop onto `Compress` -> verify `*_compressed.pdf` is created next to the original (never overwriting it) and Open / Show in folder / Undo toast appears.
3. **Drag from Desktop**: Drag an image (`.png` / `.jpg`) from the Windows Desktop -> verify the Image ring opens (`Images to PDF`, `Compress`, `Resize`, `Convert`, `Remove Background`).
4. **Multi-file Merge**: Select 2 PDFs in Explorer and drag -> verify `Merge` appears on the ring and combines both PDFs cleanly.
5. **Non-supported / Folder Filter**: Drag a folder or unsupported file (e.g. `.exe` / `.zip`) -> verify NO ring appears.
6. **Cancel Paths**: Start a drag so the ring opens, then press `Esc` or drop outside segments -> verify the ring disappears cleanly without opening the main window or leaving focus stuck.
7. **Multi-monitor & High-DPI**: Test at `125%` and `150%` display scaling and across primary + secondary monitors (including near screen edges/corners) -> verify ring stays centered on cursor and clamped inside that monitor's work area.
8. **Trigger Mode & Ring Customization**: Open tray menu -> `Settings`, switch to **Ring** tab -> switch Trigger Mode to `Hold Alt`, change Ring Size to `Large`, reorder/toggle tools (verify max 8 block / min 3 warning), verify Explorer drag only shows ring when `Alt` is held and immediately reflects new tool order.
9. **Autostart After Reboot**: Accept first-run `"Start DropPDF with Windows?"` dialog (or enable in Settings -> Ring), reboot Windows, and verify tray icon + Explorer drag ring work before opening the main app window.
10. **Fallback Paths**:
    - Press global hotkey (`Ctrl+Shift+D`) while files are selected in Explorer -> verify ring opens at cursor.
    - Right-click a `.pdf` in Explorer -> `DropPDF` submenu (`Merge`, `Compress`, `Convert to Word`, `OCR`, `Open with DropPDF`) -> verify command runs / queues the selected file.
    - Open `Settings -> Ring -> Diagnostics` -> click `Test ring now` and `Copy diagnostics`.

---

## 7. Switching On Native Sidecars

`src/engine/native/index.ts` and `src/platform/tauri.ts` isolate all desktop IPC behind the same `PdfEngine` and `PlatformBridge` interfaces with zero OS-specific code in UI components. Missing native sidecars fall back seamlessly to the bundled `BrowserPdfEngine` so desktop builds work out of the box. To wire native CLI sidecars in `src-tauri/src/lib.rs`, replace `dispatch_sidecar_notice` with invocations via `sidecars::resolve_sidecar` for `qpdf`, `pymupdf`, `tesseract`, `libreoffice` (`soffice --headless --convert-to pdf`), and `rembg`.

---

## 8. Automated GitHub Releases & Website Hosting

1. Put your username in `src/config/releases.ts` (or set `VITE_GITHUB_REPO` in your hosting environment).
2. In GitHub: **Repo Settings -> Actions -> General -> Workflow permissions -> Read and write**.
3. Run:
   ```bash
   git tag v0.1.10 && git push origin v0.1.10
   ```
4. Wait for the Actions run to finish; the release is published automatically with `DropPDF-Setup.exe`, `DropPDF-Setup.msi`, `DropPDF.AppImage`, and `DropPDF.deb`.
5. Host the website (Vercel recommended — see Section 9; or Cloudflare Pages / Netlify / GitHub Pages using `public/_redirects` and `public/404.html`).
6. Test the Download button on the live site.

---

## 9. Deploying the Website on Vercel

DropPDF includes `vercel.json` at the repository root configured for the static Vite PWA only (no Rust, `cargo`, or Tauri required).

1. Open [Vercel](https://vercel.com/new) and **Import** your GitHub repository (`itsmeghostriderr/droppdf`).
2. Confirm the project settings match `vercel.json`:
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Node.js Version**: `22.x` (automatically selected from `package.json` `"engines": { "node": ">=22.13.0" }`)
3. **Domain configuration**: To change the domain, edit `siteUrl` in `src/config/site.json`, commit and push.
4. **Optional Environment Variable**: In **Project Settings -> Environment Variables**, add `VITE_GITHUB_REPO` (e.g. `itsmeghostriderr/droppdf`) if you fork or rename the repository and want to override `src/config/releases.ts` without editing code.
5. Click **Deploy**.
6. **Automatic Deployments**:
   - Every push to `main` automatically deploys to **Production**.
   - Pushes to any other branch or pull request automatically create isolated **Preview** deployments.
   - `vercel.json` defines an `ignoreCommand` that skips redundant Vercel builds whenever a commit only edits `src-tauri/`, `.github/`, `BUILD.md`, `README.md`, or `LICENSE`.
7. After deploy, verify:
   - `/` loads the landing page and `/tools/*`, `/docs`, `/download`, `/encode/*`, `/app`, `/simulate-ring`, `/selftest` survive hard refresh cleanly, and unknown paths return a real HTTP 404.
   - `/sw.js` serves with `Cache-Control: no-cache` and `Service-Worker-Allowed: /`, `/wasm/*.wasm` and `/assets/*.wasm` serve with `Content-Type: application/wasm`, and Settings -> Offline Status confirms precached assets work offline.

---

## 10. Deploying on Cloudflare (Workers static assets)

DropPDF includes `wrangler.jsonc`, `public/_redirects`, and `public/_headers` for hosting on **Cloudflare Workers static assets** (no Rust, `cargo`, or Tauri required).

- **Build command**: `npm install && npm run build`
- **Deploy command**: `npx wrangler deploy`
- **Environment variable**: `NODE_VERSION=22`
- **Worker name**: The Worker name in Cloudflare must equal `"name"` in `wrangler.jsonc` (currently `"droppdf"`).
- **Output folder**: Configured in `wrangler.jsonc` under `assets.directory` (`"./dist"`), with `not_found_handling: "404-page"`.
- **Changing the site address**: Edit only `siteUrl` in `src/config/site.json`, then rebuild and redeploy.
- **Worker & static serving rule**: `wrangler.jsonc` sets `"main": "worker/index.ts"`, `"assets.binding": "ASSETS"`, and `"run_worker_first": ["/api/*"]`. Only `/api/*` requests hit the Worker; all static pages, JS, CSS, WASM, OCR packs, and fonts continue bypassing the Worker and stay free and unlimited.
- **Tamper-protected settings cookie (`SETTINGS_SECRET`)**:
  - The Worker exposes `GET /api/settings` and `POST /api/settings`, storing theme, language, `autoDownload`, and `autoUseResultAsCurrent` in an HMAC-SHA256-signed `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000` cookie (`droppdf_settings`).
  - Set the secret once in Cloudflare before testing Save in Settings (minimum 16 chars; 32+ random bytes recommended):
    ```bash
    openssl rand -base64 32 | npx wrangler secret put SETTINGS_SECRET
    ```
  - Never commit or hardcode `SETTINGS_SECRET`. Without it, `GET /api/settings` returns default settings and `POST /api/settings` returns HTTP `503`.
- **Hosting limits & project size guard**:
  - Cloudflare's free plan limits are **25 MiB per file** and **20,000 files**.
  - This project enforces a **24 MiB per file** safety limit (with warnings starting at **23 MiB** and **15,000 files**). Thresholds live in `scripts/dist-limits.json`.
  - `scripts/check-dist.mjs` runs automatically before every build (`prebuild` checks `public/`) and after every build (`postbuild` checks `dist/`), and can be run manually with `npm run check:dist`.
  - It prints the file count, total size, and the 10 largest files, warns on files between 23 MiB and 24 MiB or missing expected `dist` files (`index.html`, `404.html`, `robots.txt`, `sitemap.xml`, `ads.txt`, `_redirects`, `_headers`), and fails with exit code `1` if any file exceeds 24 MiB or if the total file count reaches 20,000.
  - Because `src-tauri/tauri.conf.json` calls `npm run build` with no separate desktop build mode, the guard runs on every build.
  - **When the size guard fails**, check the printed source hint and fix it by: using a smaller variant of that package, keeping the previous package version, splitting the file into chunks of 24 MiB or smaller, or serving it from separate storage.
