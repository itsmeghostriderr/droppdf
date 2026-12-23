import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { chromium } from 'playwright';
import { createServer } from 'vite';

function getChromiumLaunchOptions() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) {
      return { headless: true, executablePath: c };
    }
  }
  return { headless: true };
}

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x640', width: 360, height: 640 },
  { name: '390x844', width: 390, height: 844 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '640x360', width: 640, height: 360 },
  { name: '900x600', width: 900, height: 600 },
];

const LANGUAGES = [
  { code: 'en', htmlLang: 'en', dir: 'ltr' },
  { code: 'hi', htmlLang: 'hi', dir: 'ltr' },
  { code: 'zh', htmlLang: 'zh-Hans', dir: 'ltr' },
  { code: 'es', htmlLang: 'es', dir: 'ltr' },
  { code: 'fr', htmlLang: 'fr', dir: 'ltr' },
  { code: 'ar', htmlLang: 'ar', dir: 'rtl' },
];

const ALL_ROUTES = [
  '/',
  '/docs',
  '/download',
  '/about',
  '/privacy',
  '/terms',
  '/contact',
  '/encode',
  '/encode/decode-text',
  '/encode/http-request',
  '/encode/learn-ascii',
  '/encode/dev-data-uri',
  '/tools/merge-pdf',
  '/app',
  '/app/delete-pdf-pages',
  '/app/merge-pdf',
  '/app/compress-pdf',
  '/app/ocr-pdf',
  '/app/protect-pdf',
  '/app/remove-background',
  '/app/sign-pdf',
  '/app/base64-pdf',
  '/simulate-ring',
  '/selftest',
  '/not-a-real-route',
];

const HIGH_RISK_ROUTES = [
  '/',
  '/docs',
  '/download',
  '/encode',
  '/encode/http-request',
  '/tools/merge-pdf',
  '/app',
  '/app/delete-pdf-pages',
  '/app/merge-pdf',
  '/app/compress-pdf',
  '/app/protect-pdf',
  '/app/remove-background',
  '/app/sign-pdf',
  '/simulate-ring',
  '/selftest',
];

const HIGH_RISK_VIEWPORTS = [
  VIEWPORTS[0], // 320x568
  VIEWPORTS[5], // 640x360
  VIEWPORTS[6], // 900x600
  VIEWPORTS[4], // 1280x720
];

const baseSettings = {
  themeMode: 'dark',
  autoDownload: false,
  autoUseResultAsCurrent: false,
};

async function makeTestPdfBytes() {
  const doc = await PDFDocument.create();
  const p1 = doc.addPage([400, 500]);
  p1.drawText('DropPDF layout test page 1', { x: 40, y: 420, size: 16 });
  const p2 = doc.addPage([400, 500]);
  p2.drawText('DropPDF layout test page 2', { x: 40, y: 420, size: 16 });
  return Buffer.from(await doc.save());
}

