# DropPDF

**Drop it. Don't upload it.**  
100% offline, local-first PDF and image toolkit for Windows, Linux, and the browser.

Files never leave your device. Every operation runs locally inside Web Workers and bundled WebAssembly (`pdf-lib`, `pdfjs-dist`, `qpdf-wasm`, Tesseract OCR with `eng`/`hin`/`guj` packs, and on-device ONNX background removal) or via the Tauri v2 desktop wrapper.

---

## Features

- **Radial Drop Ring & `Ctrl+Shift+D`**: Drag any PDF, image, or Office document onto the window to summon a radial tool ring right at your pointer, or use the full 23-tool grid.
- **23 Local Tools**:
  - **Organize**: Merge, Split, Rotate, Reorder, Delete Pages, Compress (never inflates files)
  - **Convert from PDF**: PDF to Images, Extract Text, OCR (Searchable PDF in English/Hindi/Gujarati), PDF to Word (`.docx`), PDF to Excel (`.xlsx`), Base64 Converter (any file `<->` Base64 / data URI)
  - **Convert to PDF**: Images to PDF, Office to PDF (`.docx`/`.xlsx`/`.csv`/`.txt`)
  - **Edit & Secure**: Lossless AES-256 Add/Remove Password (`qpdf-wasm`), Watermark, Page Numbers, Metadata Editor, Flatten, Sign & Annotate
  - **Images**: Resize/Compress/Convert/EXIF Strip, Local Background Removal (quality presets, full-res mask controls, Restore/Erase brushes, PNG/WebP/JPG export)
- **Zero Telemetry**: No analytics, no cookies, no user accounts, no runtime CDNs (optional larger background-removal models download only on demand).

---

## Publishing Desktop Releases & Hosting the Website

Follow these steps to publish automated Windows & Linux installers and host the web app:

1. Put your GitHub repository in `src/config/releases.ts` (or set `VITE_GITHUB_REPO` in your hosting environment).
2. On GitHub, open **Repo Settings -> Actions -> General -> Workflow permissions -> Read and write**.
3. Create and push a release tag:
   ```bash
   git tag v0.1.7 && git push origin v0.1.7
   ```
4. Wait for the **Release Desktop Installers** Actions run to finish; the GitHub Release and stable installer downloads (`DropPDF-Setup.exe`, `DropPDF-Setup.msi`, `DropPDF.AppImage`, `DropPDF.deb`) are published automatically.
5. Host the website (Cloudflare Pages / Netlify / GitHub Pages):
   - Build command: `npm run build`
   - Output directory: `dist`
   - SPA fallback is already included (`public/_redirects` and `public/404.html`).
6. Test the **Download for Windows** button and secondary installer links on the live site.

See [BUILD.md](./BUILD.md) for local development commands, self-testing (`/selftest`), and manual Tauri desktop compilation details.

---

## License

[MIT](./LICENSE)
