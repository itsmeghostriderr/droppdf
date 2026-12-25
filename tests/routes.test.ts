import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ENCODE_SUBTOOL_ROUTES,
  getAllPublicRoutes,
  getEncodeRouteBySlug,
  getToolRouteBySlug,
  PAGE_ROUTES,
  resolveLegacyEncodeHashRedirect,
  TOOL_ROUTES,
} from '../src/config/routes';
import { TOOLS_CATALOG } from '../src/engine/toolsCatalog';

test('route table covers all 24 tools with unique slugs and complete metadata', () => {
  assert.equal(TOOL_ROUTES.length, 24);
  assert.equal(TOOLS_CATALOG.length, 24);

  const slugs = new Set<string>();
  const ids = new Set<string>();
  const paths = new Set<string>();

  for (const r of TOOL_ROUTES) {
    assert.ok(r.slug && /^[a-z0-9-]+$/.test(r.slug), `Invalid slug: ${r.slug}`);
    assert.equal(slugs.has(r.slug), false, `Duplicate slug: ${r.slug}`);
    assert.equal(ids.has(r.id), false, `Duplicate tool id: ${r.id}`);
    assert.equal(paths.has(r.path), false, `Duplicate path: ${r.path}`);
    slugs.add(r.slug);
    ids.add(r.id);
    paths.add(r.path);
    assert.equal(r.path, `/tools/${r.slug}`);
    assert.equal(r.appPath, `/app/${r.slug}`);
    assert.ok(r.title.includes('| DropPDF'), `Title missing brand suffix: ${r.title}`);
    assert.ok(r.h1.length >= 6, `H1 too short for ${r.slug}`);
    assert.ok(
      r.description.length >= 120 && r.description.length <= 160,
      `Description length ${r.description.length} out of [120, 160] for ${r.slug}: ${r.description}`,
    );
    assert.ok(
      r.description.toLowerCase().includes('never leave your device'),
      `Description missing privacy guarantee for ${r.slug}`,
    );
  }

  for (const tool of TOOLS_CATALOG) {
    assert.ok(
      TOOL_ROUTES.some((r) => r.id === tool.id),
      `Tool ${tool.id} missing from TOOL_ROUTES`,
    );
  }

  assert.equal(getToolRouteBySlug('merge-pdf')?.id, 'merge');
  assert.equal(getToolRouteBySlug('remove-background')?.id, 'removeBackground');
});

test('Encode sub-tool and page routes have unique paths and valid meta lengths', () => {
  const seen = new Set<string>();
  for (const p of Object.values(PAGE_ROUTES)) {
    assert.equal(seen.has(p.path), false, `Duplicate page path ${p.path}`);
    seen.add(p.path);
    assert.ok(p.title.length >= 25 && p.title.length <= 70, `Title length invalid for ${p.path}: ${p.title}`);
    assert.ok(
      p.description.length >= 120 && p.description.length <= 160,
      `Page description length ${p.description.length} out of [120, 160] for ${p.path}`,
    );
  }

  for (const e of ENCODE_SUBTOOL_ROUTES) {
    assert.equal(seen.has(e.path), false, `Duplicate encode path ${e.path}`);
    seen.add(e.path);
    assert.ok(e.title.includes('| DropPDF'));
    assert.ok(
      e.description.length >= 120 && e.description.length <= 160,
      `Encode description length ${e.description.length} out of [120, 160] for ${e.slug}: ${e.description}`,
    );
  }
  assert.equal(getEncodeRouteBySlug('encode-text')?.path, '/encode/encode-text');
});

test('resolveLegacyEncodeHashRedirect converts old /encode#/slug URLs to /encode/slug', () => {
  assert.equal(resolveLegacyEncodeHashRedirect('/encode', '#/encode-text'), '/encode/encode-text');
  assert.equal(resolveLegacyEncodeHashRedirect('/encode/', '#/decode-image'), '/encode/decode-image');
  assert.equal(resolveLegacyEncodeHashRedirect('/encode', '#validate'), '/encode/validate');
  assert.equal(resolveLegacyEncodeHashRedirect('/encode', '#/does-not-exist'), null);
  assert.equal(resolveLegacyEncodeHashRedirect('/tools/merge-pdf', '#/encode-text'), null);
});

test('vercel.json and public/_redirects have no global catch-all rewrite', () => {
  const vercel = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  assert.ok(Array.isArray(vercel.rewrites) && vercel.rewrites.length > 0);
  for (const rw of vercel.rewrites) {
    assert.equal(rw.source.startsWith('/(('), false, `Found catch-all rewrite in vercel.json: ${rw.source}`);
    assert.ok(
      ['/app', '/app/:path*', '/selftest', '/simulate-ring'].includes(rw.source),
      `Unexpected rewrite source in vercel.json: ${rw.source}`,
    );
  }

  const redirects = fs.readFileSync(path.resolve('public/_redirects'), 'utf8');
  const ruleLines = redirects
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  assert.equal(/^\s*\/\*\s+/m.test(redirects), false, 'Found global /* catch-all in public/_redirects');
  assert.deepEqual(ruleLines.map((line) => line.split(/\s+/)), [
    ['/app/*', '/app-shell', '200'],
    ['/doc', '/docs', '301'],
    ['/tools', '/app', '302'],
  ]);
  assert.equal(/index\.html/i.test(redirects), false, 'public/_redirects must not point to index.html');
});