async function waitRaf(page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

async function auditPageLayout(page, label, failures) {
  const result = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const scrollW = document.documentElement.scrollWidth;
    const issues = [];

    if (scrollW > vw + 1) {
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.overflow-x-auto, .overflow-auto')) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > vw + 2 || r.left < -2) {
          // Skip elements clipped cleanly by an overflow-x:hidden/auto ancestor
          let clipped = false;
          let p = el.parentElement;
          while (p && p !== document.body && p !== document.documentElement) {
            const ps = getComputedStyle(p);
            if (ps.overflowX === 'hidden' || ps.overflowX === 'auto' || ps.overflowX === 'clip') {
              const pr = p.getBoundingClientRect();
              if (pr.left >= -2 && pr.right <= vw + 2) {
                clipped = true;
                break;
              }
            }
            p = p.parentElement;
          }
          if (!clipped) {
            offenders.push({
              tag: el.tagName,
              text: (el.textContent || '').trim().slice(0, 60),
              className: typeof el.className === 'string' ? el.className.slice(0, 100) : '',
              left: Math.round(r.left),
              right: Math.round(r.right),
              vw,
            });
            if (offenders.length >= 4) break;
          }
        }
      }
      issues.push({
        type: 'horizontal-overflow',
        scrollW,
        vw,
        offenders,
      });
    }

    const isVisible = (el) => {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const rectsOverlap = (a, b) => {
      const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      return xOverlap > 2 && yOverlap > 2;
    };

    // Check interactive element overlap & clipping inside headers, footers, dialogs, and result cards
    const containers = [
      ...document.querySelectorAll('header'),
      ...document.querySelectorAll('footer'),
      ...document.querySelectorAll('[role="dialog"]'),
      ...document.querySelectorAll('[data-testid="tool-result-card"]'),
    ];

    for (const container of containers) {
      if (!isVisible(container)) continue;
      const tag = container.getAttribute('role') || container.tagName.toLowerCase();
      const target =
        tag === 'dialog' && container.firstElementChild instanceof HTMLElement
          ? container.firstElementChild
          : container;
      const cr = target.getBoundingClientRect();

      if (tag === 'dialog') {
        if (cr.top < -2 || cr.left < -2 || cr.right > vw + 2 || cr.bottom > vh + 2) {
          issues.push({
            type: 'dialog-clipped',
            label: container.getAttribute('aria-label') || container.getAttribute('aria-labelledby') || '',
            rect: {
              top: Math.round(cr.top),
              left: Math.round(cr.left),
              right: Math.round(cr.right),
              bottom: Math.round(cr.bottom),
            },
            vw,
            vh,
          });
        }
        // Verify dialog panel is not hidden underneath a sticky header at its top edge
        const probeX = Math.max(2, Math.min(vw - 2, cr.left + cr.width / 2));
        const probeY = Math.max(2, Math.min(vh - 2, cr.top + Math.min(18, cr.height / 2)));
        const hit = document.elementFromPoint(probeX, probeY);
        if (hit && !container.contains(hit) && hit !== container) {
          issues.push({
            type: 'dialog-occluded',
            label: container.getAttribute('aria-label') || container.getAttribute('aria-labelledby') || '',
            hitTag: hit.tagName,
            hitClass: typeof hit.className === 'string' ? hit.className.slice(0, 80) : '',
            probe: { x: Math.round(probeX), y: Math.round(probeY) },
          });
        }
      }

      const controls = [...container.querySelectorAll('button, a[href]')].filter((el) => {
        if (!isVisible(el)) return false;
        // Ignore sr-only skip links
        const cls = typeof el.className === 'string' ? el.className : '';
        if (cls.includes('sr-only')) return false;
        // Ignore nested interactive elements inside each other
        return true;
      });

      // Check control clipping inside header horizontally
      if (tag === 'header') {
        for (const el of controls) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > vw + 2 || r.left < -2) {
            issues.push({
              type: 'header-control-clipped',
              text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 50),
              left: Math.round(r.left),
              right: Math.round(r.right),
              vw,
            });
          }
        }
      }

      for (let i = 0; i < controls.length; i += 1) {
        const a = controls[i];
        const ra = a.getBoundingClientRect();
        for (let j = i + 1; j < controls.length; j += 1) {
          const b = controls[j];
          if (a.contains(b) || b.contains(a)) continue;
          const rb = b.getBoundingClientRect();
          if (rectsOverlap(ra, rb)) {
            issues.push({
              type: 'control-overlap',
              container: tag,
              a: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 40),
              b: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 40),
              ra: { l: Math.round(ra.left), r: Math.round(ra.right), t: Math.round(ra.top), b: Math.round(ra.bottom) },
              rb: { l: Math.round(rb.left), r: Math.round(rb.right), t: Math.round(rb.top), b: Math.round(rb.bottom) },
            });
          }
        }
      }
    }

    return issues;
  });

  for (const issue of result) {
    failures.push({ label, ...issue });
  }
}

