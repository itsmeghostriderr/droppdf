# DropPDF

**Drop it. Don't upload it.**  
100% offline, local-first PDF, image, and Base64/Encode toolkit for Windows, Linux, and the browser.

Files never leave your device. Every operation runs locally inside Web Workers and bundled WebAssembly (`pdf-lib`, `pdfjs-dist`, `qpdf-wasm`, Tesseract OCR with 8 local language/orientation packs, and on-device ONNX background removal) or via the Tauri v2 desktop wrapper.

- **Current repo version**: `1.0.0`
- **Latest published release**: `v0.1.7`

---

## Features

- **Radial Drop Ring & `Ctrl+Shift+D`**: Drag any PDF, image, or Office document onto the window (or use the desktop drag ring / global shortcut) to summon a radial tool ring right at your pointer, with customizable slots, trigger modes, and diagnostics.
- **24 PDF & Image Tools** (`src/engine/toolsCatalog.ts`):
  - **Organize (6)**: Merge PDFs, Split PDF, Rotate Pages, Reorder Pages, Delete Pages, Compress PDF
  - **Convert to PDF (4)**: Images to PDF, PowerPoint to PDF (`.pptx`/`.ppt`), Excel to PDF (`.xlsx`/`.xls`/`.csv`), Office to PDF (`.docx`/`.xlsx`/`.xls`/`.csv`/`.pptx`/`.txt`/`.md`) — desktop builds automatically use locally installed Microsoft Office (Windows) or LibreOffice in the background with macros/external links disabled, falling back cleanly to the built-in JS engine
  - **Convert from PDF (5)**: PDF to Images, Extract Text, OCR (Searchable PDF), PDF to Word (`.docx`), PDF to Excel (`.xlsx`)
  - **Edit & Secure (7)**: Add Password (AES-256 via `qpdf-wasm`), Remove Password, Watermark, Page Numbers, Metadata Editor, Flatten PDF, Sign & Annotate
  - **Images (2)**: Image Utilities (Resize, Compress, Convert PNG/JPG/WebP, EXIF/GPS strip), Remove Background (local ONNX with quality presets, mask sliders, Restore/Erase brushes, PNG/WebP/JPG export)
- **41 Encode & Base64 Tools** (`/encode`, `src/encode/encodeCatalog.ts`):
  - **Decoders (9)**, **Encoders (10)**, **Tools (11)**, **Learn (4)**, **Developers (7)** — including text, ASCII, hex, file, image, PDF, audio, video, and code-snippet workflows.
- **Zero File Uploads / Offline-First**: PWA with precached local WASM, OCR traineddata, PDF.js standard fonts, and background-removal assets. Optional settings persistence uses a signed cookie Worker API (`/api/*`). Public web pages include the Google AdSense script (`ca-pub-8385819584363142`) and `/ads.txt`; manual ad units remain disabled (`ADS_ENABLED = false`) and the offline `/app` workspace stays ad-free.

---

## Languages & OCR

- **6 Interface Languages** (`src/i18n/languages.ts`): English (`en`), Hindi (`hi`), Chinese Simplified (`zh` / `zh-Hans`), Spanish (`es`), French (`fr`), and Arabic (`ar`, with full **RTL** layout).
- **OCR Packs** (`public/tesseract/lang/`): English (`eng`), Hindi (`hin`), Gujarati (`guj`), Arabic (`ara`), Chinese Simplified (`chi_sim`), French (`fra`), Spanish (`spa`), and orientation/script detection (`osd`). *Gujarati is an OCR recognition language only — not an interface language.*

---

## Platforms (Web & Desktop)