test('vite.config.ts defines Workbox allowlist and denylist for app shell routes', () => {
  const viteCfg = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes('navigateFallbackAllowlist'));
  assert.ok(viteCfg.includes('navigateFallbackDenylist'));
  assert.ok(viteCfg.includes('start_url: \'/app\''));
});

test('generated sitemap.xml and robots.txt cover public routes and exclude app/noindex routes', () => {
  const sitemapPath = path.resolve('public/sitemap.xml');
  const robotsPath = path.resolve('public/robots.txt');
  const adsPath = path.resolve('public/ads.txt');
  if (!fs.existsSync(sitemapPath)) return;

  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  for (const r of getAllPublicRoutes()) {
    const suffix = r.path === '/' ? '/</loc>' : `${r.path}</loc>`;
    assert.ok(sitemap.includes(suffix), `Sitemap missing public route: ${r.path}`);
  }
  for (const excluded of ['/app</loc>', '/app/', '/selftest</loc>', '/simulate-ring</loc>', '404.html']) {
    assert.equal(sitemap.includes(excluded), false, `Sitemap should exclude ${excluded}`);
  }

  const robots = fs.readFileSync(robotsPath, 'utf8');
  assert.ok(robots.includes('Allow: /'));
  assert.ok(robots.includes('Disallow: /app'));
  assert.ok(robots.includes('Sitemap: '));

  const expectedAdsLine = 'google.com, pub-8385819584363142, DIRECT, f08c47fec0942fa0';
  const ads = fs.readFileSync(adsPath, 'utf8').trim();
  assert.equal(ads, expectedAdsLine, 'public/ads.txt must contain the exact AdSense publisher line');

  const expectedAdSenseSnippet =
    '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8385819584363142"\ncrossorigin="anonymous"></script>';
  const distDir = path.resolve('dist');
  if (fs.existsSync(distDir)) {
    const distAds = fs.readFileSync(path.join(distDir, 'ads.txt'), 'utf8').trim();
    assert.equal(distAds, expectedAdsLine, 'dist/ads.txt must match the exact AdSense publisher line');

    for (const r of getAllPublicRoutes()) {
      const htmlPath =
        r.path === '/'
          ? path.join(distDir, 'index.html')
          : path.join(distDir, r.path.replace(/^\/+/, ''), 'index.html');
      assert.ok(fs.existsSync(htmlPath), `Missing prerendered page: ${htmlPath}`);
      const html = fs.readFileSync(htmlPath, 'utf8');
      const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
      assert.ok(headMatch, `Missing <head> in ${htmlPath}`);
      const matches = headMatch[1].split(expectedAdSenseSnippet).length - 1;
      assert.equal(matches, 1, `Expected AdSense script exactly once in <head> of ${r.path}, found ${matches}`);
      assert.equal(
        (html.match(/adsbygoogle\.js/g) || []).length,
        1,
        `Expected adsbygoogle.js only once in ${r.path}`,
      );
    }

    for (const relShell of ['app/index.html', 'app-shell.html', 'selftest/index.html', 'simulate-ring/index.html']) {
      const shellPath = path.join(distDir, relShell);
      if (!fs.existsSync(shellPath)) continue;
      const shellHtml = fs.readFileSync(shellPath, 'utf8');
      assert.equal(
        shellHtml.includes('adsbygoogle.js'),
        false,
        `noindex shell ${relShell} should not include the AdSense script`,
      );
    }

    const swPath = path.join(distDir, 'sw.js');
    if (fs.existsSync(swPath)) {
      const sw = fs.readFileSync(swPath, 'utf8');
      assert.equal(sw.includes('url:"ads.txt"'), false, 'dist/sw.js must not precache ads.txt');
      assert.ok(/ads\\\.txt/.test(sw), 'dist/sw.js navigateFallbackDenylist should exclude /ads.txt');
    }
  }
});

test('no visible GitHub UI text remains in site components', () => {
  const filesToScan = [
    'src/components/LandingPage.tsx',
    'src/components/DocsPage.tsx',
    'src/components/DownloadPage.tsx',
    'src/components/NotFoundPage.tsx',
    'src/components/PublicToolPage.tsx',
    'src/components/SettingsModal.tsx',
    'src/encode/EncodePage.tsx',
    'src/encode/EncodeExternalDialog.tsx',
    'src/encode/EncodeOfflineNotice.tsx',
    'public/404.html',
  ];
  for (const rel of filesToScan) {
    if (!fs.existsSync(path.resolve(rel))) continue;
    const text = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(/github/i.test(text), false, `Found forbidden "GitHub" reference in ${rel}`);
  }
});