async function checkLanguageModal(page, routePath, langCode, viewport, failures) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await waitRaf(page);

  let btnToClick = page.locator('button:visible').filter({ has: page.locator('svg.lucide-globe') }).first();
  if ((await btnToClick.count()) === 0 || !(await btnToClick.isVisible().catch(() => false))) {
    const menuBtn = page.locator('button:visible').filter({ has: page.locator('svg.lucide-menu') }).first();
    if ((await menuBtn.count()) > 0 && (await menuBtn.isVisible().catch(() => false))) {
      await menuBtn.click();
      await waitRaf(page);
      btnToClick = page.locator('button:visible').filter({ has: page.locator('svg.lucide-globe') }).first();
    }
  }

  if ((await btnToClick.count()) === 0 || !(await btnToClick.isVisible().catch(() => false))) {
    return;
  }

  await btnToClick.click();
  const dialog = page.locator('[role="dialog"]').first();
  const opened = await dialog.waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false);
  if (!opened) {
    failures.push({ label: `${routePath} [${langCode} ${viewport.name}] LanguageModal`, type: 'dialog-did-not-open' });
    return;
  }
  await waitRaf(page);
  await auditPageLayout(page, `${routePath} [${langCode} ${viewport.name}] LanguageModal`, failures);
  await page.keyboard.press('Escape');
  await waitRaf(page);

  const closeMenuBtn = page.locator('header button:visible').filter({ has: page.locator('svg.lucide-x') }).first();
  if ((await closeMenuBtn.count()) > 0 && (await closeMenuBtn.isVisible().catch(() => false))) {
    await closeMenuBtn.click().catch(() => {});
    await waitRaf(page);
  }
}

const server = await createServer({
  appType: 'spa',
  logLevel: 'error',
  server: {
    host: '127.0.0.1',
    port: 0,
    hmr: false,
  },
});

let browser;
const failures = [];
let checks = 0;