- **Browser / PWA**: Works on modern desktop and mobile browsers, installable as an offline PWA.
- **Windows (Tauri v2)**: NSIS installer (`DropPDF-Setup.exe`) and MSI (`DropPDF-Setup.msi`), explorer drag ring, tray icon, taskbar progress/attention hooks, native file drag-and-drop, context menu, and optional autostart.
- **Linux (Tauri v2)**: `DropPDF.AppImage` and `DropPDF.deb` (`libwebkit2gtk-4.1-0`, `libgtk-3-0`), desktop entry `Icon`/`StartupWMClass`, X11/Wayland/Flatpak/Snap diagnostics, and `notify-send` notifications.
- *Desktop runtime note*: `v0.1.10` updates taskbar visibility/progress, main-window drag-and-drop, drop ring lifecycle, Windows hook overhead, PDF.js canvas previews (`PdfPreviewPane`), and Tauri CSP; Windows/Linux native builds and runtime verification are still required on target OS machines.

---

## Setup, Run, Test & Build

Requires **Node.js >= 22.13.0** and **npm**.

```bash
# Install dependencies
npm install

# Run development server (http://localhost:3000)
npm run dev

# Localization & hardcoded UI checks
npm run check:i18n

# TypeScript type-check
npm run lint

# Run unit, routing, worker, and i18n tests
npm test

# Production build (SEO pre/post + Vite + 24 MiB dist guard)
npm run build

# Verify localized routes in dist/
npm run check:localized-routes

# Automated multi-viewport layout & overflow check
npm run check:layout

# Standalone dist size/file-count guard
npm run check:dist

# Preview production build
npm run preview
```

For Tauri desktop compilation and manual offline checklists (including `/selftest`), see [BUILD.md](./BUILD.md).

---

## Deploy & Release

### Hosting the Website
- **Cloudflare Workers + Static Assets** (`wrangler.jsonc`, `worker/index.ts`) and **Cloudflare Pages Functions** (`functions/api/settings.ts`):
  - Serves `dist/` with `404-page` handling and handles signed settings cookies on `/api/*`.
  - Every file in the repo and `dist/` must be **24 MiB (25,165,824 bytes) or smaller** (enforced by `npm run check:dist`).
- **Vercel** (`vercel.json`):
  - Build command: `npm run build`, output directory: `dist`.
- **Other static hosts**: SPA/route fallback files are included (`public/_redirects`, `public/404.html`, `public/_headers`).

### Publishing Desktop Releases
1. Confirm the GitHub repository in `src/config/releases.ts` (or set `VITE_GITHUB_REPO`).
2. In GitHub: **Repo Settings → Actions → General → Workflow permissions → Read and write**.
3. Create and push a release tag (e.g. for the next release after `v0.1.7`):
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   ```
4. The **Release Desktop Installers** GitHub Actions workflow builds and publishes `DropPDF-Setup.exe`, `DropPDF-Setup.msi`, `DropPDF.AppImage`, and `DropPDF.deb`.

### Microsoft Store MSIX Package (Optional)
- Trigger the manual **Build Microsoft Store MSIX** workflow (`.github/workflows/msix.yml`, `workflow_dispatch` only) on `windows-latest`, or run `scripts/build-msix.ps1` on Windows with the Windows SDK (`makepri.exe` and `makeappx.exe`).
- Uses Cargo feature `store-msix` and frontend flag `VITE_STORE_MSIX=1`, deriving a 4-part package version (`<version>.0`, e.g. `1.0.0.0`) from `package.json` without affecting the website, `.exe`, `.msi`, or Linux builds.
- Store build disables GitHub release update checks/prompts, hides the unsigned SmartScreen notice and web download links, hides UPI ID/QR while keeping optional Buy Me a Coffee support, uses `Windows.ApplicationModel.StartupTask` for autostart, uses packaged toast notifications, and keeps the built-in JS Office converter (MSIX VFS/AppContainer isolation prevents reliable out-of-process third-party Office COM / desktop binary calls). *Status: MSIX packaging, WinRT `store-msix` compilation, and packaged Explorer behavior have not been verified on Windows yet.*

---

## License

[MIT](./LICENSE)
