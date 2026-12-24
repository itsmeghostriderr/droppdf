import assert from 'node:assert/strict';
import fs from 'node:fs';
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

const languageSettings = {
  themeMode: 'light',
  autoDownload: false,
  autoUseResultAsCurrent: false,
};
const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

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
try {
  await server.listen();
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== 'string', 'Vite did not start on a TCP port');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const { getAllPublicRoutes, TOOL_ROUTES } = await server.ssrLoadModule('/src/config/routes.ts');
  const paths = [
    ...new Set([
      ...getAllPublicRoutes().map((route) => route.path),
      '/app',
      ...TOOL_ROUTES.map((route) => route.appPath),
      '/not-a-real-route',
    ]),
  ];
  const languages = [
    { code: 'en', htmlLang: 'en', dir: 'ltr' },
    { code: 'hi', htmlLang: 'hi', dir: 'ltr' },
    { code: 'zh', htmlLang: 'zh-Hans', dir: 'ltr' },
    { code: 'es', htmlLang: 'es', dir: 'ltr' },
    { code: 'fr', htmlLang: 'fr', dir: 'ltr' },
    { code: 'ar', htmlLang: 'ar', dir: 'rtl' },
  ];

  browser = await chromium.launch(getChromiumLaunchOptions());
  const page = await browser.newPage({ viewport: viewports[0] });
  const runtimeErrors = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });

  let routeLanguage = 'en';
  await page.route('**/api/settings', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ settings: { ...languageSettings, language: routeLanguage } }),
    });
  });

  await page.route('https://api.github.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        tag_name: 'v0.1.10',
        name: 'DropPDF v0.1.10',
        published_at: new Date().toISOString(),
        assets: [],
      }),
    });
  });

  for (const language of languages) {
    routeLanguage = language.code;
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      ({ htmlLang, dir }) =>
        document.documentElement.lang === htmlLang && document.documentElement.dir === dir,
      language,
      { timeout: 10_000 },
    );

    for (const routePath of paths) {
      await page.evaluate((path) => {
        window.history.pushState({}, '', path);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, routePath);
      await page.waitForFunction(
        (path) => window.location.pathname === path && Boolean(document.querySelector('main')),
        routePath,
        { timeout: 5000 },
      );
      await page.locator('main').first().waitFor({ state: 'visible' });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );

      const routeState = await page.evaluate(() => ({
        title: document.title,
        heading: document.querySelector('main h1')?.textContent?.trim() ?? '',
        mainText: document.querySelector('main')?.textContent?.trim() ?? '',
      }));
      assert.ok(routeState.title, `Missing document title for ${routePath}/${language.code}`);
      assert.ok(routeState.heading || routeState.mainText, `Empty page for ${routePath}/${language.code}`);
      assert.equal(
        await page.locator('html').getAttribute('dir'),
        language.dir,
        `Wrong document direction for ${routePath}/${language.code}`,
      );

      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        const overflow = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          content: document.documentElement.scrollWidth,
          offender: [...document.querySelectorAll('body *')]
            .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 2)
            .slice(0, 3)
            .map((element) => ({
              tag: element.tagName,
              className: typeof element.className === 'string' ? element.className : '',
              text: element.textContent?.trim().slice(0, 80) ?? '',
            })),
        }));
        assert.ok(
          overflow.content <= overflow.viewport + 2,
          `Horizontal overflow at ${routePath}/${language.code} (${viewport.name}): ${JSON.stringify(overflow)}`,
        );
      }
    }

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      ({ htmlLang, dir }) =>
        document.documentElement.lang === htmlLang && document.documentElement.dir === dir,
      language,
      { timeout: 10_000 },
    );
  }

  assert.deepEqual(runtimeErrors, [], `Browser errors during route pass:\n${runtimeErrors.join('\n')}`);
  console.log(
    `Checked ${paths.length} routes in ${languages.length} languages (${paths.length * languages.length} route states) at desktop and mobile widths.`,
  );
} finally {
  await browser?.close();
  await server.close();
}