try {
  await server.listen();
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== 'string', 'Vite did not start on a TCP port');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const pdfBytes = await makeTestPdfBytes();

  browser = await chromium.launch(getChromiumLaunchOptions());
  const page = await browser.newPage({ viewport: VIEWPORTS[0] });
  const runtimeErrors = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));

  await page.addInitScript(() => {
    try {
      localStorage.setItem('droppdf.onboarded', '1');
    } catch {}
  });

  let activeLang = 'en';
  await page.route('**/api/settings', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ settings: { ...baseSettings, language: activeLang } }),
    });
  });

  const navigate = async (routePath, lang) => {
    if (activeLang !== lang.code) {
      activeLang = lang.code;
      await page.goto(`${baseUrl}${routePath}`, { waitUntil: 'domcontentloaded' });
    } else {
      await page.evaluate((path) => {
        window.history.pushState({}, '', path);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, routePath);
    }
    await page.waitForFunction(
      ({ htmlLang, dir, path }) =>
        document.documentElement.lang === htmlLang &&
        document.documentElement.dir === dir &&
        window.location.pathname === path,
      { htmlLang: lang.htmlLang, dir: lang.dir, path: routePath },
      { timeout: 10_000 },
    );
    await waitRaf(page);
    await page.waitForTimeout(120);
  };

  // 1) Sweep ALL routes in en + ar across ALL 7 viewports
  for (const lang of [LANGUAGES[0], LANGUAGES[5]]) {
    activeLang = lang.code;
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      ({ htmlLang, dir }) =>
        document.documentElement.lang === htmlLang && document.documentElement.dir === dir,
      lang,
      { timeout: 10_000 },
    );

    for (const routePath of ALL_ROUTES) {
      await navigate(routePath, lang);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await waitRaf(page);
        await auditPageLayout(page, `${routePath} [${lang.code} ${vp.name}]`, failures);
        checks += 1;
      }
    }
  }

  // 2) Sweep high-risk routes across ALL remaining languages (hi, zh, es, fr) at key widths
  for (const lang of LANGUAGES.slice(1, 5)) {
    activeLang = lang.code;
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      ({ htmlLang, dir }) =>
        document.documentElement.lang === htmlLang && document.documentElement.dir === dir,
      lang,
      { timeout: 10_000 },
    );

    for (const routePath of HIGH_RISK_ROUTES) {
      await navigate(routePath, lang);
      for (const vp of HIGH_RISK_VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await waitRaf(page);
        await auditPageLayout(page, `${routePath} [${lang.code} ${vp.name}]`, failures);
        checks += 1;
      }
    }
  }

  // 3) Interactive LanguageSelectorModal on /, /encode, /app (including Screenshot 1 regression!)
  for (const lang of [LANGUAGES[0], LANGUAGES[3], LANGUAGES[5]]) {
    for (const routePath of ['/', '/encode', '/app']) {
      await navigate(routePath, lang);
      for (const vp of HIGH_RISK_VIEWPORTS) {
        await checkLanguageModal(page, routePath, lang.code, vp, failures);
        checks += 1;
      }
    }
  }

  // 4) SettingsModal & RadialDropRing checks on /app in en and ar
  for (const lang of [LANGUAGES[0], LANGUAGES[5]]) {
    await navigate('/app', lang);
    for (const vp of [VIEWPORTS[0], VIEWPORTS[5], VIEWPORTS[6]]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await waitRaf(page);
      const settingsBtn = page.locator('button:visible').filter({ has: page.locator('svg.lucide-settings') }).first();
      if ((await settingsBtn.count()) > 0) {
        await settingsBtn.click();
        await page.locator('[role="dialog"]').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
        await waitRaf(page);
        await auditPageLayout(page, `/app [${lang.code} ${vp.name}] SettingsModal`, failures);
        checks += 1;
        await page.keyboard.press('Escape');
        await waitRaf(page);
      }
    }

    // Ring modal
    await page.setViewportSize({ width: 320, height: 568 });
    const ringBtn = page.locator('main button').filter({ has: page.locator('svg.lucide-compass') }).first();
    if ((await ringBtn.count()) > 0) {
      await ringBtn.click();
      await page.locator('[role="dialog"]').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
      await waitRaf(page);
      await auditPageLayout(page, `/app [${lang.code} 320x568] RadialDropRing`, failures);
      checks += 1;
      await page.keyboard.press('Escape');
      await waitRaf(page);
    }
  }

  // 5) Real post-processing result card & error state (including Screenshot 2 regression!)
  for (const lang of [LANGUAGES[0], LANGUAGES[5]]) {
    await navigate('/app/compress-pdf', lang);
    const fileInput = page.locator('input[data-testid="workspace-replace-input"]').first();
    await fileInput.setInputFiles({
      name: 'layout-test.pdf',
      mimeType: 'application/pdf',
      buffer: pdfBytes,
    });
    await page.waitForTimeout(600);
    const runBtn = page.locator('main button').filter({ has: page.locator('svg.lucide-play') }).first();
    if ((await runBtn.count()) > 0) {
      await runBtn.click({ force: true });
      await page.locator('[data-testid="tool-result-card"]').first().waitFor({ state: 'visible', timeout: 12000 }).catch(() => {});
      await waitRaf(page);
      for (const vp of [VIEWPORTS[0], VIEWPORTS[1], VIEWPORTS[2], VIEWPORTS[5], VIEWPORTS[6]]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await waitRaf(page);
        await auditPageLayout(page, `/app/compress-pdf [${lang.code} ${vp.name}] ResultState`, failures);
        checks += 1;
      }
    }

    // Error state: upload corrupt PDF bytes and run
    await fileInput.setInputFiles({
      name: 'corrupt.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('not-a-valid-pdf'),
    });
    await page.waitForTimeout(400);
    if ((await runBtn.count()) > 0 && (await runBtn.isEnabled().catch(() => false))) {
      await runBtn.click({ force: true });
      await page.waitForTimeout(800);
    }
    for (const vp of [VIEWPORTS[0], VIEWPORTS[5]]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await waitRaf(page);
      await auditPageLayout(page, `/app/compress-pdf [${lang.code} ${vp.name}] ErrorState`, failures);
      checks += 1;
    }
  }

  console.log(`Completed ${checks} layout checks across ${VIEWPORTS.length} viewports and ${LANGUAGES.length} languages.`);
  if (runtimeErrors.length > 0) {
    console.warn(`Runtime pageerrors (${runtimeErrors.length}):`, runtimeErrors.slice(0, 5));
  }
  if (failures.length > 0) {
    console.error(`Layout failures (${failures.length}):`);
    for (const f of failures.slice(0, 60)) {
      console.error(' -', JSON.stringify(f));
    }
    if (failures.length > 60) {
      console.error(` ... and ${failures.length - 60} more failures.`);
    }
    process.exitCode = 1;
  } else {
    console.log('All layout checks passed with zero overflow, clipping, or overlap issues.');
  }
} finally {
  await browser?.close();
  await server.close();
}
