# Repository Rules

## Summary
DropPDF (`v1.0.0`) is a 100% offline, local-first PDF, image, and Base64/Encode toolkit for the browser (PWA) and desktop (Tauri v2 for Windows & Linux). All file processing runs client-side in Web Workers / WASM with zero file uploads.

## Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Zustand, `vite-plugin-pwa`
- **Local Engines**: `pdf-lib`, `pdfjs-dist`, `@neslinesli93/qpdf-wasm`, `tesseract.js` (`eng`/`hin`/`guj`), `@imgly/background-removal`, `docx`, `mammoth`, `xlsx`, `jspdf`, `jszip`, `browser-image-compression`, `qrcode`
- **Desktop**: Tauri v2 (Rust) — Windows (NSIS `.exe`, `.msi`) and Linux (`.AppImage`, `.deb`)
- **Edge/Hosting**: Cloudflare Workers + static assets (`wrangler.jsonc`, `worker/index.ts`), Vercel (`vercel.json`)
- **Tests**: Node/TSX test runner (`tsx --test`)

## Folder Map
- `src/` — React app (`components/`, `config/`, `content/`, `encode/`, `engine/`, `hooks/`, `i18n/`, `platform/`, `store/`, `utils/`)
- `src-tauri/` — Tauri v2 Rust wrapper (`Cargo.toml`, `tauri.conf.json`, `src/os/`, `capabilities/`, `nsis/`)
- `worker/` — Cloudflare Worker for signed settings cookie API (`/api/*`)
- `public/` — Static & offline WASM/OCR/BG-removal/font assets, `_headers`, `_redirects`, `robots.txt`, `sitemap.xml`
- `scripts/` — Build & verification scripts (`build-seo.ts`, `check-dist.mjs`, `check-i18n.mjs`, `check-hardcoded-ui.mjs`, `check-localized-routes.mjs`, `check-contrast.ts`)
- `tests/` — Unit, routing, localization, worker, and dist-guard tests
- `.github/workflows/` — `ci.yml`, `rust-check.yml`, `release.yml`

## Real Commands
- `npm run dev` — Start Vite dev server on port 3000
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run all unit/integration tests via `tsx --test`
- `npm run build` — SEO pre/post build + Vite production build + `check:dist`
- `npm run preview` — Preview `dist/`
- `npm run check:i18n` — Run `check-i18n.mjs` and `check-hardcoded-ui.mjs`
- `npm run check:localized-routes` — Verify localized route outputs
- `npm run check:layout` — Run automated multi-viewport layout & overflow check
- `npm run check:dist` — Enforce file-size and file-count limits on `dist/`
- `npm run check:version` — Verify one version across repo files matches `package.json`
- `npm run clean` — Remove `dist` and `server.js`

## Agent Rules
- Read `PROGRESS.md` and run `git status` first before starting work.
- Update `PROGRESS.md` after each completed step.
- Preserve existing work, commits, and uncommitted changes; never reset, revert, or discard.
- Ask before making architecture changes.
- Never commit, tag, push, merge, deploy, publish, or release without explicit permission.
- Never introduce or expose secrets.
- Verify changes with the relevant checks before claiming done.
- Keep all 6 UI languages (`en`, `hi`, `zh`, `es`, `fr`, `ar`), Arabic RTL, Gujarati OCR (OCR-only, not a UI language), all 41 Encode tools, and localization tests intact.
- At the end of every task that changes files, update `AGENTS.md` if project rules, stack, commands, or folder structure changed (project rules only, no task history), and append a dated entry to `PROGRESS.md` listing what changed, files touched, real checks run, and what could not be tested.

## Permanent README & Version Rules
1. **README**: After any change to features, languages, platforms, commands, setup, or deploy, update `README.md` in the same task. Do not describe unfinished work as done.
2. **Version**: Never change the version unless the user asks. When the user asks, use exactly the version given.
3. **One version everywhere**: Website, desktop app, UI, `package.json`, `package-lock.json`, `src-tauri/Cargo.toml` (and `Cargo.lock` if present), `src-tauri/tauri.conf.json`, `.github/workflows/release.yml` default tag, `README.md`, `BUILD.md`, and other docs must match `package.json`. Do not change old release history or changelog entries. Run `npm run check:version` to verify.

## 24 MiB Maximum File Size Rule (Permanent)
- Every file in the repository and in the build output (`dist`) must be **24 MiB (25,165,824 bytes) or smaller**. Cloudflare's hosting limit is 25 MiB, so this leaves a small safety margin.
- Existing files of 24 MiB or smaller are fine. Do not replace, split, or downgrade them just to make them smaller.
- Before adding or upgrading any package, model, wasm, font, or other asset, check its file sizes. If any file that would ship is larger than 24 MiB, **STOP**, report it to the user, and suggest a smaller option.
- After the size guard script exists, run it before reporting any task as done.
- This 24 MiB rule overrides any different size threshold mentioned elsewhere.
