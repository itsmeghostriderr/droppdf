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

## 3. Manual Test Checklist (All 22 Tools)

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
22. **Remove Background**: Drop photo -> verify transparent PNG output on checkerboard preview offline.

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
   - `src-tauri/target/release/bundle/msi/DropPDF_0.1.0_x64_en-US.msi`
   - `src-tauri/target/release/bundle/nsis/DropPDF_0.1.0_x64-setup.exe`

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
   - `src-tauri/target/release/bundle/appimage/DropPDF_0.1.0_amd64.AppImage`
   - `src-tauri/target/release/bundle/deb/DropPDF_0.1.0_amd64.deb`

---

## 6. Switching On Native Sidecars

`src/engine/native/index.ts` and `src/platform/tauri.ts` isolate all desktop IPC behind the same `PdfEngine` and `PlatformBridge` interfaces with zero OS-specific code in UI components. Missing native sidecars fall back seamlessly to the bundled `BrowserPdfEngine` so desktop builds work out of the box. To wire native CLI sidecars in `src-tauri/src/lib.rs`, replace `dispatch_sidecar_notice` with invocations via `sidecars::resolve_sidecar` for `qpdf`, `pymupdf`, `tesseract`, `libreoffice` (`soffice --headless --convert-to pdf`), and `rembg`.

---

## 7. Automated GitHub Releases & Website Hosting

1. Put your username in `src/config/releases.ts` (or set `VITE_GITHUB_REPO` in your hosting environment).
2. In GitHub: **Repo Settings -> Actions -> General -> Workflow permissions -> Read and write**.
3. Run:
   ```bash
   git tag v0.1.0 && git push origin v0.1.0
   ```
4. Wait for the Actions run to finish; the release is published automatically with `DropPDF-Setup.exe`, `DropPDF-Setup.msi`, `DropPDF.AppImage`, and `DropPDF.deb`.
5. Host the website (Cloudflare Pages / Netlify / GitHub Pages: build `npm run build`, output `dist`, SPA fallback already included via `public/_redirects` and `public/404.html`).
6. Test the Download button on the live site.

