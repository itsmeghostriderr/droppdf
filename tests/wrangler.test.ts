import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

function stripJsoncComments(source: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 1;
      continue;
    }
    out += ch;
  }
  return out;
}

test('wrangler.jsonc routes only /api/* to worker/index.ts while static assets stay free with 404-page', () => {
  const filePath = path.resolve('wrangler.jsonc');
  assert.ok(fs.existsSync(filePath), 'Missing wrangler.jsonc');
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(stripJsoncComments(raw)) as Record<string, unknown>;

  assert.equal(typeof parsed.name, 'string');
  assert.ok((parsed.name as string).trim().length > 0);
  assert.equal(parsed.compatibility_date, '2026-12-22');
  assert.equal(parsed.main, 'worker/index.ts');

  const assets = parsed.assets as Record<string, unknown> | undefined;
  assert.ok(assets, 'Missing assets block in wrangler.jsonc');
  assert.equal(assets.directory, './dist');
  assert.equal(assets.binding, 'ASSETS');
  assert.equal(assets.not_found_handling, '404-page');
  assert.deepEqual(
    assets.run_worker_first,
    ['/api/*'],
    'run_worker_first must be scoped strictly to ["/api/*"] so static assets bypass the Worker',
  );
  assert.equal(
    'run_worker_first' in parsed,
    false,
    'run_worker_first belongs inside assets, not top-level wrangler.jsonc',
  );
});

test('public/_redirects preserves app shell routing and redirects legacy public paths', () => {
  const redirectsPath = path.resolve('public/_redirects');
  assert.ok(fs.existsSync(redirectsPath), 'Missing public/_redirects');
  const redirects = fs.readFileSync(redirectsPath, 'utf8');
  const ruleLines = redirects
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  assert.deepEqual(ruleLines.map((line) => line.split(/\s+/)), [
    ['/app/*', '/app-shell', '200'],
    ['/doc', '/docs', '301'],
    ['/tools', '/app', '302'],
  ]);
  assert.equal(/index\.html/i.test(redirects), false, 'public/_redirects must not point to index.html');
  assert.equal(/^\s*\/\*\s+/m.test(redirects), false, 'No global catch-all rewrite allowed');
});

test('public/_headers sets cache, wasm, and service-worker rules', () => {
  const headersPath = path.resolve('public/_headers');
  assert.ok(fs.existsSync(headersPath), 'Missing public/_headers');
  const headers = fs.readFileSync(headersPath, 'utf8');
  assert.ok(headers.includes('Cache-Control: public, max-age=31536000, immutable'));
  assert.ok(headers.includes('Service-Worker-Allowed: /'));
  assert.ok(headers.includes('Content-Type: application/wasm'));
  assert.ok(headers.includes('/sw.js'));
  assert.ok(headers.includes('/ads.txt'));
  assert.ok(headers.includes('Content-Type: text/plain; charset=utf-8'));
  assert.ok(headers.includes('/wasm/*.wasm'));
});

test('build postbuild creates dist/app-shell.html and prerenders dist/selftest/index.html', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  assert.equal(
    pkg.scripts?.postbuild,
    "node scripts/check-dist.mjs && node -e \"require('fs').copyFileSync('dist/app/index.html','dist/app-shell.html')\"",
  );

  // Verify build outputs when dist/ has been built
  const distDir = path.resolve('dist');
  if (fs.existsSync(distDir)) {
    assert.ok(fs.existsSync(path.join(distDir, 'app-shell.html')), 'Missing dist/app-shell.html');
    assert.ok(
      fs.existsSync(path.join(distDir, 'selftest', 'index.html')),
      'Missing dist/selftest/index.html',
    );
  }
});
