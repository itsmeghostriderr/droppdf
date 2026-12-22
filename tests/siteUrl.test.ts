import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import siteJson from '../src/config/site.json';
import {
  absoluteUrl,
  encodeUrl,
  isSiteOrigin,
  SITE_NAME,
  SITE_URL,
  toolUrl,
} from '../src/config/site';

test('site.json defines siteUrl without trailing slash and site.ts reads solely from it', () => {
  assert.ok(siteJson.siteUrl.startsWith('https://'));
  assert.equal(siteJson.siteUrl.endsWith('/'), false, 'site.json siteUrl must not end with a trailing slash');
  assert.equal(SITE_URL, siteJson.siteUrl);
  assert.equal(SITE_NAME, siteJson.siteName);

  const siteTs = fs.readFileSync(path.resolve('src/config/site.ts'), 'utf8');
  assert.equal(/VITE_SITE_URL/.test(siteTs), false, 'site.ts must not read VITE_SITE_URL');
  assert.equal(/import\.meta\.env/.test(siteTs), false, 'site.ts must not read import.meta.env');
});

test('absoluteUrl, toolUrl, encodeUrl, and isSiteOrigin work correctly', () => {
  assert.equal(absoluteUrl('/'), `${SITE_URL}/`);
  assert.equal(absoluteUrl('/docs'), `${SITE_URL}/docs`);
  assert.equal(absoluteUrl('download'), `${SITE_URL}/download`);
  assert.equal(toolUrl('merge-pdf'), `${SITE_URL}/tools/merge-pdf`);
  assert.equal(toolUrl('/split-pdf/'), `${SITE_URL}/tools/split-pdf`);
  assert.equal(encodeUrl(), `${SITE_URL}/encode`);
  assert.equal(encodeUrl('encode-text'), `${SITE_URL}/encode/encode-text`);
  assert.equal(encodeUrl('#/decode-image'), `${SITE_URL}/encode/decode-image`);
  assert.equal(isSiteOrigin(SITE_URL), true);
  assert.equal(isSiteOrigin(`${SITE_URL}/docs`), true);
  assert.equal(isSiteOrigin('https://other.example.com'), false);
});

test('sitemap.xml and robots.txt use the siteUrl from src/config/site.json', () => {
  const sitemapPath = path.resolve('public/sitemap.xml');
  const robotsPath = path.resolve('public/robots.txt');
  if (!fs.existsSync(sitemapPath)) return;

  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  assert.ok(sitemap.includes(`<loc>${SITE_URL}/</loc>`));
  assert.ok(sitemap.includes(`<loc>${SITE_URL}/tools/merge-pdf</loc>`));

  const robots = fs.readFileSync(robotsPath, 'utf8');
  assert.ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`));
});

test('no hardcoded site domain or VITE_SITE_URL appears outside src/config/site.json', () => {
  const host = new URL(siteJson.siteUrl).host.replace(/\./g, '\\.');
  const forbiddenPatterns = [
    new RegExp(host, 'i'),
    /droppdf\.com/i,
    /YOUR-DROPPDF-DOMAIN/i,
    /VITE_SITE_URL/,
  ];

  // Generated outputs in public/ (sitemap.xml, robots.txt) are produced from site.json at build time.
  const allowedFiles = new Set([
    path.resolve('src/config/site.json'),
    path.resolve('tests/siteUrl.test.ts'),
    path.resolve('public/sitemap.xml'),
    path.resolve('public/robots.txt'),
  ]);

  const skipDirs = new Set([
    'node_modules',
    'dist',
    'dev-dist',
    '.git',
    'target',
    'bg-removal',
    'tesseract',
    'pdfjs',
    'wasm',
    'fonts',
    'images',
    '.github',
    'src-tauri',
  ]);

  const textExts = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.mjs',
    '.json',
    '.html',
    '.md',
    '.txt',
    '.xml',
    '.css',
  ]);

  const violations: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(full);
        continue;
      }
      if (allowedFiles.has(full)) continue;
      if (entry.name === 'package-lock.json' || entry.name === 'bun.lock') continue;
      const ext = path.extname(entry.name);
      if (!textExts.has(ext) && entry.name !== '_redirects' && entry.name !== '_headers') continue;
      const content = fs.readFileSync(full, 'utf8');
      for (const pat of forbiddenPatterns) {
        if (pat.test(content)) {
          violations.push(`${path.relative(process.cwd(), full)} matched ${pat}`);
        }
      }
    }
  }

  walk(process.cwd());
  assert.deepEqual(violations, [], `Hardcoded site URL found:\n${violations.join('\n')}`);
});
